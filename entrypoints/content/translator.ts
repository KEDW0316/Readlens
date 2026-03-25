import { createElement } from 'react';
import { browser } from 'wxt/browser';
import type { MessageResponse, WordTranslateResult, SentenceTranslateResult } from '@/lib/types';
import { MAX_SENTENCE_LENGTH, DEBOUNCE_CLICK_MS, DEBOUNCE_SELECT_MS } from '@/lib/constants';
import { detectWordAtPoint } from './word-detector';
import { isInsideCodeBlock } from './code-detector';
import { createShadowHost, mountReactInShadow, unmountAll } from './ui/mount';
import Tooltip from './ui/Tooltip';
import Popup from './ui/Popup';

// ---------------------------------------------------------------------------
// Debounce helper
// ---------------------------------------------------------------------------
function debounce<T extends (...args: Parameters<T>) => void>(
  fn: T,
  ms: number,
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: Parameters<T>) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

// ---------------------------------------------------------------------------
// Active tooltip / popup lifecycle
// ---------------------------------------------------------------------------
interface ActiveOverlay {
  host: HTMLDivElement;
  word: string;
  sentence: string;
}

let activeOverlay: ActiveOverlay | null = null;

function closeActiveOverlay(): void {
  if (activeOverlay) {
    activeOverlay.host.remove();
    activeOverlay = null;
  }
  unmountAll();
}

