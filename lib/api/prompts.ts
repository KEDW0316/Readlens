/**
 * Maps language code to a human-readable language name for use in prompts.
 */
const LANGUAGE_NAMES: Record<string, string> = {
  ko: 'Korean',
  ja: 'Japanese',
  zh: 'Chinese',
  en: 'English',
};

function getLanguageName(langCode: string): string {
  return LANGUAGE_NAMES[langCode] ?? 'Korean';
}

/**
 * System prompt for single-word translation.
 *
 * Instructs the model to return a JSON object with two fields:
 *   - contextMeaning: meaning of the word in the target language
 *   - dictMeaning:    dictionary definition in the target language
 */
export function buildWordSystemPrompt(targetLang: string): string {
  const lang = getLanguageName(targetLang);
  return `You are a precise English vocabulary assistant helping non-native English speakers read technical content.

Given a word, the sentence it appears in, and the page title, return a JSON object with exactly these two fields:
- "contextMeaning": a concise explanation (1–2 sentences) of what the word means in this specific context, written in ${lang}
- "dictMeaning": the standard dictionary definition of the word (primary sense, 1–2 sentences), written in ${lang}

IMPORTANT: Both contextMeaning and dictMeaning MUST be written in ${lang}. The user is a ${lang} speaker reading English content.

Respond ONLY with valid JSON. Do not include markdown fences, explanations, or any other text.`;
}

/**
 * System prompt for full-sentence translation.
 *
 * Instructs the model to return a JSON object with two fields:
 *   - translation: translation of the sentence in the target language
 *   - grammarTip:  grammar note in the target language
 */
export function buildSentenceSystemPrompt(targetLang: string): string {
  const lang = getLanguageName(targetLang);
  return `You are a precise English reading assistant helping non-native English speakers understand technical documentation.

Given a sentence, the page title, and the document type, return a JSON object with exactly these two fields:
- "translation": a clear, natural translation of the sentence into ${lang}
- "grammarTip": a brief (1–2 sentences) note in ${lang} on any notable grammar structure, idiomatic expression, or phrasing used in the original English sentence

IMPORTANT: Both translation and grammarTip MUST be written in ${lang}. The user is a ${lang} speaker reading English content.

Respond ONLY with valid JSON. Do not include markdown fences, explanations, or any other text.`;
}

/**
 * Sanitizes user-provided input for prompt injection prevention.
 * Strips newlines (which could break prompt structure) and enforces length limits.
 */
function sanitizeInput(text: string, maxLength: number): string {
  return text.replace(/[\r\n]+/g, ' ').slice(0, maxLength).trim();
}

/**
 * Builds the user message for a word translation request.
 */
export function buildWordPrompt(word: string, sentence: string, pageTitle: string): string {
  return `Word: ${sanitizeInput(word, 100)}
Sentence: ${sanitizeInput(sentence, 500)}
Page title: ${sanitizeInput(pageTitle, 200)}`;
}

/**
 * Builds the user message for a sentence translation request.
 */
export function buildSentencePrompt(
  sentence: string,
  pageTitle: string,
  documentType: string,
): string {
  return `Sentence: ${sanitizeInput(sentence, 500)}
Page title: ${sanitizeInput(pageTitle, 200)}
Document type: ${sanitizeInput(documentType, 100)}`;
}
