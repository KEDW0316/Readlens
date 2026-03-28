import { browser } from 'wxt/browser';
import type { VocabEntry } from '../types';
import { STORAGE_KEY_VOCAB } from '../constants';

const VOCAB_MAX = 2000;

/**
 * Generates a cryptographically random UUID for new vocab entries.
 */
export function generateId(): string {
  return crypto.randomUUID();
}

/**
 * Loads all stored vocab entries from browser.storage.local.
 */
async function loadVocab(): Promise<VocabEntry[]> {
  const result = await browser.storage.local.get(STORAGE_KEY_VOCAB);
  return (result[STORAGE_KEY_VOCAB] as VocabEntry[] | undefined) ?? [];
}

/**
 * Persists the full vocab array to browser.storage.local.
 * Trims to VOCAB_MAX by evicting the oldest entries when over capacity.
 */
async function saveAllVocab(entries: VocabEntry[]): Promise<void> {
  const trimmed =
    entries.length > VOCAB_MAX
      ? entries.sort((a, b) => b.createdAt - a.createdAt).slice(0, VOCAB_MAX)
      : entries;
  await browser.storage.local.set({ [STORAGE_KEY_VOCAB]: trimmed });
}

/**
 * Returns all vocab entries, optionally filtered by a query string.
 * The filter checks both the word and contextMeaning fields (case-insensitive).
 */
export async function getVocab(query?: string): Promise<VocabEntry[]> {
  const entries = await loadVocab();
  if (!query || query.trim() === '') {
    return entries;
  }
  const lower = query.toLowerCase().trim();
  return entries.filter(
    (e) =>
      e.word.toLowerCase().includes(lower) ||
      e.contextMeaning.toLowerCase().includes(lower) ||
      e.dictMeaning.toLowerCase().includes(lower),
  );
}

/**
 * Saves a vocab entry.
 * Deduplication: if an entry with the same word (case-insensitive) and sentence already exists,
 * it is updated in-place. Otherwise a new entry is created.
 * Returns the saved entry.
 */
export async function saveVocab(
  entry: Omit<VocabEntry, 'id' | 'createdAt'>,
): Promise<VocabEntry> {
  const entries = await loadVocab();

  const normalizedWord = entry.word.toLowerCase().trim();
  const normalizedSentence = entry.sentence.trim();

  const existingIndex = entries.findIndex(
    (e) =>
      e.word.toLowerCase().trim() === normalizedWord &&
      e.sentence.trim() === normalizedSentence,
  );

  if (existingIndex !== -1) {
    // Update the existing entry while preserving its id and createdAt.
    const updated: VocabEntry = {
      ...entries[existingIndex],
      ...entry,
    };
    entries[existingIndex] = updated;
    await saveAllVocab(entries);
    return updated;
  }

  const newEntry: VocabEntry = {
    ...entry,
    id: generateId(),
    createdAt: Date.now(),
  };
  entries.push(newEntry);
  await saveAllVocab(entries);
  return newEntry;
}

/**
 * Removes the vocab entry with the given id from storage.
 * Silently does nothing if the id is not found.
 */
export async function deleteVocab(id: string): Promise<void> {
  const entries = await loadVocab();
  const filtered = entries.filter((e) => e.id !== id);
  if (filtered.length !== entries.length) {
    await saveAllVocab(filtered);
  }
}
