import { browser } from 'wxt/browser';
import type { Settings } from '../types';
import { STORAGE_KEY_SETTINGS } from '../constants';

const DEFAULT_SETTINGS: Settings = {
  provider: 'openai',
  apiEndpoint: 'https://api.openai.com',
  model: 'gpt-4o-mini',
  apiKey: '',
  language: 'ko',
};

/**
 * Retrieves the current settings from browser.storage.local.
 * Returns defaults for any missing fields.
 */
export async function getSettings(): Promise<Settings> {
  const result = await browser.storage.local.get(STORAGE_KEY_SETTINGS);
  const stored = result[STORAGE_KEY_SETTINGS] as Partial<Settings> | undefined;
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
  };
}

/**
 * Persists a partial settings update, merging with existing settings.
 */
export async function saveSettings(settings: Partial<Settings>): Promise<void> {
  const current = await getSettings();
  const updated: Settings = {
    ...current,
    ...settings,
  };
  await browser.storage.local.set({ [STORAGE_KEY_SETTINGS]: updated });
}

/**
 * Convenience helper to retrieve only the API key.
 */
export async function getApiKey(): Promise<string> {
  const settings = await getSettings();
  return settings.apiKey;
}
