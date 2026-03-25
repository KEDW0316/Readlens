/**
 * System + user prompt template for single-word translation.
 *
 * Instructs the model to return a JSON object with two fields:
 *   - contextMeaning: meaning of the word as used in the given sentence
 *   - dictMeaning:    standard dictionary definition
 */
export const WORD_PROMPT_TEMPLATE = `You are a precise English vocabulary assistant helping developers read technical content.

Given a word, the sentence it appears in, and the page title, return a JSON object with exactly these two fields:
- "contextMeaning": a concise explanation (1–2 sentences) of what the word means in this specific context
- "dictMeaning": the standard dictionary definition of the word (primary sense, 1–2 sentences)

Respond ONLY with valid JSON. Do not include markdown fences, explanations, or any other text.

Example output:
{"contextMeaning":"In this context, 'ephemeral' refers to short-lived container instances that are created and destroyed dynamically.","dictMeaning":"Lasting for a very short time; transitory."}`;

/**
 * System + user prompt template for full-sentence translation.
 *
 * Instructs the model to return a JSON object with two fields:
 *   - translation: natural-language translation/explanation of the sentence
 *   - grammarTip:  a brief note on any notable grammar or phrasing
 */
export const SENTENCE_PROMPT_TEMPLATE = `You are a precise English reading assistant helping developers understand technical documentation.

Given a sentence, the page title, and the document type, return a JSON object with exactly these two fields:
- "translation": a clear, natural explanation or paraphrase of the sentence in plain English
- "grammarTip": a brief (1–2 sentences) note on any notable grammar structure, idiomatic expression, or phrasing used in the sentence

Respond ONLY with valid JSON. Do not include markdown fences, explanations, or any other text.

Example output:
{"translation":"This sentence means that the garbage collector will automatically reclaim memory that is no longer reachable from any live reference.","grammarTip":"The passive voice 'will be reclaimed' emphasizes the action rather than the agent performing it, which is common in technical writing."}`;

/**
 * Builds the user message for a word translation request.
 */
export function buildWordPrompt(word: string, sentence: string, pageTitle: string): string {
  return `Word: ${word}
Sentence: ${sentence}
Page title: ${pageTitle}`;
}

/**
 * Builds the user message for a sentence translation request.
 */
export function buildSentencePrompt(
  sentence: string,
  pageTitle: string,
  documentType: string,
): string {
  return `Sentence: ${sentence}
Page title: ${pageTitle}
Document type: ${documentType}`;
}
