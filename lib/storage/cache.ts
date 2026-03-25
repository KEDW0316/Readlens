import { browser } from 'wxt/browser';
import type { CacheEntry, TranslateResult } from '../types';
import { STORAGE_KEY_CACHE, CACHE_MAX, CACHE_TTL_MS } from '../constants';

// In-memory index: cache key → index in the entries array.
// Populated lazily on first access and kept in sync with mutations.
let memoryIndex: Map<string, number> | null = null;

/**
 * Normalizes text for consistent cache keying: lowercase, collapse whitespace, trim.
 */
export function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Produces a SHA-256 hex digest for the cache key derived from word + sentence.
 */
export async function getCacheKey(word: string, sentence: string, language?: string, model?: string): Promise<string> {
  const normalized = `${normalize(word)}||${normalize(sentence)}||${language ?? 'ko'}||${model ?? 'gpt-4o-mini'}`;
  const encoded = new TextEncoder().encode(normalized);
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Loads all cache entries from storage and rebuilds the in-memory index.
 */
async function loadEntries(): Promise<CacheEntry[]> {
  const result = await browser.storage.local.get(STORAGE_KEY_CACHE);
  const entries = (result[STORAGE_KEY_CACHE] as CacheEntry[] | undefined) ?? [];

  // Rebuild the index every time entries are loaded fresh from storage.
  memoryIndex = new Map();
  for (let i = 0; i < entries.length; i++) {
    memoryIndex.set(entries[i].key, i);
  }

  return entries;
}

/**
 * Persists entries to storage. Does NOT update the in-memory index;
 * callers are responsible for keeping `memoryIndex` consistent.
 */
async function saveEntries(entries: CacheEntry[]): Promise<void> {
  await browser.storage.local.set({ [STORAGE_KEY_CACHE]: entries });
}

/**
 * Returns the cached TranslateResult for the given key, or null if missing/expired.
 */
export async function getCache(key: string): Promise<TranslateResult | null> {
  const entries = await loadEntries();

  const index = memoryIndex!.get(key);
  if (index === undefined) return null;

  const entry = entries[index];
  if (!entry) return null;

  const isExpired = Date.now() - entry.createdAt > CACHE_TTL_MS;
  if (isExpired) {
    // Remove stale entry from both storage and index.
    entries.splice(index, 1);
    memoryIndex!.delete(key);
    // Re-index entries after the removed position.
    for (let i = index; i < entries.length; i++) {
      memoryIndex!.set(entries[i].key, i);
    }
    await saveEntries(entries);
    return null;
  }

  return entry.result;
}

/**
 * Stores a TranslateResult under the given key.
 * If the cache already contains the key, moves the entry to the end (most-recently used).
 * Evicts the oldest entry when the cache exceeds CACHE_MAX.
 */
export async function setCache(key: string, result: TranslateResult): Promise<void> {
  const entries = await loadEntries();

  const existingIndex = memoryIndex!.get(key);

  if (existingIndex !== undefined) {
    // Remove the existing entry so it can be re-inserted at the end (LRU promotion).
    entries.splice(existingIndex, 1);
    // Re-index everything after the removed position.
    for (let i = existingIndex; i < entries.length; i++) {
      memoryIndex!.set(entries[i].key, i);
    }
  }

  const newEntry: CacheEntry = { key, result, createdAt: Date.now() };
  entries.push(newEntry);
  memoryIndex!.set(key, entries.length - 1);

  // Evict the oldest entry (index 0) when over capacity.
  if (entries.length > CACHE_MAX) {
    const evicted = entries.shift()!;
    memoryIndex!.delete(evicted.key);
    // Decrement all remaining indices by 1.
    for (const [k, idx] of memoryIndex!) {
      memoryIndex!.set(k, idx - 1);
    }
  }

  await saveEntries(entries);
}

/**
 * Removes all entries that have exceeded the TTL from storage.
 */
export async function clearExpiredCache(): Promise<void> {
  const entries = await loadEntries();
  const now = Date.now();
  const fresh = entries.filter((e) => now - e.createdAt <= CACHE_TTL_MS);

  if (fresh.length !== entries.length) {
    // Rebuild the index for the compacted array.
    memoryIndex = new Map();
    for (let i = 0; i < fresh.length; i++) {
      memoryIndex.set(fresh[i].key, i);
    }
    await saveEntries(fresh);
  }
}
