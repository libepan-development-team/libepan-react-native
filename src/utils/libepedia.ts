import type { ProfileMode, UserProfile } from '@/types/sns';
import { resolveProfileMode } from '@/utils/profileMode';

/**
 * LibePedia shared rules. The same limits are enforced again in the
 * database (check constraints + RPC validation in
 * `src/services/supabase/schema.sql`), so a hand-crafted API call cannot
 * store anything the UI would reject.
 */
export const LIBEPEDIA_TITLE_MAX = 100;
export const LIBEPEDIA_SUMMARY_MAX = 500;
export const LIBEPEDIA_BODY_MAX = 100_000;
export const LIBEPEDIA_EDIT_SUMMARY_MAX = 200;

/** Stable error codes thrown by both repository adapters; the UI maps
 *  them to localized messages. */
export const LIBEPEDIA_ERROR = {
  conflict: 'libepedia_conflict',
  titleTaken: 'libepedia_title_taken',
  titleInvalid: 'libepedia_title_invalid',
  notAllowed: 'libepedia_not_allowed',
  protectedPage: 'libepedia_protected',
  notFound: 'libepedia_not_found',
  tooLong: 'libepedia_too_long',
} as const;

export function libepediaErrorCode(error: unknown): string | null {
  const message = error instanceof Error ? error.message : String(error ?? '');
  for (const code of Object.values(LIBEPEDIA_ERROR)) {
    if (message.includes(code)) return code;
  }
  return null;
}

/**
 * Canonical form used for title uniqueness and wiki-link lookup:
 * trimmed, inner whitespace collapsed, lower-cased. Must stay in sync
 * with public.libepedia_normalize_title() in the SQL.
 */
export function normalizeLibepediaTitle(title: string): string {
  return title.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Display form of a title as typed, with whitespace tidied. */
export function cleanLibepediaTitle(title: string): string {
  return title.trim().replace(/\s+/g, ' ');
}

/**
 * Titles double as wiki-link targets ([[Title]]), so the link syntax
 * characters and control characters are not allowed in them.
 */
export function isValidLibepediaTitle(title: string): boolean {
  const cleaned = cleanLibepediaTitle(title);
  if (cleaned.length === 0 || cleaned.length > LIBEPEDIA_TITLE_MAX) return false;
  if (/[\[\]|#\u0000-\u001f\u007f]/.test(cleaned)) return false;
  if (cleaned === '.' || cleaned === '..') return false;
  return true;
}

export interface LibepediaDraftInput {
  title?: string;
  summary: string;
  body: string;
  editSummary?: string;
}

/** Throws a LIBEPEDIA_ERROR code when the draft breaks a limit. */
export function validateLibepediaDraft(input: LibepediaDraftInput): void {
  if (input.title !== undefined && !isValidLibepediaTitle(input.title)) {
    throw new Error(LIBEPEDIA_ERROR.titleInvalid);
  }
  if (
    input.summary.length > LIBEPEDIA_SUMMARY_MAX ||
    input.body.length > LIBEPEDIA_BODY_MAX ||
    (input.editSummary?.length ?? 0) > LIBEPEDIA_EDIT_SUMMARY_MAX
  ) {
    throw new Error(LIBEPEDIA_ERROR.tooLong);
  }
}

/**
 * Who may write to LibePedia: public/creator profiles only. Private
 * profiles can read everything but not edit, so contributions to public
 * knowledge always carry a public attribution. Suspended/banned
 * profiles cannot edit either. Enforced again by RLS/RPC server-side.
 */
export function canEditLibepedia(
  profile: Pick<UserProfile, 'profileMode' | 'isPrivate' | 'moderationStatus'> | null | undefined
): boolean {
  if (!profile) return false;
  if (profile.moderationStatus && profile.moderationStatus !== 'active') return false;
  const mode: ProfileMode = resolveProfileMode(profile);
  return mode === 'public' || mode === 'creator';
}

const WIKI_LINK_PATTERN = /\[\[([^\[\]|]+)(?:\|([^\[\]]+))?\]\]/g;

/** Titles referenced by [[wiki links]] in a body, normalized, deduped. */
export function extractWikiLinkTitles(body: string): string[] {
  const titles = new Set<string>();
  for (const match of body.matchAll(WIKI_LINK_PATTERN)) {
    const normalized = normalizeLibepediaTitle(match[1]);
    if (normalized) titles.add(normalized);
  }
  return Array.from(titles);
}
