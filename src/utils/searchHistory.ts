import {
  normalizeLocalScope,
  readLocalRaw,
  removeLocalRaw,
  scopedStorageKey,
  writeLocalRaw,
  type LocalScope,
} from './scopedLocalStorage';

/**
 * Recent searches, X-style: most recent first, duplicates move to the
 * top, capped at MAX_ENTRIES. Stored per profile (see
 * scopedLocalStorage): web persists to localStorage, native keeps it
 * in memory for the session. The pre-scoping shared key is claimed by
 * the first signed-in profile that loads it.
 */
const STORAGE_KEY = 'libepan:search-history:v2';
const LEGACY_STORAGE_KEY = 'libepan:search-history:v1';
const MAX_ENTRIES = 10;

const memoryHistoryByScope = new Map<string, string[]>();
let legacyClaimedBy: string | null = null;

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

function parse(raw: string | null): string[] {
  if (!raw) return [];
  try {
    return sanitize(JSON.parse(raw) as unknown);
  } catch {
    return [];
  }
}

/** Persists under the profile's key. Returns false if the write failed. */
function persist(scope: string, entries: string[]): boolean {
  memoryHistoryByScope.set(scope, entries);
  const key = scopedStorageKey(STORAGE_KEY, scope);
  if (entries.length === 0) {
    removeLocalRaw(key);
    return true;
  }
  return writeLocalRaw(key, JSON.stringify(entries));
}

export function loadSearchHistory(scope: LocalScope): string[] {
  const profileId = normalizeLocalScope(scope);
  if (!profileId) return [];
  const cached = memoryHistoryByScope.get(profileId);
  if (cached) return cached;

  const raw = readLocalRaw(scopedStorageKey(STORAGE_KEY, profileId));
  if (raw !== null) {
    const entries = parse(raw);
    memoryHistoryByScope.set(profileId, entries);
    return entries;
  }

  // No per-profile history yet: claim the pre-scoping shared history,
  // unless another profile already claimed it this session and the
  // copy could not be persisted.
  if (legacyClaimedBy && legacyClaimedBy !== profileId) {
    memoryHistoryByScope.set(profileId, []);
    return [];
  }
  const legacyRaw = readLocalRaw(LEGACY_STORAGE_KEY);
  if (legacyRaw === null) {
    memoryHistoryByScope.set(profileId, []);
    return [];
  }
  const entries = parse(legacyRaw);
  if (persist(profileId, entries)) {
    removeLocalRaw(LEGACY_STORAGE_KEY);
  } else {
    legacyClaimedBy = profileId;
  }
  return entries;
}

/** Records a submitted search and returns the updated history. */
export function addSearchHistory(scope: LocalScope, query: string): string[] {
  const profileId = normalizeLocalScope(scope);
  if (!profileId) return [];
  const trimmed = query.trim();
  if (!trimmed) return loadSearchHistory(profileId);
  const rest = loadSearchHistory(profileId).filter(
    (entry) => entry.toLowerCase() !== trimmed.toLowerCase()
  );
  const entries = [trimmed, ...rest].slice(0, MAX_ENTRIES);
  persist(profileId, entries);
  return entries;
}

export function removeSearchHistory(scope: LocalScope, query: string): string[] {
  const profileId = normalizeLocalScope(scope);
  if (!profileId) return [];
  const entries = loadSearchHistory(profileId).filter(
    (entry) => entry.toLowerCase() !== query.toLowerCase()
  );
  persist(profileId, entries);
  return entries;
}

export function clearSearchHistory(scope: LocalScope): string[] {
  const profileId = normalizeLocalScope(scope);
  if (!profileId) return [];
  persist(profileId, []);
  return [];
}
