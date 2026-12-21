import React, { useEffect, useState } from 'react';
import { DEFAULT_STATE, type FocusState } from '../background';
import { BonsaiArt } from './BonsaiArt';
import { soundscape } from './soundscape';

interface ShopItem {
  id: string;
  category: 'species' | 'pot' | 'accent';
  value: string;
  name: string;
  cost: number;
  proOnly?: boolean;
}

const SHOP_ITEMS: ShopItem[] = [
  { id: 'pine', category: 'species', value: 'pine', name: 'Sage Pine', cost: 0 },
  { id: 'sakura', category: 'species', value: 'sakura', name: 'Cherry Sakura', cost: 40 },
  { id: 'maple', category: 'species', value: 'maple', name: 'Autumn Maple', cost: 75, proOnly: true },
  { id: 'terracotta', category: 'pot', value: 'terracotta', name: 'Clay Pot', cost: 0 },
  { id: 'celadon', category: 'pot', value: 'celadon', name: 'Celadon Glaze', cost: 30 },
  { id: 'obsidian', category: 'pot', value: 'obsidian', name: 'Obsidian Stone', cost: 50, proOnly: true },
  { id: 'lantern', category: 'accent', value: 'lantern', name: 'Stone Lantern', cost: 35 },
  { id: 'cat', category: 'accent', value: 'cat', name: 'Sleeping Cat', cost: 60, proOnly: true },
];

const FREE_DOMAIN_LIMIT = 5;

