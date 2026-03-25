import { CODE_SELECTORS } from '@/lib/constants';

/**
 * Returns true if the given element or any of its ancestors
 * matches any of the code-block selectors defined in CODE_SELECTORS.
 */
export function isInsideCodeBlock(element: Element): boolean {
  let current: Element | null = element;
  while (current !== null) {
    if (current.matches(CODE_SELECTORS)) {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}