// ---------------------------------------------------------------------------
// Send message to background
// ---------------------------------------------------------------------------
async function sendMessage<T>(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  request: any,
): Promise<T | null> {
  try {
    const response = (await browser.runtime.sendMessage(request as any)) as MessageResponse<T>;
    if (response.success && response.data !== undefined) {
      return response.data;
    }
    return null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Tooltip (word translation)
// ---------------------------------------------------------------------------
function showTooltip(
  word: string,
  sentence: string,
  position: { x: number; y: number },
  result: WordTranslateResult | null,
  isLoading: boolean,
  error: string | null,
  onRetry?: () => void,
): { host: HTMLDivElement } {
  closeActiveOverlay();

  const { host, shadow } = createShadowHost();

  const onSave = () => {
    browser.runtime.sendMessage({
      type: 'saveVocab',
      entry: {
        word,
        sentence,
        contextMeaning: result?.contextMeaning ?? '',
        dictMeaning: result?.dictMeaning ?? '',
        pageUrl: location.href,
        pageTitle: document.title,
      },
    } as any);
  };

  const onClose = () => {
    host.remove();
    activeOverlay = null;
  };

  mountReactInShadow(
    shadow,
    createElement(Tooltip, {
      word,
      contextMeaning: result?.contextMeaning ?? '',
      dictMeaning: result?.dictMeaning ?? '',
      position,
      onSave,
      onClose,
      isLoading,
      error,
      onRetry,
    }),
  );

  document.body.appendChild(host);
  activeOverlay = { host, word, sentence };
  return { host };
}

async function handleWordClick(x: number, y: number): Promise<void> {
  const element = document.elementFromPoint(x, y);
  if (!element) return;
  if (isInsideCodeBlock(element)) return;

  const detected = detectWordAtPoint(x, y);
  if (!detected) return;

  const { word, sentence } = detected;

  // Show loading state immediately
  showTooltip(word, sentence, { x, y }, null, true, null);

  const result = await sendMessage<WordTranslateResult>({
    type: 'translateWord',
    word,
    sentence: sentence.slice(0, MAX_SENTENCE_LENGTH),
    pageTitle: document.title,
  });

  // Re-render with result or error
  if (activeOverlay?.word === word) {
    showTooltip(
      word,
      sentence,
      { x, y },
      result,
      false,
      result ? null : 'Translation failed. Check your API key in options.',
      result ? undefined : () => handleWordClick(x, y),
    );
  }
}

// ---------------------------------------------------------------------------
// Popup (sentence translation)
// ---------------------------------------------------------------------------
function showPopup(
  original: string,
  position: { x: number; y: number },
  result: SentenceTranslateResult | null,
  isLoading: boolean,
  error: string | null,
  onRetry?: () => void,
): { host: HTMLDivElement } {
  closeActiveOverlay();

  const { host, shadow } = createShadowHost();

  const onSave = () => {
    // Split sentence into individual words and save each as vocab
    const words = original
      .split(/\s+/)
      .map((w) => w.replace(/[^a-zA-Z'-]/g, '').trim())
      .filter((w) => w.length > 2);

    words.forEach((word) => {
      browser.runtime.sendMessage({
        type: 'saveVocab',
        entry: {
          word,
          sentence: original,
          contextMeaning: result?.translation ?? '',
          dictMeaning: '',
          pageUrl: location.href,
          pageTitle: document.title,
        },
      } as any);
    });
  };

  const onClose = () => {
    host.remove();
    activeOverlay = null;
  };

  mountReactInShadow(
    shadow,
    createElement(Popup, {
      original,
      translation: result?.translation ?? '',
      grammarTip: result?.grammarTip ?? '',
      position,
      onSave,
      onClose,
      isLoading,
      error,
      onRetry,
    }),
  );

  document.body.appendChild(host);
  activeOverlay = { host, word: '', sentence: original };
  return { host };
}

async function handleTextSelection(): Promise<void> {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) return;

  const text = selection.toString().trim();
  if (!text || text.length < 10) return;
  if (text.length > MAX_SENTENCE_LENGTH) return;

  // Check that the selection anchor is not inside a code block
  const anchorNode = selection.anchorNode;
  const anchorElement =
    anchorNode?.nodeType === Node.ELEMENT_NODE
      ? (anchorNode as Element)
      : anchorNode?.parentElement;

  if (anchorElement && isInsideCodeBlock(anchorElement)) return;

  // Position popup below the selection
  const range = selection.getRangeAt(0);
  const rect = range.getBoundingClientRect();
  const position = { x: rect.left, y: rect.bottom };

  const sentence = text.slice(0, MAX_SENTENCE_LENGTH);

  // Show loading state
  showPopup(sentence, position, null, true, null);

  const result = await sendMessage<SentenceTranslateResult>({
    type: 'translateSentence',
    sentence,
    pageTitle: document.title,
    documentType: detectDocumentType(),
  });

  if (activeOverlay?.sentence === sentence) {
    showPopup(
      sentence,
      position,
      result,
      false,
      result ? null : 'Translation failed. Check your API key in options.',
      result ? undefined : () => handleTextSelection(),
    );
  }
}

function detectDocumentType(): string {
  const hostname = location.hostname;
  if (hostname.includes('github.com') || hostname.includes('gitlab.com')) {
    return 'technical documentation';
  }
  if (hostname.includes('stackoverflow.com')) {
    return 'Q&A forum';
  }
  if (hostname.includes('medium.com') || hostname.includes('dev.to')) {
    return 'blog article';
  }
  return 'web page';
}

// ---------------------------------------------------------------------------
// Event handler references (needed for cleanup)
// ---------------------------------------------------------------------------
const debouncedClickHandler = debounce((e: MouseEvent) => {
  handleWordClick(e.clientX, e.clientY);
}, DEBOUNCE_CLICK_MS);

const debouncedSelectHandler = debounce(() => {
  handleTextSelection();
}, DEBOUNCE_SELECT_MS);

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Activates ReadLens: attaches click and mouseup listeners to the document. */
export function activate(): void {
  document.addEventListener('click', debouncedClickHandler);
  document.addEventListener('mouseup', debouncedSelectHandler);
  document.body.style.cursor = 'crosshair';
}

/** Deactivates ReadLens: removes listeners and closes any open overlay. */
export function deactivate(): void {
  document.removeEventListener('click', debouncedClickHandler);
  document.removeEventListener('mouseup', debouncedSelectHandler);
  document.body.style.cursor = '';
  closeActiveOverlay();
}
