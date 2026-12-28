export type DataSourceMode = 'mock' | 'supabase';

export interface BackendConfig {
  mode: DataSourceMode;
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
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

  return {
    mode: resolveDataSourceMode(),
    supabaseUrl,
    supabaseAnonKey,
  };
}
