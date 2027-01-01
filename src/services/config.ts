export type DataSourceMode = 'mock' | 'supabase';

export interface BackendConfig {
  mode: DataSourceMode;
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
  /**
   * Base URL of the feed-ranking Worker (workers/feed-ranking), e.g.
   * https://libepan-feed-ranking.<account>.workers.dev. Ranking and
   * trends are computed in the cloud, not on device; when this is unset
   * the client uses a mock-cloud adapter running the same engine behind
   * an async boundary. This URL is public configuration, never a secret.
   */
  rankingApiUrl: string | null;
}

function resolveDataSourceMode(): DataSourceMode {
  const requested = process.env.EXPO_PUBLIC_DATA_SOURCE;
  const hasSupabaseEnv =
    Boolean(process.env.EXPO_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

  if (requested === 'supabase' && hasSupabaseEnv) {
    return 'supabase';
  }
  return 'mock';
}

export function getBackendConfig(): BackendConfig {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? null;
  const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? null;
  const rankingApiUrl = process.env.EXPO_PUBLIC_RANKING_API_URL?.trim().replace(/\/$/, '');

  return {
    mode: resolveDataSourceMode(),
    supabaseUrl,
    supabaseAnonKey,
    rankingApiUrl: rankingApiUrl ? rankingApiUrl : null,
  };
}
