import ExtPay from 'extpay';

export interface FocusState {
  isRunning: boolean;
  mode: 'pomodoro' | 'flowtime';
  startTime: number | null;
  endTime: number | null;
  durationMinutes: number;
  blockedDomains: string[];
  dewdrops: number;
  totalFocusedMinutes: number;
  wilted: boolean;
  equippedSpecies: 'pine' | 'sakura' | 'maple';
  equippedPot: 'terracotta' | 'celadon' | 'obsidian';
  equippedAccent: 'none' | 'lantern' | 'cat';
  unlockedItems: string[];
  strictMode: boolean;
  isPro: boolean;
}

export const DEFAULT_STATE: FocusState = {
  isRunning: false,
  mode: 'pomodoro',
  startTime: null,
  endTime: null,
  durationMinutes: 25,
  blockedDomains: ['youtube.com', 'reddit.com', 'x.com', 'instagram.com'],
  dewdrops: 50,
  totalFocusedMinutes: 0,
  wilted: false,
  equippedSpecies: 'pine',
  equippedPot: 'terracotta',
  equippedAccent: 'none',
  unlockedItems: ['pine', 'terracotta', 'none'],
  strictMode: false,
  isPro: false,
};

async function updateBlockingRules(domains: string[], enable: boolean) {
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existingRules.map((r) => r.id);

  const addRules: chrome.declarativeNetRequest.Rule[] = enable
    ? domains.map((domain, index) => ({
        id: index + 1,
        priority: 1,
        action: {
          type: chrome.declarativeNetRequest.RuleActionType.REDIRECT,
          redirect: { extensionPath: '/blocked.html' },
        },
        condition: {
          urlFilter: `||${domain}^`,
          resourceTypes: [chrome.declarativeNetRequest.ResourceType.MAIN_FRAME],
        },
      }))
    : [];

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules,
  });
}

export default defineBackground(() => {
  let extpay: ReturnType<typeof ExtPay> | null = null;
  try {
    extpay = ExtPay('bonsai-focus');
    extpay.startBackground();
    extpay.onPaid.addListener(async () => {
      const { focusState } = await chrome.storage.local.get('focusState');
      const current: FocusState = { ...DEFAULT_STATE, ...(focusState || {}) };
      await chrome.storage.local.set({
        focusState: { ...current, isPro: true },
      });
    });
  } catch (err) {
    console.warn('ExtPay skipped during local dev:', err);
  }

  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch(console.error);

  chrome.runtime.onInstalled.addListener(async () => {
    const data = await chrome.storage.local.get('focusState');
    if (!data.focusState) {
      await chrome.storage.local.set({ focusState: DEFAULT_STATE });
    }
  });

  chrome.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name === 'bonsai_session_complete') {
      const { focusState } = await chrome.storage.local.get('focusState');
      if (!focusState || !focusState.isRunning) return;

      const earned = Math.round(focusState.durationMinutes * 1.25);
      const nextState: FocusState = {
        ...focusState,
        isRunning: false,
        startTime: null,
        endTime: null,
        dewdrops: focusState.dewdrops + earned,
        totalFocusedMinutes:
          focusState.totalFocusedMinutes + focusState.durationMinutes,
        wilted: false,
      };

      await chrome.storage.local.set({ focusState: nextState });
      await updateBlockingRules([], false);
    }
  });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    (async () => {
      try {
        const { focusState } = await chrome.storage.local.get('focusState');
        const current: FocusState = { ...DEFAULT_STATE, ...(focusState || {}) };

        if (message.type === 'START_SESSION') {
          const now = Date.now();
          const mode: 'pomodoro' | 'flowtime' = message.mode || 'pomodoro';
          const durationMinutes = message.durationMinutes || current.durationMinutes;
          const endTime =
            mode === 'pomodoro' ? now + durationMinutes * 60 * 1000 : null;

          const nextState: FocusState = {
            ...current,
            isRunning: true,
            mode,
            startTime: now,
            endTime,
            durationMinutes,
          };

          await chrome.storage.local.set({ focusState: nextState });
          await updateBlockingRules(current.blockedDomains, true);

          if (endTime) {
            chrome.alarms.create('bonsai_session_complete', { when: endTime });
          }
          sendResponse({ ok: true, state: nextState });
        }

        if (message.type === 'STOP_SESSION') {
          if (
            current.strictMode &&
            current.isPro &&
            current.mode === 'pomodoro' &&
            current.endTime &&
            Date.now() < current.endTime
          ) {
            sendResponse({ ok: false, error: 'Strict Mode is active' });
            return;
          }

          await chrome.alarms.clear('bonsai_session_complete');
          await updateBlockingRules([], false);

          const isEarlyAbandon =
            current.mode === 'pomodoro' &&
            current.endTime &&
            Date.now() < current.endTime;

          let earned = 0;
          let focusedMins = 0;

          if (current.mode === 'flowtime' && current.startTime) {
            focusedMins = Math.floor((Date.now() - current.startTime) / 60000);
            earned = focusedMins >= 25 ? Math.round(focusedMins * 1.25) : focusedMins;
          }

          const nextState: FocusState = {
            ...current,
            isRunning: false,
            startTime: null,
            endTime: null,
            dewdrops: current.dewdrops + earned,
            totalFocusedMinutes: current.totalFocusedMinutes + focusedMins,
            wilted: Boolean(isEarlyAbandon),
          };

          await chrome.storage.local.set({ focusState: nextState });
          sendResponse({ ok: true, state: nextState });
        }

        if (message.type === 'UPDATE_DOMAINS') {
          const nextState: FocusState = {
            ...current,
            blockedDomains: message.domains,
          };
          await chrome.storage.local.set({ focusState: nextState });
          if (current.isRunning) {
            await updateBlockingRules(message.domains, true);
          }
          sendResponse({ ok: true, state: nextState });
        }

          // Inside entrypoints/background.ts
          if (message.type === 'OPEN_PAYMENT_PAGE') {
                    extpay?.openPaymentPage(message.plan); // 'monthly' or 'lifetime'
                    sendResponse({ ok: true });
                  }
      } catch (err) {
        console.error('Background message error:', err);
        sendResponse({ ok: false, error: String(err) });
      }
    })();
    return true;
  });
});
