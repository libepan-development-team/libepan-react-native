import type { PostPoll } from '@/types/sns';

export const POLL_MIN_OPTIONS = 2;
export const POLL_MAX_OPTIONS = 4;
export const POLL_OPTION_MAX_LENGTH = 25;
/** Selectable poll durations in the composer, in hours (X-style presets). */
export const POLL_DURATION_HOURS = [1, 6, 24, 72, 168] as const;

export function pollTotalVotes(poll: PostPoll): number {
  return poll.options.reduce((sum, option) => sum + option.votes, 0);
}

export function pollOptionPercent(poll: PostPoll, optionId: string): number {
  const total = pollTotalVotes(poll);
  if (total === 0) return 0;
  const option = poll.options.find((candidate) => candidate.id === optionId);
  return option ? Math.round((option.votes / total) * 100) : 0;
}

export function isPollEnded(poll: PostPoll, nowMs: number = Date.now()): boolean {
  return Date.parse(poll.endsAt) <= nowMs;
}

export type PollRemaining =
  | { kind: 'ended' }
  | { kind: 'minutes' | 'hours' | 'days'; value: number };

export function pollRemaining(poll: PostPoll, nowMs: number = Date.now()): PollRemaining {
  const diffMs = Date.parse(poll.endsAt) - nowMs;
  if (diffMs <= 0) return { kind: 'ended' };
  const minutes = Math.ceil(diffMs / 60_000);
  if (minutes < 60) return { kind: 'minutes', value: minutes };
  const hours = Math.ceil(minutes / 60);
  if (hours < 24) return { kind: 'hours', value: hours };
  return { kind: 'days', value: Math.ceil(hours / 24) };
}

/** Trimmed, non-empty option labels from composer input. */
export function normalizePollOptions(rawOptions: string[]): string[] {
  return rawOptions
    .map((label) => label.trim().slice(0, POLL_OPTION_MAX_LENGTH))
    .filter((label) => label.length > 0)
    .slice(0, POLL_MAX_OPTIONS);
}

export function isValidPollOptions(rawOptions: string[]): boolean {
  return normalizePollOptions(rawOptions).length >= POLL_MIN_OPTIONS;
}
