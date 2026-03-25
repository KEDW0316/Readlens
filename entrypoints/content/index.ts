export default defineContentScript({
  matches: ['<all_urls>'],

  async main() {
    let isActive = false;
    let activateModule: typeof import('./translator') | null = null;

    /**
     * Lazily imports translator.ts and toggles the active state.
     * On first activation, the module is loaded and cached.
     */
    async function toggle(): Promise<void> {
      if (!activateModule) {
        activateModule = await import('./translator');
      }

      if (isActive) {
        isActive = false;
        activateModule.deactivate();
        showBadge(false);
      } else {
        isActive = true;
        activateModule.activate();
        showBadge(true);
      }
    }

    /**
     * Shows a brief visual indicator (a small floating badge) to signal
     * the ReadLens active/inactive state. Auto-hides after 1.5 s.
     */
    function showBadge(active: boolean): void {
      const existing = document.getElementById('readlens-badge');
      if (existing) existing.remove();

      const badge = document.createElement('div');
      badge.id = 'readlens-badge';
      badge.textContent = active ? 'ReadLens ON' : 'ReadLens OFF';
      badge.style.cssText = [
        'position: fixed',
        'bottom: 24px',
        'right: 24px',
        'z-index: 2147483647',
        'padding: 6px 14px',
        'border-radius: 20px',
        'font-family: system-ui, sans-serif',
        'font-size: 13px',
        'font-weight: 600',
        'color: #fff',
        `background: ${active ? '#2563eb' : '#6b7280'}`,
        'box-shadow: 0 4px 12px rgba(0,0,0,0.3)',
        'transition: opacity 0.3s',
        'pointer-events: none',
        'user-select: none',
      ].join('; ');

      document.body.appendChild(badge);

      // Fade out after 1.5 s and remove
      setTimeout(() => {
        badge.style.opacity = '0';
        setTimeout(() => badge.remove(), 300);
      }, 1500);
    }

    // -------------------------------------------------------------------
    // Keyboard listener: Alt+R (inline fallback for when the extension
    // command shortcut is not bound by the OS)
    // -------------------------------------------------------------------
    document.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.altKey && e.key === 'r') {
        e.preventDefault();
        toggle();
      }
    });

    // -------------------------------------------------------------------
    // Listen for 'toggle-readlens' messages sent by the background script
    // (fired when the user triggers the extension command)
    // -------------------------------------------------------------------
    browser.runtime.onMessage.addListener(
      (message: { type: string }, _sender, sendResponse) => {
        if (message?.type === 'toggle-readlens') {
          toggle()
            .then(() => sendResponse({ success: true }))
            .catch(() => sendResponse({ success: false }));
          return true; // async response
        }
        return false;
      },
    );
  },
});
