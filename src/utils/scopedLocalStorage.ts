import { Platform } from 'react-native';

/**
 * Per-profile scoping for device-local data (compose drafts, search
 * history, bookmark folders).
 *
 * These stores used to be device-wide, so switching profiles — or
 * signing in as a different account on the same browser — exposed the
 * previous profile's unpublished drafts and searches. Every store now
 * keys its data by the active profile id, and an unknown profile
 * (still loading, signed out) reads as empty instead of falling back
 * to a shared bucket.
 *
 * Pre-scoping data under the old shared keys is claimed once by the
 * first signed-in profile that loads the store: it is copied into that
 * profile's key and the shared key is removed only after the copy
 * succeeds, so the upgrade neither loses the data nor leaves it
 * visible to every profile. If the copy fails (storage full/blocked),
 * the claiming profile keeps the data in memory for the session and
 * other profiles do not see it; the shared key stays for a retry by
 * the same profile on the next launch.
 */
export type LocalScope = string | null | undefined;

// Profile ids are UUIDs in Supabase mode and short slugs in mock mode.
// Anything else is treated as "no profile" rather than being embedded
// in a storage key.
const SCOPE_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export function normalizeLocalScope(scope: LocalScope): string | null {
  return typeof scope === 'string' && SCOPE_PATTERN.test(scope) ? scope : null;
}

export function scopedStorageKey(baseKey: string, scope: string): string {
  return `${baseKey}:${scope}`;
}

export function hasWebLocalStorage(): boolean {
  return Platform.OS === 'web' && typeof localStorage !== 'undefined';
}

export function readLocalRaw(key: string): string | null {
  if (!hasWebLocalStorage()) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Returns false when the write did not land (quota/blocked/native). */
export function writeLocalRaw(key: string, value: string): boolean {
  if (!hasWebLocalStorage()) return false;
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removeLocalRaw(key: string): void {
  if (!hasWebLocalStorage()) return;
  try {
    localStorage.removeItem(key);
  } catch {
    // A failed removal leaves the key for the next load to reconcile.
  }
}
