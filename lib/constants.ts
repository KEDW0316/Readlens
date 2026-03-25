export const CACHE_MAX = 5000;
export const CACHE_TTL_DAYS = 7;
export const CACHE_TTL_MS = CACHE_TTL_DAYS * 24 * 60 * 60 * 1000;
export const MAX_SENTENCE_LENGTH = 500;
export const DEBOUNCE_CLICK_MS = 100;
export const DEBOUNCE_SELECT_MS = 200;
export const API_TIMEOUT_WORD_MS = 5000;
export const API_TIMEOUT_SENTENCE_MS = 10000;
export const RATE_LIMIT_RETRY_MS = 30000;
export const STORAGE_KEY_CACHE = 'readlens_cache';
export const STORAGE_KEY_VOCAB = 'readlens_vocab';
export const STORAGE_KEY_SETTINGS = 'readlens_settings';
export const LLM_PRESETS: Record<string, { endpoint: string; defaultModel: string; requiresKey: boolean }> = {
  openai:     { endpoint: 'https://api.openai.com',    defaultModel: 'gpt-4o-mini',         requiresKey: true  },
  ollama:     { endpoint: 'http://localhost:11434',     defaultModel: 'llama3.2',            requiresKey: false },
  openrouter: { endpoint: 'https://openrouter.ai/api', defaultModel: 'openai/gpt-4o-mini',  requiresKey: true  },
  custom:     { endpoint: '',                           defaultModel: '',                    requiresKey: true  },
};

export const CODE_SELECTORS = [
  'pre',
  'code',
  '[class*="highlight"]',
  '[class*="code-block"]',
  '[class*="CodeBlock"]',
  '[class*="prism"]',
  '[class*="hljs"]',
  '[data-language]',
  '[class*="monaco"]',
  '.cm-editor',
].join(', ');