export default function App() {
  const [state, setState] = useState<FocusState>(DEFAULT_STATE);
  const [activeTab, setActiveTab] = useState<'focus' | 'blocklist' | 'shop'>('focus');
  const [timerMode, setTimerMode] = useState<'pomodoro' | 'flowtime'>('pomodoro');
  const [displaySeconds, setDisplaySeconds] = useState<number>(25 * 60);
  const [selectedMinutes, setSelectedMinutes] = useState<number>(25);
  const [newDomain, setNewDomain] = useState<string>('');
  const [rainPlaying, setRainPlaying] = useState<boolean>(false);
  const [showUpgrade, setShowUpgrade] = useState<boolean>(false);

  useEffect(() => {
    chrome.storage.local.get('focusState').then((res) => {
      if (res.focusState) {
        const merged = { ...DEFAULT_STATE, ...res.focusState };
        setState(merged);
        setTimerMode(merged.mode);
      } else {
        chrome.storage.local.set({ focusState: DEFAULT_STATE });
      }
    });

    const listener = (changes: { [key: string]: chrome.storage.StorageChange }) => {
      if (changes.focusState?.newValue) {
        setState({ ...DEFAULT_STATE, ...changes.focusState.newValue });
      }
    };
    chrome.storage.onChanged.addListener(listener);
    return () => {
      chrome.storage.onChanged.removeListener(listener);
      soundscape.stop();
    };
  }, []);

  useEffect(() => {
    if (!state.isRunning) {
      setDisplaySeconds(timerMode === 'pomodoro' ? selectedMinutes * 60 : 0);
      return;
    }

    const tick = () => {
      if (state.mode === 'pomodoro' && state.endTime) {
        const remaining = Math.max(0, Math.floor((state.endTime - Date.now()) / 1000));
        setDisplaySeconds(remaining);
      } else if (state.mode === 'flowtime' && state.startTime) {
        const elapsed = Math.max(0, Math.floor((Date.now() - state.startTime) / 1000));
        setDisplaySeconds(elapsed);
      }
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [state, selectedMinutes, timerMode]);

  const openCheckout = (plan: 'monthly' | 'lifetime') => {
    chrome.runtime.sendMessage({ type: 'OPEN_PAYMENT_PAGE', plan });
  };

  const handleStart = () => {
    chrome.runtime.sendMessage({
      type: 'START_SESSION',
      mode: timerMode,
      durationMinutes: selectedMinutes,
    });
  };

  const handleStop = () => {
    chrome.runtime.sendMessage({ type: 'STOP_SESSION' });
  };

  const handleToggleRain = () => {
    const active = soundscape.toggle();
    setRainPlaying(active);
  };

  const handleToggleStrictMode = async () => {
    if (!state.isPro) {
      setShowUpgrade(true);
      return;
    }
    const nextState = { ...state, strictMode: !state.strictMode };
    setState(nextState);
    await chrome.storage.local.set({ focusState: nextState });
  };

  const handleAddDomain = (e: React.FormEvent) => {
    e.preventDefault();
    if (!state.isPro && state.blockedDomains.length >= FREE_DOMAIN_LIMIT) {
      setShowUpgrade(true);
      return;
    }

    const cleaned = newDomain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0];

    if (!cleaned || state.blockedDomains.includes(cleaned)) return;
    const updated = [...state.blockedDomains, cleaned];
    chrome.runtime.sendMessage({ type: 'UPDATE_DOMAINS', domains: updated });
    setNewDomain('');
  };

  const handleRemoveDomain = (domain: string) => {
    if (state.isRunning) return;
    const updated = state.blockedDomains.filter((d) => d !== domain);
    chrome.runtime.sendMessage({ type: 'UPDATE_DOMAINS', domains: updated });
  };

  const handleBuyOrEquip = async (item: ShopItem) => {
    if (item.proOnly && !state.isPro) {
      setShowUpgrade(true);
      return;
    }

    const isUnlocked = state.unlockedItems.includes(item.id);
    if (!isUnlocked && state.dewdrops < item.cost) return;

    const nextState: FocusState = {
      ...state,
      dewdrops: isUnlocked ? state.dewdrops : state.dewdrops - item.cost,
      unlockedItems: isUnlocked
        ? state.unlockedItems
        : [...state.unlockedItems, item.id],
      equippedSpecies:
        item.category === 'species'
          ? (item.value as FocusState['equippedSpecies'])
          : state.equippedSpecies,
      equippedPot:
        item.category === 'pot'
          ? (item.value as FocusState['equippedPot'])
          : state.equippedPot,
      equippedAccent:
        item.category === 'accent'
          ? (item.value as FocusState['equippedAccent'])
          : state.equippedAccent,
    };

    setState(nextState);
    await chrome.storage.local.set({ focusState: nextState });
  };

  const mins = String(Math.floor(displaySeconds / 60)).padStart(2, '0');
  const secs = String(displaySeconds % 60).padStart(2, '0');
  const stageName =
    state.totalFocusedMinutes < 60
      ? 'Seedling'
      : state.totalFocusedMinutes < 240
      ? 'Young Trunk'
      : state.totalFocusedMinutes < 600
      ? 'Shaped Bonsai'
      : 'Ancient Masterpiece';

  const strictLocked =
    state.isRunning && state.strictMode && state.isPro && state.mode === 'pomodoro';

  return (
    <div className="min-h-screen bg-[#181C18] text-[#F2EFE9] p-4 flex flex-col justify-between font-sans relative">
      {/* Top Bar */}
      <header className="flex items-center justify-between pb-3 border-b border-[#2A312A]">
        <div>
          <div className="flex items-center gap-1.5">
            <h1 className="text-base font-semibold tracking-tight text-[#A3C9A8]">
              Bonsai Focus
            </h1>
            {state.isPro && (
              <span className="text-[10px] bg-[#6B9E78]/20 text-[#A3C9A8] px-1.5 py-0.5 rounded font-semibold">
                PRO
              </span>
            )}
          </div>
          <p className="text-[11px] text-[#9CA39C]">
            {stageName} · {state.totalFocusedMinutes}m total
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleToggleRain}
            title="Toggle ambient rain sound"
            className={`px-2.5 py-1 rounded-full text-xs border transition cursor-pointer ${
              rainPlaying
                ? 'bg-[#2B3A32] border-[#6B9E78] text-[#A3C9A8]'
                : 'bg-[#232923] border-[#2F382F] text-[#9CA39C] hover:text-white'
            }`}
          >
            {rainPlaying ? '🌧️ On' : '🌧️'}
          </button>
          <div className="bg-[#232923] px-3 py-1 rounded-full text-xs font-medium text-[#7FC8F8] border border-[#2F382F]">
            💧 {state.dewdrops}
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="grid grid-cols-3 gap-1 bg-[#202520] p-1 rounded-lg my-3 text-xs">
        {(['focus', 'blocklist', 'shop'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`py-1.5 rounded-md capitalize transition cursor-pointer ${
              activeTab === tab
                ? 'bg-[#2E362E] text-[#F2EFE9] font-medium'
                : 'text-[#8E968E] hover:text-white'
            }`}
          >
            {tab === 'blocklist' ? `Prune (${state.blockedDomains.length})` : tab}
          </button>
        ))}
      </nav>

      {/* TAB 1: FOCUS */}
      {activeTab === 'focus' && (
        <main className="flex-1 flex flex-col items-center justify-between py-1">
          {/* Mode Switcher */}
          {!state.isRunning && (
            <div className="flex gap-1 bg-[#202520] p-1 rounded-full text-[11px] mb-1">
              <button
                onClick={() => setTimerMode('pomodoro')}
                className={`px-3 py-1 rounded-full transition cursor-pointer ${
                  timerMode === 'pomodoro'
                    ? 'bg-[#2E362E] text-[#A3C9A8] font-medium'
                    : 'text-[#8E968E]'
                }`}
              >
                Pomodoro
              </button>
              <button
                onClick={() => setTimerMode('flowtime')}
                className={`px-3 py-1 rounded-full transition cursor-pointer ${
                  timerMode === 'flowtime'
                    ? 'bg-[#2E362E] text-[#A3C9A8] font-medium'
                    : 'text-[#8E968E]'
                }`}
              >
                Flowtime (Count-Up)
              </button>
            </div>
          )}

          <div className="flex flex-col items-center">
            <BonsaiArt
              totalFocusedMinutes={state.totalFocusedMinutes}
              isRunning={state.isRunning}
              wilted={state.wilted}
              species={state.equippedSpecies}
              pot={state.equippedPot}
              accent={state.equippedAccent}
            />
            <span className="text-xs text-[#9CA39C] mt-1">
              {state.wilted
                ? 'Leaves wilted — finish a session to revive'
                : state.isRunning
                ? state.mode === 'flowtime'
                  ? 'Flowing — stop anytime to harvest Dewdrops'
                  : 'Pruning distractions in deep focus...'
                : 'Ready to cultivate'}
            </span>
          </div>

          <div className="my-3 text-center">
            <div className="text-5xl font-light tracking-widest tabular-nums">
              {mins}:{secs}
            </div>
            {!state.isRunning && timerMode === 'pomodoro' && (
              <div className="flex justify-center gap-2 mt-3">
                {[15, 25, 45, 60].map((m) => (
                  <button
                    key={m}
                    onClick={() => setSelectedMinutes(m)}
                    className={`px-3 py-1 rounded-md text-xs transition cursor-pointer ${
                      selectedMinutes === m
                        ? 'bg-[#6B9E78] text-[#121612] font-semibold'
                        : 'bg-[#232923] text-[#9CA39C] hover:text-white'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="w-full space-y-2">
            {!state.isRunning ? (
              <button
                onClick={handleStart}
                className="w-full py-3 rounded-xl bg-[#6B9E78] hover:bg-[#7DB38B] text-[#121612] font-semibold text-sm transition cursor-pointer"
              >
                {timerMode === 'pomodoro' ? 'Start Focus Session' : 'Start Flowtime'}
              </button>
            ) : state.mode === 'flowtime' ? (
              <button
                onClick={handleStop}
                className="w-full py-3 rounded-xl bg-[#6B9E78] hover:bg-[#7DB38B] text-[#121612] font-semibold text-sm transition cursor-pointer"
              >
                Finish & Harvest Dewdrops
              </button>
            ) : strictLocked ? (
              <div className="w-full py-3 rounded-xl bg-[#232923] text-[#9CA39C] text-center text-xs border border-[#323B32]">
                🔒 Strict Mode Active — Finish session to unlock
              </div>
            ) : (
              <button
                onClick={handleStop}
                className="w-full py-3 rounded-xl bg-[#3A2626] hover:bg-[#4D3030] text-[#E5989B] font-medium text-sm transition cursor-pointer"
              >
                Abandon Session (Wilts Tree)
              </button>
            )}
          </div>
        </main>
      )}

      {/* TAB 2: PRUNE LIST (BLOCKED SITES & STRICT MODE) */}
      {activeTab === 'blocklist' && (
        <main className="flex-1 flex flex-col py-1 justify-between">
          <div>
            {/* Strict Mode Toggle */}
            <div className="flex items-center justify-between bg-[#222822] p-3 rounded-xl border border-[#2F382F] mb-3">
              <div>
                <div className="text-xs font-medium flex items-center gap-1.5">
                  Strict Anti-Bypass Lock
                  {!state.isPro && (
                    <span className="text-[10px] bg-[#7FC8F8]/15 text-[#7FC8F8] px-1.5 py-0.5 rounded">
                      PRO
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#8E968E]">
                  Prevents cancelling active Pomodoro timers
                </p>
              </div>
              <button
                onClick={handleToggleStrictMode}
                className={`w-10 h-5 rounded-full transition p-0.5 cursor-pointer ${
                  state.strictMode && state.isPro ? 'bg-[#6B9E78]' : 'bg-[#353E35]'
                }`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-white transition-transform ${
                    state.strictMode && state.isPro ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-[#9CA39C] mb-2">
              <span>Blocked Domains</span>
              {!state.isPro && (
                <span>
                  {state.blockedDomains.length}/{FREE_DOMAIN_LIMIT} Free
                </span>
              )}
            </div>

            <form onSubmit={handleAddDomain} className="flex gap-2 mb-3">
              <input
                type="text"
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="e.g. tiktok.com"
                className="flex-1 bg-[#222822] border border-[#323B32] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#6B9E78]"
              />
              <button
                type="submit"
                className="px-3 py-2 bg-[#6B9E78] text-[#121612] rounded-lg text-xs font-semibold cursor-pointer"
              >
                Add
              </button>
            </form>

            <div className="space-y-1.5 overflow-y-auto max-h-52">
              {state.blockedDomains.map((domain) => (
                <div
                  key={domain}
                  className="flex items-center justify-between bg-[#222822] px-3 py-2 rounded-lg border border-[#2D352D] text-xs"
                >
                  <span>{domain}</span>
                  {!state.isRunning && (
                    <button
                      onClick={() => handleRemoveDomain(domain)}
                      className="text-[#E5989B] hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {!state.isPro && (
            <button
              onClick={() => setShowUpgrade(true)}
              className="w-full mt-3 py-2.5 rounded-xl bg-gradient-to-r from-[#5B8E68] to-[#73A69D] text-[#121612] font-semibold text-xs cursor-pointer"
            >
              Upgrade to Bonsai Pro ($4.99/mo or $29.99 Lifetime)
            </button>
          )}
        </main>
      )}

      {/* TAB 3: GARDEN SHOP */}
      {activeTab === 'shop' && (
        <main className="flex-1 flex flex-col py-1 overflow-y-auto">
          <p className="text-xs text-[#9CA39C] mb-3">
            Customize your bonsai with earned Dewdrops:
          </p>
          <div className="grid grid-cols-2 gap-2">
            {SHOP_ITEMS.map((item) => {
              const unlocked = state.unlockedItems.includes(item.id);
              const equipped =
                (item.category === 'species' && state.equippedSpecies === item.value) ||
                (item.category === 'pot' && state.equippedPot === item.value) ||
                (item.category === 'accent' && state.equippedAccent === item.value);
              const lockedByPro = item.proOnly && !state.isPro;

              return (
                <button
                  key={item.id}
                  onClick={() => handleBuyOrEquip(item)}
                  disabled={!lockedByPro && !unlocked && state.dewdrops < item.cost}
                  className={`p-3 rounded-xl border text-left transition flex flex-col justify-between cursor-pointer ${
                    equipped
                      ? 'bg-[#263327] border-[#6B9E78]'
                      : 'bg-[#222822] border-[#2F382F] hover:border-[#495749] disabled:opacity-40'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-wider text-[#8E968E]">
                        {item.category}
                      </span>
                      {lockedByPro && (
                        <span className="text-[9px] bg-[#7FC8F8]/15 text-[#7FC8F8] px-1 rounded">
                          PRO
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-medium mt-0.5">{item.name}</div>
                  </div>
                  <div className="mt-2 text-[11px] font-semibold">
                    {lockedByPro ? (
                      <span className="text-[#7FC8F8]">Unlock Pro</span>
                    ) : equipped ? (
                      <span className="text-[#A3C9A8]">Equipped</span>
                    ) : unlocked ? (
                      <span className="text-[#9CA39C]">Equip</span>
                    ) : (
                      <span className="text-[#7FC8F8]">💧 {item.cost}</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </main>
      )}

      {/* CUSTOM PRO UPGRADE MODAL */}
      {showUpgrade && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#161a16] border border-[#6B9E78]/40 p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#D9EADC]">
                  Cultivate Your Deepest Focus
                </h2>
                <p className="text-[11px] text-[#9CA39C] mt-0.5">
                  Unlock Bonsai Pro and nurture your digital garden without distractions.
                </p>
              </div>
              <button
                onClick={() => setShowUpgrade(false)}
                className="text-[#8E968E] hover:text-white text-sm px-1 cursor-pointer"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2.5">
              {/* Lifetime Highlight */}
              <button
                onClick={() => openCheckout('lifetime')}
                className="w-full flex items-center justify-between p-3.5 rounded-xl bg-[#6B9E78]/20 hover:bg-[#6B9E78]/30 border border-[#6B9E78] transition cursor-pointer"
              >
                <div className="text-left">
                  <span className="inline-block text-[9px] font-bold uppercase tracking-wider bg-[#6B9E78]/30 text-[#A3D9B1] px-1.5 py-0.5 rounded mb-1">
                    Best Value · Lifetime
                  </span>
                  <div className="text-sm font-semibold text-[#F2EFE9]">
                    Ancient Masterpiece
                  </div>
                  <div className="text-[11px] text-[#C5D1C5]">
                    Pay once, grow forever. No subscriptions.
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-base font-bold text-[#A3D9B1]">$29.99</div>
                  <div className="text-[10px] text-[#9CA39C]">Once</div>
                </div>
              </button>

              {/* Monthly Anchor */}
              <button
                onClick={() => openCheckout('monthly')}
                className="w-full flex items-center justify-between p-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition cursor-pointer"
              >
                <div className="text-left">
                  <div className="text-sm font-medium text-[#F2EFE9]">
                    Monthly Practice
                  </div>
                  <div className="text-[11px] text-[#9CA39C]">
                    Flexible focus, cancel anytime
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-base font-semibold text-[#F2EFE9]">$4.99</div>
                  <div className="text-[10px] text-[#9CA39C]">/ month</div>
                </div>
              </button>
            </div>

            <ul className="text-[11px] text-[#C5D1C5] space-y-1.5 pt-1 border-t border-[#2A312A]">
              <li>✓ Unlimited blocked websites</li>
              <li>✓ Strict Anti-Bypass Lock</li>
              <li>✓ All rare bonsai species, pots &amp; accents</li>
              <li>✓ Ambient rain &amp; nature soundscapes</li>
            </ul>

            <p className="text-[10px] text-center text-[#8E968E]">
              Secured by Stripe · 100% secure checkout
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
