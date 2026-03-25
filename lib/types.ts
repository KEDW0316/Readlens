// Core types for ReadLens
export interface VocabEntry {
  id: string;
  word: string;
  sentence: string;
  contextMeaning: string;
  dictMeaning: string;
  pageUrl: string;
  pageTitle: string;
  createdAt: number;
}

export interface CacheEntry {
  key: string;
  result: TranslateResult;
  createdAt: number;
}

export interface TranslateWordRequest {
  type: 'translateWord';
  word: string;
  sentence: string;
  pageTitle: string;
}

export interface TranslateSentenceRequest {
  type: 'translateSentence';
  sentence: string;
  pageTitle: string;
  documentType: string;
}

export interface SaveVocabRequest {
  type: 'saveVocab';
  entry: Omit<VocabEntry, 'id' | 'createdAt'>;
}

export interface GetVocabRequest {
  type: 'getVocab';
  query?: string;
}

export interface GetSettingsRequest {
  type: 'getSettings';
}

export type MessageRequest =
  | TranslateWordRequest
  | TranslateSentenceRequest
  | SaveVocabRequest
  | GetVocabRequest
  | GetSettingsRequest;

export interface WordTranslateResult {
  contextMeaning: string;
  dictMeaning: string;
}

export interface SentenceTranslateResult {
  translation: string;
  grammarTip: string;
}

export type TranslateResult = WordTranslateResult | SentenceTranslateResult;

export interface MessageResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export type LLMProvider = 'openai' | 'ollama' | 'openrouter' | 'custom';

export interface Settings {
  provider: LLMProvider;
  apiEndpoint: string;
  model: string;
  apiKey: string;
  language: string;
}
