/**
 * X-style search operators, parsed from the raw explore query.
 *
 * Supported (combinable, space separated; `"quoted phrases"` stay intact):
 *   from:handle        author handle (leading @ optional)
 *   to:handle          mentioned handle
 *   #tag               hashtag (multiple allowed, all must match)
 *   since:YYYY-MM-DD   created on/after that day
 *   until:YYYY-MM-DD   created on/before that day (inclusive)
 *   filter:media|polls|replies|verified
 *   -filter:replies    negated filter (also -term excludes a word)
 *   min_likes:N / min_reposts:N / min_replies:N
 *   lang:ja            post language code
 * Anything unrecognised (including malformed values) falls back to a
 * plain text term so a typo never silently widens the search.
 */

export type SearchOperatorFilter = 'media' | 'polls' | 'replies' | 'verified';

export interface ParsedSearchQuery {
  /** Free-text terms, lowercased; every term must appear. */
  terms: string[];
  /** Excluded free-text terms (`-word`), lowercased. */
  excludedTerms: string[];
  fromHandles: string[];
  toHandles: string[];
  /** Hashtag keys without `#`, lowercased. */
  hashtags: string[];
  /** Epoch ms lower bound (inclusive). */
  sinceMs?: number;
  /** Epoch ms upper bound (exclusive, start of the day after `until:`). */
  untilMs?: number;
  filters: SearchOperatorFilter[];
  excludedFilters: SearchOperatorFilter[];
  minLikes?: number;
  minReposts?: number;
  minReplies?: number;
  lang?: string;
  /** True when any operator (not just free text) was recognised. */
  hasOperators: boolean;
}

const FILTERS: readonly string[] = ['media', 'polls', 'replies', 'verified'];
const DAY_MS = 24 * 60 * 60 * 1000;

function parseDayMs(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [, y, m, d] = match;
  const ms = Date.UTC(Number(y), Number(m) - 1, Number(d));
  const date = new Date(ms);
  // Reject overflow dates like 2027-02-31 rolling into March.
  if (
    date.getUTCFullYear() !== Number(y) ||
    date.getUTCMonth() !== Number(m) - 1 ||
    date.getUTCDate() !== Number(d)
  ) {
    return null;
  }
  return ms;
}

/** Split on whitespace, keeping `"quoted phrases"` as single tokens. */
function tokenize(query: string): string[] {
  const tokens: string[] = [];
  const pattern = /"([^"]+)"|(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(query)) !== null) {
    tokens.push(match[1] ?? match[2]);
  }
  return tokens;
}

export function parseSearchQuery(query: string): ParsedSearchQuery {
  const parsed: ParsedSearchQuery = {
    terms: [],
    excludedTerms: [],
    fromHandles: [],
    toHandles: [],
    hashtags: [],
    filters: [],
    excludedFilters: [],
    hasOperators: false,
  };

  for (const rawToken of tokenize(query.trim())) {
    const negated = rawToken.startsWith('-') && rawToken.length > 1;
    const token = negated ? rawToken.slice(1) : rawToken;
    const lower = token.toLowerCase();

    if (!negated && (token.startsWith('#') || token.startsWith('\uFF03')) && token.length > 1) {
      parsed.hashtags.push(lower.slice(1));
      parsed.hasOperators = true;
      continue;
    }

    const colon = lower.indexOf(':');
    if (colon > 0) {
      const key = lower.slice(0, colon);
      const value = token.slice(colon + 1);
      const valueLower = value.toLowerCase();
      let handled = true;
      switch (key) {
        case 'from':
          if (value) parsed.fromHandles.push(valueLower.replace(/^[@\uFF20]/, ''));
          else handled = false;
          break;
        case 'to':
          if (value) parsed.toHandles.push(valueLower.replace(/^[@\uFF20]/, ''));
          else handled = false;
          break;
        case 'since': {
          const ms = parseDayMs(value);
          if (ms !== null && !negated) parsed.sinceMs = ms;
          else handled = false;
          break;
        }
        case 'until': {
          const ms = parseDayMs(value);
          if (ms !== null && !negated) parsed.untilMs = ms + DAY_MS;
          else handled = false;
          break;
        }
        case 'filter':
          if (FILTERS.includes(valueLower)) {
            (negated ? parsed.excludedFilters : parsed.filters).push(
              valueLower as SearchOperatorFilter
            );
          } else handled = false;
          break;
        case 'min_likes':
        case 'min_reposts':
        case 'min_replies': {
          const n = /^\d+$/.test(value) ? Number(value) : NaN;
          if (Number.isFinite(n) && !negated) {
            if (key === 'min_likes') parsed.minLikes = n;
            else if (key === 'min_reposts') parsed.minReposts = n;
            else parsed.minReplies = n;
          } else handled = false;
          break;
        }
        case 'lang':
          if (/^[a-z]{2,3}(-[a-z]{2,4})?$/i.test(value) && !negated) parsed.lang = valueLower;
          else handled = false;
          break;
        default:
          handled = false;
      }
      if (handled) {
        parsed.hasOperators = true;
        continue;
      }
    }

    (negated ? parsed.excludedTerms : parsed.terms).push(lower);
  }

  return parsed;
}

/** Operator templates offered as insert-chips under the search box. */
export const SEARCH_OPERATOR_TEMPLATES: readonly string[] = [
  'from:',
  'to:',
  '#',
  'since:',
  'until:',
  'filter:media',
  'filter:polls',
  '-filter:replies',
  'min_likes:',
  'lang:',
];
