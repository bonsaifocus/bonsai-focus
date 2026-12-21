import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: 'Bonsai Focus - Visual Focus Timer & Website Blocker',
    description: 'Prune distractions and grow a living bonsai tree while blocking distracting websites.',
    version: '1.0.0',
    permissions: [
      'storage',
      'alarms',
      'declarativeNetRequest',
      'sidePanel',
      'management',
    ],
    host_permissions: ['<all_urls>'],
    side_panel: {
      default_path: 'sidepanel.html',
    },
    action: {
      default_title: 'Open Bonsai Focus',
    },
  },
});
