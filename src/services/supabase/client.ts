import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import 'react-native-url-polyfill/auto';

import { getBackendConfig } from '@/services/config';

/**
 * Supabase client singleton.
 *
 * The URL and publishable (anon) key come from EXPO_PUBLIC_ env vars.
 * They are public configuration embedded in the client bundle by design;
 * row-level security is what protects the data. Never put a
 * service_role / secret key here or in any EXPO_PUBLIC_ variable.
 *
 * Session persistence: localStorage on web (supabase-js default),
 * AsyncStorage on native. `detectSessionInUrl` is web-only so email
 * confirmation / password-reset links landing on the web app complete
 * the sign-in; native deep links are handled separately later.
 */

let cachedClient: SupabaseClient | null = null;
let autoRefreshWired = false;

export function getSupabaseClient(): SupabaseClient | null {
  const config = getBackendConfig();
  if (config.mode !== 'supabase' || !config.supabaseUrl || !config.supabaseAnonKey) {
    return null;
  }
  if (cachedClient) return cachedClient;

  cachedClient = createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: {
      storage: Platform.OS === 'web' ? undefined : AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
      // Passkey APIs (signInWithPasskey / registerPasskey) are enabled by
      // default in current supabase-js; the flag is kept for older
      // server/client combinations and is ignored when unneeded.
      experimental: { passkey: true },
    },
  });

  if (Platform.OS !== 'web' && !autoRefreshWired) {
    autoRefreshWired = true;
    const client = cachedClient;
    AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void client.auth.startAutoRefresh();
      } else {
        void client.auth.stopAutoRefresh();
      }
    });
  }

  return cachedClient;
}

/** True when the app is configured to run against Supabase. */
export function isSupabaseMode(): boolean {
  return getBackendConfig().mode === 'supabase';
}

/**
 * Small key/value store for auth-adjacent preferences (active profile,
 * passkey step-up toggle). Web uses localStorage synchronously under the
 * hood; native uses AsyncStorage. Values are never secrets.
 */
export const authKv = {
  async get(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      try {
        return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
      } catch {
        return null;
      }
    }
    try {
      return await AsyncStorage.getItem(key);
    } catch {
      return null;
    }
  },
  async set(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      try {
        localStorage.setItem(key, value);
      } catch {
        // Storage unavailable (private mode); preference stays in memory.
      }
      return;
    }
    try {
      await AsyncStorage.setItem(key, value);
    } catch {
      // Ignore: preference simply will not persist.
    }
  },
  async remove(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore.
      }
      return;
    }
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // Ignore.
    }
  },
};

/** Whether this platform/browser can run a WebAuthn passkey ceremony. */
export function isPasskeySupported(): boolean {
  if (Platform.OS !== 'web') return false;
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.credentials)
  );
}
