import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: 'ReadLens',
    description: 'Context-aware English reading assistant for developers',
    permissions: ['storage', 'unlimitedStorage', 'sidePanel', 'activeTab'],
    host_permissions: ['https://api.openai.com/*'],
    optional_host_permissions: ['http://*/*', 'https://*/*'],
    commands: {
      'toggle-readlens': {
        suggested_key: {
          default: 'Alt+R',
        },
        description: 'Toggle ReadLens translation mode',
      },
    },
  },
});
