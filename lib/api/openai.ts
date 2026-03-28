import type { WordTranslateResult, SentenceTranslateResult } from '../types';
import {
  API_TIMEOUT_WORD_MS,
  API_TIMEOUT_SENTENCE_MS,
  LLM_PRESETS,
} from '../constants';
import { getSettings } from '../storage/settings';
import {
  buildWordSystemPrompt,
  buildSentenceSystemPrompt,
  buildWordPrompt,
  buildSentencePrompt,
} from './prompts';

// ---------------------------------------------------------------------------
// Error types
// ---------------------------------------------------------------------------

export class OpenAINetworkError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = 'OpenAINetworkError';
  }
}

export class OpenAIRateLimitError extends Error {
  constructor() {
    super('OpenAI rate limit exceeded. Please wait before retrying.');
    this.name = 'OpenAIRateLimitError';
  }
}

export class OpenAIAuthError extends Error {
  constructor() {
    super('Invalid or missing OpenAI API key.');
    this.name = 'OpenAIAuthError';
  }
}

export class OpenAIParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OpenAIParseError';
  }
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Attempts to extract a JSON object from the raw LLM response string.
 * First tries a direct JSON.parse; if that fails, looks for a JSON block
 * inside markdown code fences (```json ... ``` or ``` ... ```).
 */
function extractJson(raw: string): unknown {
  const trimmed = raw.trim();

  // Direct parse attempt.
  try {
    return JSON.parse(trimmed);
  } catch {
    // Fall through to markdown extraction.
  }

  // Try to extract from a markdown code fence.
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch {
      // Fall through.
    }
  }

  // Last resort: find the first {...} block in the string.
  const braceMatch = trimmed.match(/\{[\s\S]*\}/);
  if (braceMatch) {
    try {
      return JSON.parse(braceMatch[0]);
    } catch {
      // Fall through.
    }
  }

  throw new OpenAIParseError(
    `Could not parse JSON from model response: ${trimmed.slice(0, 200)}`,
  );
}

interface ChatCompletionOptions {
  systemPrompt: string;
  userMessage: string;
  timeoutMs: number;
  apiKey: string;
  apiEndpoint: string;
  model: string;
}

// ---------------------------------------------------------------------------
// Endpoint validation (SSRF prevention)
// ---------------------------------------------------------------------------

const ALLOWED_SCHEMES = ['https:', 'http:'];
const PRIVATE_IP_RE =
  /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.0\.0\.0|::1|\[::1\])/;

function validateEndpoint(endpoint: string): void {
  let parsed: URL;
  try {
    parsed = new URL(endpoint);
  } catch {
    throw new OpenAINetworkError(`Invalid API endpoint URL: ${endpoint}`);
  }
  if (!ALLOWED_SCHEMES.includes(parsed.protocol)) {
    throw new OpenAINetworkError(`Disallowed URL scheme: ${parsed.protocol}`);
  }
  // Allow localhost for Ollama; block other private/link-local addresses
  const host = parsed.hostname;
  if (host !== 'localhost' && PRIVATE_IP_RE.test(host)) {
    throw new OpenAINetworkError(`Requests to private network addresses are not allowed: ${host}`);
  }
}

/**
 * Sends a chat completion request to an OpenAI-compatible endpoint
 * and returns the raw message content string.
 */
async function chatCompletion(options: ChatCompletionOptions): Promise<string> {
  const { systemPrompt, userMessage, timeoutMs, apiKey, apiEndpoint, model } = options;

  validateEndpoint(apiEndpoint);

  const url = `${apiEndpoint}/v1/chat/completions`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
        temperature: 0.2,
        max_tokens: 512,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new OpenAINetworkError(`Request timed out after ${timeoutMs}ms.`, err);
    }
    throw new OpenAINetworkError('Network error while contacting LLM API.', err);
  } finally {
    clearTimeout(timeoutId);
  }

  if (response.status === 429) {
    throw new OpenAIRateLimitError();
  }

  if (response.status === 401) {
    throw new OpenAIAuthError();
  }

  if (!response.ok) {
    throw new OpenAINetworkError(
      `LLM API request failed (HTTP ${response.status}). Please check your settings.`,
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const json = (await response.json()) as any;
  const content: string | undefined = json?.choices?.[0]?.message?.content;

  if (typeof content !== 'string' || content.trim() === '') {
    throw new OpenAIParseError('Empty or missing content in OpenAI response.');
  }

  return content;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Calls OpenAI to translate a single word within its surrounding sentence.
 * Returns contextMeaning and dictMeaning.
 */
export async function translateWord(
  word: string,
  sentence: string,
  pageTitle: string,
): Promise<WordTranslateResult> {
  const { apiKey, language, apiEndpoint, model, provider } = await getSettings();
  const preset = LLM_PRESETS[provider];
  if (preset?.requiresKey && !apiKey) {
    throw new OpenAIAuthError();
  }

  const userMessage = buildWordPrompt(word, sentence, pageTitle);
  const content = await chatCompletion({
    systemPrompt: buildWordSystemPrompt(language),
    userMessage,
    timeoutMs: API_TIMEOUT_WORD_MS,
    apiKey,
    apiEndpoint,
    model,
  });

  const parsed = extractJson(content) as Record<string, unknown>;

  if (
    typeof parsed.contextMeaning !== 'string' ||
    typeof parsed.dictMeaning !== 'string'
  ) {
    throw new OpenAIParseError(
      'Model response is missing required fields: contextMeaning, dictMeaning.',
    );
  }

  return {
    contextMeaning: parsed.contextMeaning,
    dictMeaning: parsed.dictMeaning,
  };
}

/**
 * Calls OpenAI to explain a full sentence, providing a translation/paraphrase
 * and a grammar tip.
 */
export async function translateSentence(
  sentence: string,
  pageTitle: string,
  documentType: string,
): Promise<SentenceTranslateResult> {
  const { apiKey, language, apiEndpoint, model, provider } = await getSettings();
  const preset = LLM_PRESETS[provider];
  if (preset?.requiresKey && !apiKey) {
    throw new OpenAIAuthError();
  }

  const userMessage = buildSentencePrompt(sentence, pageTitle, documentType);
  const content = await chatCompletion({
    systemPrompt: buildSentenceSystemPrompt(language),
    userMessage,
    timeoutMs: API_TIMEOUT_SENTENCE_MS,
    apiKey,
    apiEndpoint,
    model,
  });

  const parsed = extractJson(content) as Record<string, unknown>;

  if (
    typeof parsed.translation !== 'string' ||
    typeof parsed.grammarTip !== 'string'
  ) {
    throw new OpenAIParseError(
      'Model response is missing required fields: translation, grammarTip.',
    );
  }

  return {
    translation: parsed.translation,
    grammarTip: parsed.grammarTip,
  };
}
