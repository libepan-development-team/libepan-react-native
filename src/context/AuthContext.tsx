import type { Session, User } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';

import { getBackendConfig } from '@/services/config';
import { authKv, getSupabaseClient } from '@/services/supabase/client';
import {
  getRequirePasskey,
  listPasskeys,
  pendingTotpFactorId,
  verifyTotp,
} from '@/services/supabase/security';

/**
 * Authentication gate state.
 *
 * In mock mode the app is always `ready` (no sign-in). In Supabase mode
 * the root layout renders the auth/onboarding stack until `ready`:
 * - signedOut: no session
 * - needsPasswordUpdate: arrived via a password-reset link
 * - needsStepUp: password sign-in succeeded but this account requires a
 *   passkey ceremony (app-level policy) and/or a TOTP code (AAL2)
 * - needsProfile: signed in but no profile exists yet (onboarding)
 * - ready: signed in with at least one profile
 */
export type AuthStatus =
  | 'loading'
  | 'signedOut'
  | 'needsPasswordUpdate'
  | 'needsStepUp'
  | 'needsProfile'
  | 'ready';

export interface AuthActionResult {
  ok: boolean;
  /** Machine-readable error code for i18n mapping in the UI. */
  code?: string;
  message?: string;
  /** Sign-up succeeded but an email confirmation is still required. */
  needsConfirmation?: boolean;
}

export interface StepUpMethods {
  passkey: boolean;
  totpFactorId: string | null;
}

