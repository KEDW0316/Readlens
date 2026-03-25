import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'ReadLens',
    description: 'Context-aware English reading assistant for developers',
    permissions: ['storage', 'unlimitedStorage', 'sidePanel', 'activeTab'],
    host_permissions: ['https://api.openai.com/*'],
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
