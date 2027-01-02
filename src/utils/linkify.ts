import { Linking, Platform } from 'react-native';

/**
 * URL recognition and safe opening, shared by posts / bios / DMs / articles.
 *
 * Security rules:
 * - Only `http://`, `https://` and `www.` (completed to https) are links.
 *   `javascript:`, `data:`, `file:` and every other scheme stay plain text.
 * - The displayed text is exactly what the user wrote, so the destination
 *   host is always visible (no label/href mismatch phishing).
 * - URLs with embedded credentials (`https://trusted.example@evil.example/`)
 *   are never linkified: the visible host would not be the real host.
 * - The host must look like a real domain (contains a dot, or localhost).
 * - On web, links open in a new tab with `noopener,noreferrer` so the
 *   destination cannot reach back through `window.opener`.
 */

// Candidate run of URL characters. Whitespace, quotes, angle brackets and
// CJK punctuation terminate the URL (Japanese prose glues 。、」 directly
// onto links), matching how X tokenizes.
const URL_AT =
  /(?:https?:\/\/|www\.)[^\s<>"'`\u3000\u3001\u3002\uFF01\uFF1F\u30FB\u300C\u300D\u300E\u300F\uFF08\uFF09\u3010\u3011\u3008\u3009\u300A\u300B\u201C\u201D\u2018\u2019]+/iy;

const TRAILING_PUNCTUATION = /[.,;:!?]+$/;

function trimTrailing(candidate: string): string {
  let text = candidate;
  for (;;) {
    const before = text;
    text = text.replace(TRAILING_PUNCTUATION, '');
    // Drop closing brackets that have no matching opener inside the URL,
    // e.g. `(see https://example.com/a)` keeps `(b)` in `.../a(b)`.
    const pairs: [string, string][] = [
      ['(', ')'],
      ['[', ']'],
      ['{', '}'],
    ];
    for (const [open, close] of pairs) {
      while (
        text.endsWith(close) &&
        text.split(close).length > text.split(open).length
      ) {
        text = text.slice(0, -1);
      }
    }
    if (text === before) return text;
  }
}

/**
 * Validate a candidate URL string. Returns the normalized href to open,
 * or null when it must not be treated as a link.
 */
export function validateExternalUrl(candidate: string): string | null {
  const href = /^www\./i.test(candidate) ? `https://${candidate}` : candidate;
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  // Embedded credentials hide the real host behind a trusted-looking name.
  if (url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  if (!host || host.includes('_')) return null;
  if (host !== 'localhost' && !host.includes('.')) return null;
  if (host.startsWith('.') || host.endsWith('.') || host.includes('..')) return null;
  return url.toString();
}

export interface UrlMatch {
  /** Original slice of the content, exactly as written (display text). */
  text: string;
  /** Validated href to open. */
  href: string;
  /** Index just past the matched text. */
  end: number;
}

/** Match a linkifiable URL starting exactly at `index`, or null. */
export function matchUrlAt(content: string, index: number): UrlMatch | null {
  URL_AT.lastIndex = index;
  const match = URL_AT.exec(content);
  if (!match) return null;
  const text = trimTrailing(match[0]);
  // Validation rejects host-less candidates such as a bare `https://`.
  const href = validateExternalUrl(text);
  if (!href) return null;
  return { text, href, end: index + text.length };
}

/**
 * Open a previously validated href. Re-validates defensively so no caller
 * can smuggle a non-http(s) scheme through this path.
 */
export function openExternalUrl(href: string): void {
  const validated = validateExternalUrl(href);
  if (!validated) return;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(validated, '_blank', 'noopener,noreferrer');
    return;
  }
  void Linking.openURL(validated).catch(() => {
    // No app can handle the URL; failing silently beats crashing the feed.
  });
}