interface AuthContextValue {
  mode: 'mock' | 'supabase';
  status: AuthStatus;
  user: User | null;
  stepUpMethods: StepUpMethods;
  signInWithPassword: (email: string, password: string) => Promise<AuthActionResult>;
  signUpWithPassword: (email: string, password: string) => Promise<AuthActionResult>;
  signInWithPasskey: () => Promise<AuthActionResult>;
  sendPasswordReset: (email: string) => Promise<AuthActionResult>;
  updatePassword: (password: string) => Promise<AuthActionResult>;
  verifyStepUpWithPasskey: () => Promise<AuthActionResult>;
  verifyStepUpWithTotp: (code: string) => Promise<AuthActionResult>;
  createFirstProfile: (input: {
    displayName: string;
    handle: string;
  }) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  refreshAuthState: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

type SignInMethod = 'password' | 'passkey' | 'session' | 'recovery';

function webOrigin(): string | undefined {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
  return window.location.origin;
}

/**
 * Persisted while a password sign-in still owes a passkey ceremony, so
 * reloading the app (restored session) cannot skip the step-up gate.
 * Cleared only after the ceremony succeeds or on sign-out.
 */
const stepUpPendingKey = (userId: string) => `libepan:stepup-pending:${userId}`;

/** Strip auth tokens/codes from the URL after supabase-js consumes them. */
function scrubAuthParamsFromUrl() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  const { hash, search, pathname } = window.location;
  if (
    hash.includes('access_token') ||
    hash.includes('refresh_token') ||
    search.includes('code=')
  ) {
    window.history.replaceState(null, '', pathname);
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const mode = getBackendConfig().mode;
  const [status, setStatus] = useState<AuthStatus>(mode === 'mock' ? 'ready' : 'loading');
  const [user, setUser] = useState<User | null>(null);
  const [stepUpMethods, setStepUpMethods] = useState<StepUpMethods>({
    passkey: false,
    totpFactorId: null,
  });
  const signInMethodRef = useRef<SignInMethod>('session');
  const evaluatingRef = useRef(0);

  const evaluate = useCallback(async (session: Session | null) => {
    const client = getSupabaseClient();
    if (!client) {
      setStatus('ready');
      return;
    }
    if (!session) {
      setUser(null);
      setStepUpMethods({ passkey: false, totpFactorId: null });
      setStatus('signedOut');
      return;
    }
    const ticket = ++evaluatingRef.current;
    setUser(session.user);
    scrubAuthParamsFromUrl();

    if (signInMethodRef.current === 'recovery') {
      setStatus('needsPasswordUpdate');
      return;
    }

    // Step-up checks, with no bypass path:
    // - TOTP (AAL2) is checked on every evaluation, including restored
    //   sessions, so an AAL1 session never reaches the app when a
    //   verified factor exists.
    // - The passkey requirement applies after password sign-in. It is
    //   persisted as a pending flag, so reloading mid-step-up (restored
    //   session) still owes the ceremony. A passkey sign-in itself
    //   satisfies it and clears the flag.
    const totpFactorId = await pendingTotpFactorId();
    let passkeyRequired = false;
    if (signInMethodRef.current === 'passkey') {
      await authKv.remove(stepUpPendingKey(session.user.id));
    } else {
      const pending = await authKv.get(stepUpPendingKey(session.user.id));
      if (signInMethodRef.current === 'password' || pending === '1') {
        const [required, passkeys] = await Promise.all([
          getRequirePasskey(session.user.id),
          listPasskeys(),
        ]);
        passkeyRequired = required && passkeys.length > 0;
        if (passkeyRequired) {
          await authKv.set(stepUpPendingKey(session.user.id), '1');
        } else if (pending === '1') {
          await authKv.remove(stepUpPendingKey(session.user.id));
        }
      }
    }
    if (ticket !== evaluatingRef.current) return;
    if (totpFactorId || passkeyRequired) {
      setStepUpMethods({ passkey: passkeyRequired, totpFactorId });
      setStatus('needsStepUp');
      return;
    }
    setStepUpMethods({ passkey: false, totpFactorId: null });

    const { data: profiles, error } = await client
      .from('profiles')
      .select('id')
      .eq('account_id', session.user.id)
      .limit(1);
    if (ticket !== evaluatingRef.current) return;
    if (error) {
      // Keep the gate closed on errors rather than entering a broken app;
      // the auth screen offers retry via refreshAuthState/sign-out.
      setStatus('needsProfile');
      return;
    }
    setStatus(profiles && profiles.length > 0 ? 'ready' : 'needsProfile');
  }, []);

  useEffect(() => {
    if (mode === 'mock') return;
    const client = getSupabaseClient();
    if (!client) return;
    let active = true;
    void client.auth.getSession().then(({ data }) => {
      if (active) void evaluate(data.session);
    });
    const { data: subscription } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        signInMethodRef.current = 'recovery';
      } else if (event === 'SIGNED_OUT') {
        signInMethodRef.current = 'session';
      }
      // INITIAL_SESSION / TOKEN_REFRESHED keep the current method so a
      // restored session does not re-trigger step-up.
      void evaluate(session);
    });
    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [mode, evaluate]);

  const signInWithPassword = useCallback(async (email: string, password: string) => {
    const client = getSupabaseClient();
    if (!client) return { ok: false, code: 'not_configured' };
    signInMethodRef.current = 'password';
    const { error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      signInMethodRef.current = 'session';
      return { ok: false, code: error.code, message: error.message };
    }
    return { ok: true };
  }, []);

  const signUpWithPassword = useCallback(async (email: string, password: string) => {
    const client = getSupabaseClient();
    if (!client) return { ok: false, code: 'not_configured' };
    signInMethodRef.current = 'password';
    const origin = webOrigin();
    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password,
      options: origin ? { emailRedirectTo: origin } : undefined,
    });
    if (error) {
      signInMethodRef.current = 'session';
      return { ok: false, code: error.code, message: error.message };
    }
    return { ok: true, needsConfirmation: !data.session };
  }, []);

  const signInWithPasskey = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) return { ok: false, code: 'not_configured' };
    signInMethodRef.current = 'passkey';
    const { error } = await client.auth.signInWithPasskey();
    if (error) {
      signInMethodRef.current = 'session';
      return { ok: false, code: error.code, message: error.message };
    }
    return { ok: true };
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    const client = getSupabaseClient();
    if (!client) return { ok: false, code: 'not_configured' };
    const origin = webOrigin();
    const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: origin ? `${origin}/auth` : undefined,
    });
    return error ? { ok: false, code: error.code, message: error.message } : { ok: true };
  }, []);

  const updatePassword = useCallback(
    async (password: string) => {
      const client = getSupabaseClient();
      if (!client) return { ok: false, code: 'not_configured' };
      const { error } = await client.auth.updateUser({ password });
      if (error) return { ok: false, code: error.code, message: error.message };
      signInMethodRef.current = 'session';
      const { data } = await client.auth.getSession();
      await evaluate(data.session);
      return { ok: true };
    },
    [evaluate]
  );

  const verifyStepUpWithPasskey = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) return { ok: false, code: 'not_configured' };
    // Re-running the passkey ceremony replaces the password session with
    // a passkey session for the same account.
    signInMethodRef.current = 'passkey';
    const { error } = await client.auth.signInWithPasskey();
    if (error) {
      signInMethodRef.current = 'password';
      return { ok: false, code: error.code, message: error.message };
    }
    // If TOTP is also pending it remains required; evaluate() re-checks.
    const { data } = await client.auth.getSession();
    await evaluate(data.session);
    return { ok: true };
  }, [evaluate]);

  const verifyStepUpWithTotp = useCallback(
    async (code: string) => {
      if (!stepUpMethods.totpFactorId) return { ok: false, code: 'no_factor' };
      const result = await verifyTotp(stepUpMethods.totpFactorId, code);
      if (!result.ok) return result;
      const client = getSupabaseClient();
      if (client) {
        const { data } = await client.auth.getSession();
        await evaluate(data.session);
      }
      return { ok: true };
    },
    [evaluate, stepUpMethods.totpFactorId]
  );

  const createFirstProfile = useCallback(
    async (input: { displayName: string; handle: string }) => {
      const client = getSupabaseClient();
      if (!client || !user) return { ok: false, code: 'not_signed_in' };
      const { error } = await client.from('profiles').insert({
        account_id: user.id,
        handle: input.handle.trim(),
        display_name: input.displayName.trim(),
      });
      if (error) {
        return {
          ok: false,
          code: error.code === '23505' ? 'handle_taken' : error.code,
          message: error.message,
        };
      }
      const { data } = await client.auth.getSession();
      await evaluate(data.session);
      return { ok: true };
    },
    [evaluate, user]
  );

  const signOut = useCallback(async () => {
    const client = getSupabaseClient();
    signInMethodRef.current = 'session';
    if (user) await authKv.remove(stepUpPendingKey(user.id));
    if (client) {
      // Global scope revokes refresh tokens server-side; then verify the
      // local session is actually gone before showing signed-out state.
      await client.auth.signOut({ scope: 'global' });
      const { data } = await client.auth.getSession();
      if (data.session) {
        await client.auth.signOut({ scope: 'local' });
      }
    }
    setUser(null);
    setStepUpMethods({ passkey: false, totpFactorId: null });
    setStatus(mode === 'mock' ? 'ready' : 'signedOut');
  }, [mode, user]);

  const refreshAuthState = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) return;
    const { data } = await client.auth.getSession();
    await evaluate(data.session);
  }, [evaluate]);

  const value = useMemo<AuthContextValue>(
    () => ({
      mode,
      status,
      user,
      stepUpMethods,
      signInWithPassword,
      signUpWithPassword,
      signInWithPasskey,
      sendPasswordReset,
      updatePassword,
      verifyStepUpWithPasskey,
      verifyStepUpWithTotp,
      createFirstProfile,
      signOut,
      refreshAuthState,
    }),
    [
      mode,
      status,
      user,
      stepUpMethods,
      signInWithPassword,
      signUpWithPassword,
      signInWithPasskey,
      sendPasswordReset,
      updatePassword,
      verifyStepUpWithPasskey,
      verifyStepUpWithTotp,
      createFirstProfile,
      signOut,
      refreshAuthState,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
