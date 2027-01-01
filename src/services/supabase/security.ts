import { authKv, getSupabaseClient, isPasskeySupported } from './client';

/**
 * Passkey + TOTP helpers for the security settings screen and the
 * post-password step-up check.
 *
 * Passkey sign-in (signInWithPasskey) and WebAuthn MFA factors are
 * separate Supabase features with separate credential stores, and a
 * passkey sign-in session stays at AAL1. Registering one credential for
 * both purposes is therefore not possible today; Libepan's model is:
 * - one passkey registration enables passwordless sign-in, and
 * - an optional per-account toggle additionally requires a passkey
 *   ceremony after a password sign-in (enforced by the app gate), and
 * - TOTP is a real second factor (AAL2) for users who want it.
 */

export interface PasskeyInfo {
  id: string;
  friendlyName?: string;
  createdAt: string;
  lastUsedAt?: string;
}

export interface SecurityResult {
  ok: boolean;
  /** Machine-readable error code for i18n mapping in the UI. */
  code?: string;
  message?: string;
}

function fail(error: { code?: string; message: string } | null): SecurityResult {
  return { ok: false, code: error?.code ?? 'unknown', message: error?.message };
}

export { isPasskeySupported };

export async function listPasskeys(): Promise<PasskeyInfo[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const { data, error } = await client.auth.passkey.list();
  if (error || !data) return [];
  return data.map((item) => ({
    id: item.id,
    friendlyName: item.friendly_name,
    createdAt: item.created_at,
    lastUsedAt: item.last_used_at,
  }));
}

export async function registerPasskey(): Promise<SecurityResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, code: 'not_configured' };
  if (!isPasskeySupported()) return { ok: false, code: 'passkey_unsupported' };
  const { error } = await client.auth.registerPasskey();
  return error ? fail(error) : { ok: true };
}

export async function deletePasskey(passkeyId: string): Promise<SecurityResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, code: 'not_configured' };
  const { error } = await client.auth.passkey.delete({ passkeyId });
  return error ? fail(error) : { ok: true };
}

const requirePasskeyKey = (userId: string) => `libepan:require-passkey:${userId}`;

/**
 * Whether a passkey ceremony is required after password sign-in.
 * Stored per account on this device (app-level policy; see header note).
 */
export async function getRequirePasskey(userId: string): Promise<boolean> {
  return (await authKv.get(requirePasskeyKey(userId))) === '1';
}

export async function setRequirePasskey(userId: string, value: boolean): Promise<void> {
  if (value) {
    await authKv.set(requirePasskeyKey(userId), '1');
  } else {
    await authKv.remove(requirePasskeyKey(userId));
  }
}

// ---------------------------------------------------------------------------
// TOTP (authenticator app) second factor
// ---------------------------------------------------------------------------

export interface TotpFactorInfo {
  id: string;
  friendlyName?: string;
  verified: boolean;
}

export async function listTotpFactors(): Promise<TotpFactorInfo[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const { data, error } = await client.auth.mfa.listFactors();
  if (error || !data) return [];
  return data.all
    .filter((factor) => factor.factor_type === 'totp')
    .map((factor) => ({
      id: factor.id,
      friendlyName: factor.friendly_name,
      verified: factor.status === 'verified',
    }));
}

export interface TotpEnrollment {
  factorId: string;
  /** Manual-entry secret for authenticator apps (shown once). */
  secret: string;
  qrCode: string;
}

export async function enrollTotp(): Promise<
  { ok: true; enrollment: TotpEnrollment } | { ok: false; code?: string; message?: string }
> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, code: 'not_configured' };
  // Clean up stale unverified factors so re-enrollment does not pile up.
  const existing = await listTotpFactors();
  for (const factor of existing.filter((item) => !item.verified)) {
    await client.auth.mfa.unenroll({ factorId: factor.id });
  }
  const { data, error } = await client.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: 'Libepan',
  });
  if (error || !data) return { ok: false, code: error?.code, message: error?.message };
  return {
    ok: true,
    enrollment: { factorId: data.id, secret: data.totp.secret, qrCode: data.totp.qr_code },
  };
}

export async function verifyTotp(factorId: string, code: string): Promise<SecurityResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, code: 'not_configured' };
  const { error } = await client.auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
  return error ? fail(error) : { ok: true };
}

export async function unenrollTotp(factorId: string): Promise<SecurityResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, code: 'not_configured' };
  const { error } = await client.auth.mfa.unenroll({ factorId });
  return error ? fail(error) : { ok: true };
}

/** Verified TOTP factor id when the session still needs AAL2, else null. */
export async function pendingTotpFactorId(): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || !data) return null;
  if (data.currentLevel === 'aal2' || data.nextLevel !== 'aal2') return null;
  const factors = await listTotpFactors();
  return factors.find((factor) => factor.verified)?.id ?? null;
}
