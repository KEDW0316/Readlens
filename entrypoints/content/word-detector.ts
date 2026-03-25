/** Punctuation characters that mark sentence boundaries */
const SENTENCE_BOUNDARY_RE = /[.?!]/;

/** Characters that count as word separators (whitespace + punctuation except hyphens) */
const WORD_SEPARATOR_RE = /[\s,;:'"()\[\]{}|<>\/\\@#$%^&*+=~`]/;

interface CaretInfo {
  node: Text;
  offset: number;
}

/**
 * Resolves the text node and character offset at the given viewport coordinates.
 * Uses caretPositionFromPoint (Chrome 128+) with fallback to caretRangeFromPoint.
 */
function getCaretAt(x: number, y: number): CaretInfo | null {
  // Prefer the modern API (Chrome 128+)
  if ('caretPositionFromPoint' in document) {
    const pos = document.caretPositionFromPoint(x, y);
    if (pos && pos.offsetNode.nodeType === Node.TEXT_NODE) {
      return { node: pos.offsetNode as Text, offset: pos.offset };
    }
  }

  // Fallback: caretRangeFromPoint (older Chrome / Safari)
  if ('caretRangeFromPoint' in document) {
    const range = (document as Document & { caretRangeFromPoint(x: number, y: number): Range | null }).caretRangeFromPoint(x, y);
    if (range && range.startContainer.nodeType === Node.TEXT_NODE) {
      return { node: range.startContainer as Text, offset: range.startOffset };
    }
  }

  return null;
}

/**
 * Given a text string and an offset within it, expands the offset to find
 * the word boundaries. Handles hyphenated-words as single tokens. Returns
 * the word and its start/end indices, or null if the offset falls on whitespace.
 */
function expandToWord(
  text: string,
  offset: number,
): { word: string; start: number; end: number } | null {
  if (offset < 0 || offset >= text.length) return null;

  // If the character at offset is a separator, try offset - 1
  let pivot = offset;
  if (WORD_SEPARATOR_RE.test(text[pivot])) {
    if (pivot > 0 && !WORD_SEPARATOR_RE.test(text[pivot - 1])) {
      pivot = pivot - 1;
    } else {
      return null;
    }
  }

  // Expand left
  let start = pivot;
  while (start > 0) {
    const ch = text[start - 1];
    if (WORD_SEPARATOR_RE.test(ch)) break;
    start--;
  }

  // Expand right
  let end = pivot;
  while (end < text.length - 1) {
    const ch = text[end + 1];
    if (WORD_SEPARATOR_RE.test(ch)) break;
    end++;
  }

  const word = text.slice(start, end + 1).trim();
  if (!word || word.length < 2) return null;

  // Reject pure numeric or single character tokens
  if (/^\d+$/.test(word)) return null;

  return { word, start, end: end + 1 };
}

/**
 * Extracts the containing sentence from the text node.
 * Searches within the full text content of the parent block element.
 * Falls back to the entire text node if no sentence boundary is found.
 */
function extractSentence(textNode: Text, wordStart: number, wordEnd: number): string {
  const text = textNode.textContent ?? '';
  if (!text) return '';

  // Find the last sentence boundary before the word
  let sentStart = 0;
  for (let i = wordStart - 1; i >= 0; i--) {
    if (SENTENCE_BOUNDARY_RE.test(text[i])) {
      sentStart = i + 1;
      break;
    }
  }

  // Find the first sentence boundary at or after the end of the word
  let sentEnd = text.length;
  for (let i = wordEnd; i < text.length; i++) {
    if (SENTENCE_BOUNDARY_RE.test(text[i])) {
      sentEnd = i + 1;
      break;
    }
  }

  return text.slice(sentStart, sentEnd).replace(/\s+/g, ' ').trim();
}

/**
 * Detects the word at the given viewport coordinates and its surrounding sentence.
 * Returns null if no valid word is found.
 */
export function detectWordAtPoint(
  x: number,
  y: number,
): { word: string; sentence: string } | null {
  const caret = getCaretAt(x, y);
  if (!caret) return null;

  const text = caret.node.textContent ?? '';
  if (!text) return null;

  const wordInfo = expandToWord(text, caret.offset);
  if (!wordInfo) return null;

  const sentence = extractSentence(caret.node, wordInfo.start, wordInfo.end);

  return {
    word: wordInfo.word,
    sentence: sentence || text.trim(),
  };
}
