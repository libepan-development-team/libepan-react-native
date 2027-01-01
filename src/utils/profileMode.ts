import type { ProfileMode, UserProfile } from '@/types/sns';

export const PROFILE_MODES: readonly ProfileMode[] = ['private', 'public', 'creator'];

export function isProfileMode(value: unknown): value is ProfileMode {
  return value === 'private' || value === 'public' || value === 'creator';
}

/**
 * Resolve a profile's mode. `profileMode` wins when present; legacy
 * profiles that only carry `isPrivate` derive private/public from it.
 */
export function resolveProfileMode(
  profile: Pick<UserProfile, 'profileMode' | 'isPrivate'> | null | undefined
): ProfileMode {
  if (!profile) return 'public';
  if (isProfileMode(profile.profileMode)) return profile.profileMode;
  return profile.isPrivate ? 'private' : 'public';
}

export function isPrivateMode(mode: ProfileMode): boolean {
  return mode === 'private';
}

/**
 * Mode after an update that may specify profileMode, isPrivate, both, or
 * neither. An explicit mode wins. A bare `isPrivate: false` must not demote
 * a creator profile to public (older callers only know the toggle), while
 * `isPrivate: true` always locks the profile.
 */
export function nextProfileMode(
  current: Pick<UserProfile, 'profileMode' | 'isPrivate'>,
  input: { profileMode?: ProfileMode; isPrivate?: boolean }
): ProfileMode {
  if (input.profileMode) return input.profileMode;
  if (input.isPrivate === undefined) return resolveProfileMode(current);
  if (input.isPrivate) return 'private';
  const currentMode = resolveProfileMode(current);
  return currentMode === 'creator' ? 'creator' : 'public';
}
