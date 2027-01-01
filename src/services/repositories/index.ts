import { getBackendConfig } from '@/services/config';

import { createMockRepositories } from './mockRepository';
import { createSupabaseRepositories } from './supabaseRepository';
import type { DataRepositories } from './types';

let cachedRepositories: DataRepositories | null = null;

/**
 * Singleton repository factory.
 * Automatically stays in mock mode until EXPO_PUBLIC_DATA_SOURCE=supabase
 * and Supabase URL/Key env vars are configured.
 */
export function getRepositories(): DataRepositories {
  if (cachedRepositories) return cachedRepositories;

  const config = getBackendConfig();
  if (config.mode === 'supabase') {
    cachedRepositories = createSupabaseRepositories(null);
  } else {
    cachedRepositories = createMockRepositories();
  }
  return cachedRepositories;
}

export function resetRepositoriesForTesting(): void {
  cachedRepositories = null;
}

export type { DataRepositories, FeedQueryOptions, SafetyState, ToggleResult } from './types';
