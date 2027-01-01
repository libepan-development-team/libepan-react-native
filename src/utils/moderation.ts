import type { ModerationStatus, ReportReason, UserProfile } from '@/types/sns';

/** Report reasons in the order the report sheet lists them. */
export const REPORT_REASONS: readonly ReportReason[] = [
  'spam',
  'harassment',
  'hate',
  'violence',
  'sexual',
  'misinformation',
  'impersonation',
  'other',
];

export function isModerationStatus(value: unknown): value is ModerationStatus {
  return value === 'active' || value === 'suspended' || value === 'banned';
}

/** Moderation state of a profile; absent/unknown values mean 'active'. */
export function resolveModerationStatus(
  profile: Pick<UserProfile, 'moderationStatus'> | null | undefined
): ModerationStatus {
  return isModerationStatus(profile?.moderationStatus) ? profile.moderationStatus : 'active';
}

/** Suspended/banned profiles have their content hidden everywhere. */
export function isModerated(
  profile: Pick<UserProfile, 'moderationStatus'> | null | undefined
): boolean {
  return resolveModerationStatus(profile) !== 'active';
}
