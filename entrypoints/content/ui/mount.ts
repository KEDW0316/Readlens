import { createRoot } from 'react-dom/client';
import type { ReactElement } from 'react';
import shadowCss from './shadow.css?inline';

const SHADOW_HOST_ATTR = 'data-readlens-host';

export interface ShadowHost {
  host: HTMLDivElement;
  shadow: ShadowRoot;
}

/**
 * Creates a div element, attaches an open shadow DOM to it,
 * resets all inherited styles with `all: initial`, and injects
 * Tailwind CSS into the shadow root. Returns the host and shadow root.
 */
export function createShadowHost(): ShadowHost {
  const host = document.createElement('div');
  host.setAttribute(SHADOW_HOST_ATTR, 'true');
  // Ensure the host div itself doesn't interfere with layout
  host.style.cssText = 'all: initial; position: fixed; z-index: 2147483647;';

  const shadow = host.attachShadow({ mode: 'open' });

  // Inject Tailwind CSS (inlined at build time via ?inline import)
  const style = document.createElement('style');
  style.textContent = shadowCss;
  shadow.appendChild(style);

  // Apply base reset inside the shadow DOM
  const resetStyle = document.createElement('style');
  resetStyle.textContent = `
    :host {
      all: initial;
      display: block;
    }
  `;
  shadow.appendChild(resetStyle);

  return { host, shadow };
}

/**
 * Renders a React element into the given shadow root.
 * Creates a container div inside the shadow root and mounts the React tree.
 */
export function mountReactInShadow(shadow: ShadowRoot, component: ReactElement): void {
  const container = document.createElement('div');
  shadow.appendChild(container);
  const root = createRoot(container);
  root.render(component);
}

/**
 * Removes all ReadLens shadow host elements from the document body.
 */
export function unmountAll(): void {
  const hosts = document.querySelectorAll(`[${SHADOW_HOST_ATTR}]`);
  hosts.forEach((host) => host.remove());
}
