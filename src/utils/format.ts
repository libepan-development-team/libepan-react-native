import { translate } from '@/i18n';
import type { Locale } from '@/i18n/locales';

/**
 * Compact relative age like "48分" / "48m" / "2h". Callers that render UI
 * should pass the active locale from useTranslation().
 */
export function formatRelativeTime(
  isoDate: string,
  nowMs = Date.now(),
  locale: Locale = 'ja'
): string {
  const createdMs = Date.parse(isoDate);
  if (Number.isNaN(createdMs)) return '';

  const diffSeconds = Math.max(0, Math.floor((nowMs - createdMs) / 1000));
  if (diffSeconds < 60) return translate(locale, 'time.seconds', { count: diffSeconds });

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return translate(locale, 'time.minutes', { count: diffMinutes });

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return translate(locale, 'time.hours', { count: diffHours });

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return translate(locale, 'time.days', { count: diffDays });

  const date = new Date(createdMs);
  try {
    return new Intl.DateTimeFormat(locale, { month: 'numeric', day: 'numeric' }).format(date);
  } catch {
    return `${date.getMonth() + 1}/${date.getDate()}`;
  }
}

/** Compact count like 1.2万 / 12K / 1.2M depending on locale. */
export function formatCount(count: number, locale: Locale = 'ja'): string {
  try {
    return new Intl.NumberFormat(locale, {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(count);
  } catch {
    return String(count);
  }
}

export function formatFullDate(isoDate: string, locale: Locale = 'ja'): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(date);
  } catch {
    const y = date.getFullYear();
    const m = date.getMonth() + 1;
    const d = date.getDate();
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${y}/${m}/${d} ${hh}:${mm}`;
  }
}

export function getInitials(displayName: string): string {
  const trimmed = displayName.trim();
  if (!trimmed) return '?';
  const chars = Array.from(trimmed);
  return chars.slice(0, 2).join('').toUpperCase();
}

export function estimateReadingMinutes(text: string): number {
  const cleaned = text.replace(/\s+/g, '');
  if (!cleaned) return 1;
  // ~450 Japanese characters per minute is comfortable long-form reading speed.
  return Math.max(1, Math.ceil(cleaned.length / 450));
}

export function stripMarkdownSyntax(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s+/gm, '')
    .replace(/^[-*]\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/---+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
