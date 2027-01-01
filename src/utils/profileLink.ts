/**
 * Profile website link handling, shared by profile edit / creation and
 * profile display. Only http/https URLs are accepted; a missing scheme
 * is completed with https:// so users can paste `example.com/me`.
 */
export type ProfileLinkResult =
  | { ok: true; value: string | null }
  | { ok: false; value: null };

const SCHEME_PATTERN = /^([A-Za-z][A-Za-z0-9+.-]*):/;

export function normalizeProfileLink(raw: string): ProfileLinkResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  if (/\s/.test(trimmed)) return { ok: false, value: null };

  let candidate = trimmed;
  const schemeMatch = SCHEME_PATTERN.exec(trimmed);
  if (trimmed.startsWith('//')) {
    candidate = `https:${trimmed}`;
  } else if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    // `example.com:8080` looks like a scheme to the regex; treat a dotted
    // prefix as host:port instead of rejecting it.
    if (scheme !== 'http' && scheme !== 'https') {
      if (!scheme.includes('.')) return { ok: false, value: null };
      candidate = `https://${trimmed}`;
    }
  } else {
    candidate = `https://${trimmed}`;
  }

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return { ok: false, value: null };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, value: null };
  }
  // No embedded credentials, and the host must look like a real domain
  // (or localhost for development links).
  if (url.username || url.password) return { ok: false, value: null };
  const host = url.hostname.toLowerCase();
  if (!host || (host !== 'localhost' && !host.includes('.'))) {
    return { ok: false, value: null };
  }
  if (host.startsWith('.') || host.endsWith('.') || host.includes('..')) {
    return { ok: false, value: null };
  }
  return { ok: true, value: url.toString() };
}

/** Display form without the scheme (and without a bare trailing slash). */
export function displayProfileLink(linkUrl: string): string {
  const withoutScheme = linkUrl.replace(/^https?:\/\//i, '');
  return withoutScheme.endsWith('/') && withoutScheme.indexOf('/') === withoutScheme.length - 1
    ? withoutScheme.slice(0, -1)
    : withoutScheme;
}
