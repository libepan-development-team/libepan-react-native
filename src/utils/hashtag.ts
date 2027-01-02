import type { Article, Post } from '@/types/sns';
import { matchUrlAt } from '@/utils/linkify';

/**
 * Single source of truth for hashtag / mention rules.
 *
 * Hashtag rules (X-compatible, Japanese-friendly):
 * - Trigger is `#` or full-width `＃`.
 * - Tag body: Unicode letters / marks / numbers, `_` (or full-width `＿`),
 *   and the middle dot `・` between characters. Japanese kana/kanji included.
 * - Punctuation such as `。、！？!?,.)」` terminates the tag.
 * - A tag must contain at least one letter, so `#123` is not a hashtag
 *   (but `#123abc` and `#SNS設計` are).
 * - A `#` glued to an ASCII word (`abc#tag`, `&#123;`) is not a hashtag;
 *   Japanese text directly before `#` (`今日は#デザイン`) still counts.
 * - Display keeps the original spelling; the normalized key is NFKC +
 *   lowercase (Japanese is unaffected by lowercasing).
 */

const HASHTAG_BODY = '[\\p{L}\\p{M}\\p{N}_\\uFF3F\\u30FB\\uFF65]';
const HASHTAG_AT = new RegExp(`[#\\uFF03](${HASHTAG_BODY}+)`, 'uy');
const MENTION_AT = /[@\uFF20]([A-Za-z0-9_]+)/y;
const TRIGGER = /[#\uFF03@\uFF20]|https?:\/\/|www\./gi;
const HAS_LETTER = /\p{L}/u;
const TRAILING_SEPARATORS = /[\u30FB\uFF65]+$/u;
const MAX_HASHTAG_LENGTH = 100;

/** Characters that, directly before `#`/`@`, disqualify it (word glue, entities, emails). */
function isBlockingPredecessor(char: string | undefined): boolean {
  if (!char) return false;
  return /[A-Za-z0-9_&\uFF21-\uFF3A\uFF41-\uFF5A\uFF10-\uFF19\uFF3F]/.test(char);
}

/** Normalized lookup key for a hashtag name, with or without the leading `#`/`＃`. */
export function normalizeHashtagKey(tag: string): string {
  return tag
    .trim()
    .replace(/^[#\uFF03]/, '')
    .normalize('NFKC')
    .toLowerCase();
}

/**
 * Loose key used when matching article/topic tags against hashtags, so an
 * article tag stored as `react-native` matches `#ReactNative`.
 */
export function looseTagKey(tag: string): string {
  return normalizeHashtagKey(tag).replace(/[-_]/g, '');
}

export function isValidHashtagName(name: string): boolean {
  if (!name || name.length > MAX_HASHTAG_LENGTH) return false;
  if (!HAS_LETTER.test(name)) return false;
  return new RegExp(`^${HASHTAG_BODY}+$`, 'u').test(name);
}

export interface RichTextToken {
  type: 'text' | 'hashtag' | 'mention' | 'url';
  /** Original slice of the content, exactly as written. */
  text: string;
  /**
   * Tag name (original spelling, no `#`), handle (no `@`), or the validated
   * href for URLs. Empty for text.
   */
  value: string;
  /** Normalized key: hashtag key, or lowercased handle. Empty for text/URL. */
  key: string;
}

function matchHashtagAt(content: string, index: number): { name: string; end: number } | null {
  HASHTAG_AT.lastIndex = index;
  const match = HASHTAG_AT.exec(content);
  if (!match) return null;
  const name = match[1].replace(TRAILING_SEPARATORS, '');
  if (!isValidHashtagName(name)) return null;
  return { name, end: index + 1 + name.length };
}

function matchMentionAt(content: string, index: number): { handle: string; end: number } | null {
  MENTION_AT.lastIndex = index;
  const match = MENTION_AT.exec(content);
  if (!match) return null;
  const handle = match[1];
  // A handle must contain a letter or underscore (`@123` is not a mention).
  if (!/[A-Za-z_]/.test(handle)) return null;
  return { handle, end: index + 1 + handle.length };
}

/**
 * Split content into plain text / hashtag / mention / URL tokens using the
 * shared rules. URLs win over `#`/`@` inside them, so a fragment or path
 * segment is never mistaken for a hashtag or mention.
 */
export function tokenizeRichText(content: string): RichTextToken[] {
  const tokens: RichTextToken[] = [];
  let cursor = 0;
  TRIGGER.lastIndex = 0;
  let trigger: RegExpExecArray | null;
  while ((trigger = TRIGGER.exec(content)) !== null) {
    const index = trigger.index;
    if (index < cursor) continue;
    const prev = index > 0 ? content[index - 1] : undefined;
    if (isBlockingPredecessor(prev)) continue;

    const isUrlTrigger = trigger[0].length > 1;
    if (isUrlTrigger) {
      // `mail@www.example.com` is an address, not a link.
      if (prev === '@' || prev === '\uFF20' || prev === '/') continue;
      const url = matchUrlAt(content, index);
      if (!url) continue;
      if (index > cursor) {
        tokens.push({ type: 'text', text: content.slice(cursor, index), value: '', key: '' });
      }
      tokens.push({ type: 'url', text: url.text, value: url.href, key: '' });
      cursor = url.end;
      TRIGGER.lastIndex = url.end;
      continue;
    }

    const isHashtagTrigger = trigger[0] === '#' || trigger[0] === '\uFF03';
    const matched = isHashtagTrigger
      ? matchHashtagAt(content, index)
      : matchMentionAt(content, index);
    if (!matched) continue;

    if (index > cursor) {
      tokens.push({ type: 'text', text: content.slice(cursor, index), value: '', key: '' });
    }
    const value = 'name' in matched ? matched.name : matched.handle;
    tokens.push({
      type: isHashtagTrigger ? 'hashtag' : 'mention',
      text: content.slice(index, matched.end),
      value,
      key: isHashtagTrigger ? normalizeHashtagKey(value) : value.toLowerCase(),
    });
    cursor = matched.end;
    TRIGGER.lastIndex = matched.end;
  }
  if (cursor < content.length) {
    tokens.push({ type: 'text', text: content.slice(cursor), value: '', key: '' });
  }
  return tokens;
}

/**
 * Hashtags in content as display strings (`#Design`), de-duplicated by
 * normalized key while keeping the first-seen spelling.
 */
export function extractHashtags(content: string): string[] {
  const seen = new Map<string, string>();
  for (const token of tokenizeRichText(content)) {
    if (token.type === 'hashtag' && !seen.has(token.key)) {
      seen.set(token.key, `#${token.value}`);
    }
  }
  return Array.from(seen.values());
}

/** Normalized hashtag keys in content, de-duplicated. */
function extractHashtagKeys(content: string): string[] {
  const keys = new Set<string>();
  for (const token of tokenizeRichText(content)) {
    if (token.type === 'hashtag') keys.add(token.key);
  }
  return Array.from(keys);
}

/** Mentioned handles (lowercased, no `@`), de-duplicated. */
export function extractMentions(content: string): string[] {
  const handles = new Set<string>();
  for (const token of tokenizeRichText(content)) {
    if (token.type === 'mention') handles.add(token.key);
  }
  return Array.from(handles);
}

/**
 * Parse a search query that is exactly one hashtag (`#design`, `＃デザイン`).
 * Returns the display name and normalized key, or null.
 */
export function parseHashtagQuery(query: string): { name: string; key: string } | null {
  const trimmed = query.trim();
  if (!trimmed.startsWith('#') && !trimmed.startsWith('\uFF03')) return null;
  const name = trimmed.slice(1).replace(TRAILING_SEPARATORS, '');
  if (!isValidHashtagName(name)) return null;
  return { name, key: normalizeHashtagKey(name) };
}

/** Normalized hashtag keys a post carries (stored list + content, so stale data still matches). */
function postHashtagKeys(post: Post): string[] {
  const keys = new Set<string>();
  for (const tag of post.hashtags) keys.add(normalizeHashtagKey(tag));
  for (const key of extractHashtagKeys(post.content)) keys.add(key);
  return Array.from(keys);
}

export function postMatchesHashtag(post: Post, key: string): boolean {
  const loose = looseTagKey(key);
  return postHashtagKeys(post).some((candidate) => looseTagKey(candidate) === loose);
}

export function articleMatchesHashtag(article: Article, key: string): boolean {
  const loose = looseTagKey(key);
  return article.tags.some((tag) => looseTagKey(tag) === loose);
}

export interface HashtagStat {
  /** Normalized key. */
  key: string;
  /** Most frequent original spelling (no `#`). */
  name: string;
  /** Posts + published articles carrying the tag. */
  count: number;
  /** Items from the last 24 hours. */
  recentCount: number;
  /** Time-decayed, engagement-aware score used for ranking. */
  score: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function engagementOf(stats: Post['stats']): number {
  return stats.likes + stats.reposts * 2 + stats.replies * 2 + stats.bookmarks;
}

/**
 * Aggregate hashtag usage from real posts and published articles.
 * Ranking favors recency (12h half-life) and engagement, not just raw count.
 */
export function aggregateHashtags(
  posts: Post[],
  articles: Article[],
  nowMs = Date.now()
): HashtagStat[] {
  interface Bucket {
    key: string;
    spellings: Map<string, number>;
    count: number;
    recentCount: number;
    score: number;
  }
  const buckets = new Map<string, Bucket>();

  const add = (rawName: string, createdAt: string, stats: Post['stats']) => {
    const key = normalizeHashtagKey(rawName);
    if (!key) return;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { key, spellings: new Map(), count: 0, recentCount: 0, score: 0 };
      buckets.set(key, bucket);
    }
    const spelling = rawName.replace(/^[#\uFF03]/, '');
    bucket.spellings.set(spelling, (bucket.spellings.get(spelling) ?? 0) + 1);
    bucket.count += 1;
    const ageMs = Math.max(0, nowMs - Date.parse(createdAt));
    if (ageMs <= DAY_MS) bucket.recentCount += 1;
    const decay = Math.pow(0.5, ageMs / (12 * 60 * 60 * 1000));
    bucket.score += decay * (1 + Math.log1p(engagementOf(stats)) / 4);
  };

  for (const post of posts) {
    const seenInPost = new Set<string>();
    for (const token of tokenizeRichText(post.content)) {
      if (token.type !== 'hashtag' || seenInPost.has(token.key)) continue;
      seenInPost.add(token.key);
      add(token.value, post.createdAt, post.stats);
    }
    // Stored hashtags that no longer appear in the text still count once.
    for (const tag of post.hashtags) {
      const key = normalizeHashtagKey(tag);
      if (seenInPost.has(key)) continue;
      seenInPost.add(key);
      add(tag, post.createdAt, post.stats);
    }
  }

  // Tags already counted via an article's timeline share post are not
  // counted again for the article itself.
  const sharedTagKeysByArticle = new Map<string, Set<string>>();
  for (const post of posts) {
    if (!post.articleId) continue;
    const keys = sharedTagKeysByArticle.get(post.articleId) ?? new Set<string>();
    for (const key of postHashtagKeys(post)) keys.add(looseTagKey(key));
    sharedTagKeysByArticle.set(post.articleId, keys);
  }

  for (const article of articles) {
    if (article.status !== 'published') continue;
    const seenInArticle = new Set<string>();
    for (const tag of article.tags) {
      const key = normalizeHashtagKey(tag);
      if (!key || seenInArticle.has(key)) continue;
      if (sharedTagKeysByArticle.get(article.id)?.has(looseTagKey(key))) continue;
      seenInArticle.add(key);
      // Article tags may be stored kebab-case (`react-native`); merge them
      // into the equivalent hashtag bucket (`#ReactNative`).
      add(tag.replace(/-/g, ''), article.publishedAt ?? article.createdAt, article.stats);
    }
  }

  return Array.from(buckets.values())
    .map((bucket) => {
      const name =
        Array.from(bucket.spellings.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? bucket.key;
      return {
        key: bucket.key,
        name,
        count: bucket.count,
        recentCount: bucket.recentCount,
        score: bucket.score,
      };
    })
    .sort((a, b) => b.score - a.score || b.count - a.count);
}

/**
 * Hashtag completion candidates for a partial name (without `#`).
 * Prefix matches rank above substring matches; both rank by usage score.
 */
export function suggestHashtags(
  stats: HashtagStat[],
  partial: string,
  limit = 6
): HashtagStat[] {
  const key = normalizeHashtagKey(partial);
  if (!key) return stats.slice(0, limit);
  const prefix = stats.filter((stat) => stat.key.startsWith(key));
  const substring = stats.filter(
    (stat) => !stat.key.startsWith(key) && stat.key.includes(key)
  );
  return [...prefix, ...substring].slice(0, limit);
}

export interface ActiveToken {
  type: 'hashtag' | 'mention';
  /** Index of the `#`/`@` trigger. */
  start: number;
  /** Cursor position (end of the partial token). */
  end: number;
  /** Partial name typed so far, without the trigger. */
  partial: string;
}

const ACTIVE_TOKEN = /([#\uFF03@\uFF20])([\p{L}\p{M}\p{N}_\uFF3F\u30FB\uFF65]*)$/u;

/**
 * Detect an in-progress `#tag` / `@mention` immediately before the cursor,
 * for composer completion. Returns null when not completing.
 */
export function findActiveToken(content: string, cursor: number): ActiveToken | null {
  const before = content.slice(0, cursor);
  const match = ACTIVE_TOKEN.exec(before);
  if (!match) return null;
  const start = before.length - match[0].length;
  const prev = start > 0 ? before[start - 1] : undefined;
  if (isBlockingPredecessor(prev)) return null;

  const isHashtag = match[1] === '#' || match[1] === '\uFF03';
  const partial = match[2];
  if (!isHashtag && !/^[A-Za-z0-9_]*$/.test(partial)) return null;
  return { type: isHashtag ? 'hashtag' : 'mention', start, end: cursor, partial };
}
