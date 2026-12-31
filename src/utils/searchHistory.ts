import { Platform } from 'react-native';

/**
 * Recent searches, X-style: most recent first, duplicates move to the
 * top, capped at MAX_ENTRIES. Web persists to localStorage; native keeps
 * it in memory for the session, matching compose drafts and app settings
 * (no AsyncStorage dependency in the project yet).
 */
const STORAGE_KEY = 'libepan:search-history:v1';
const MAX_ENTRIES = 10;

let memoryHistory: string[] | null = null;

function sanitize(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const entries: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    const key = trimmed.toLowerCase();
    if (!trimmed || seen.has(key)) continue;
    seen.add(key);
    entries.push(trimmed);
    if (entries.length >= MAX_ENTRIES) break;
  }
  return entries;
}

function persist(entries: string[]): string[] {
  memoryHistory = entries;
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    try {
      if (entries.length === 0) {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
      }
    } catch {
      // Storage full/blocked: the in-memory copy still covers this session.
    }
  }
  return entries;
}

export function loadSearchHistory(): string[] {
  if (memoryHistory) return memoryHistory;
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') {
    return [];
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    memoryHistory = sanitize(JSON.parse(raw) as unknown);
    return memoryHistory;
  } catch {
    return [];
  }
}

/** Records a submitted search and returns the updated history. */
export function addSearchHistory(query: string): string[] {
  const trimmed = query.trim();
  if (!trimmed) return loadSearchHistory();
  const rest = loadSearchHistory().filter(
    (entry) => entry.toLowerCase() !== trimmed.toLowerCase()
  );
  return persist([trimmed, ...rest].slice(0, MAX_ENTRIES));
}

export function removeSearchHistory(query: string): string[] {
  return persist(
    loadSearchHistory().filter((entry) => entry.toLowerCase() !== query.toLowerCase())
  );
}

export function clearSearchHistory(): string[] {
  return persist([]);
}
