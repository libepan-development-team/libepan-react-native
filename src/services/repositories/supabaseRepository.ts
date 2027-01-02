import type { SupabaseClient } from '@supabase/supabase-js';

import { authKv, getSupabaseClient } from '@/services/supabase/client';
import type {
  Article,
  ArticleStatus,
  Conversation,
  DirectMessage,
  FanClub,
  FanClubCategory,
  FanClubPostComment,
  FanClubPostKind,
  LibepanAccount,
  LibepediaPage,
  LibepediaPageSummary,
  LibepediaProtectionLevel,
  NotificationType,
  Post,
  PostMedia,
  ProfileMode,
  Report,
  TrendTopic,
  UserProfile,
  VideoCategory,
} from '@/types/sns';
import { MAX_PROFILES_PER_ACCOUNT } from '@/types/sns';
import {
  COVER_IMAGE_MAX_BYTES,
  COVER_IMAGE_MIME_EXTENSIONS,
  COVER_UPLOAD_FAILED,
  isLocalImageUri,
  isRemoteImageUri,
} from '@/utils/coverImage';
import { extractHashtags, extractMentions } from '@/utils/hashtag';
import {
  cleanLibepediaTitle,
  LIBEPEDIA_ERROR,
  normalizeLibepediaTitle,
  validateLibepediaDraft,
} from '@/utils/libepedia';
import { isModerationStatus } from '@/utils/moderation';
import { isProfileMode, resolveProfileMode } from '@/utils/profileMode';

import type { DataRepositories, SafetyState, ToggleResult } from './types';

/**
 * Supabase-backed repositories.
 *
 * Row shapes match `src/services/supabase/schema.sql` (the executed
 * setup SQL). Security notes that shape this code:
 * - INSERTs only send GRANTed columns (never id / counters / verified /
 *   moderation_status / is_private / reports.status).
 * - Reports are write-only: insert without .select().
 * - Visibility (private profiles, blocks, bans) is enforced by RLS;
 *   queries simply return what the viewer may see.
 * - DM creation goes through the get_or_create_conversation RPC.
 */

export interface AccountRow {
  id: string;
  libepan_id: string;
  email: string;
  created_at: string;
}

export interface ProfileRow {
  id: string;
  account_id: string;
  handle: string;
  display_name: string;
  bio: string;
  link_url: string | null;
  avatar_color: string;
  avatar_url: string | null;
  banner_color: string;
  banner_url: string | null;
  verified: boolean;
  is_private: boolean;
  profile_mode: string;
  moderation_status: string;
  followers_count: number;
  following_count: number;
  posts_count: number;
  interests: string[] | null;
  created_at: string;
}

interface PostRow {
  id: string;
  author_id: string;
  content: string;
  reply_to_post_id: string | null;
  quote_of_post_id: string | null;
  article_id: string | null;
  hashtags: string[] | null;
  mentions: string[] | null;
  topics: string[] | null;
  language: string;
  reply_scope: string;
  pinned: boolean;
  edited_at: string | null;
  edit_history: { content: string; created_at: string }[] | null;
  replies_count: number;
  reposts_count: number;
  likes_count: number;
  bookmarks_count: number;
  views_count: number;
  created_at: string;
}

interface PostMediaRow {
  id: string;
  post_id: string;
  url: string | null;
  accent_start: string;
  accent_end: string;
  caption: string;
  aspect_ratio: number;
  alt_text: string;
  sort_order: number;
}

interface ArticleRow {
  id: string;
  author_id: string;
  title: string;
  subtitle: string;
  body: string;
  cover_start: string;
  cover_end: string;
  cover_image_url: string | null;
  tags: string[] | null;
  reading_minutes: number;
  status: ArticleStatus;
  replies_count: number;
  reposts_count: number;
  likes_count: number;
  bookmarks_count: number;
  views_count: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

interface VideoRow {
  id: string;
  author_id: string;
  title: string;
  description: string;
  accent_start: string;
  accent_end: string;
  duration_sec: number;
  video_url: string;
  category: string;
  tags: string[] | null;
  views_count: number;
  likes_count: number;
  comments_count: number;
  created_at: string;
}

interface FanClubRow {
  id: string;
  owner_id: string;
  name: string;
  description: string;
  cover_start: string;
  cover_end: string;
  cover_image_url: string | null;
  icon_color: string;
  category: string;
  member_count: number;
  created_at: string;
}

interface FanClubPostRow {
  id: string;
  club_id: string;
  author_id: string;
  kind: string;
  content: string;
  image_url: string | null;
  image_start: string | null;
  image_end: string | null;
  video_id: string | null;
  article_id: string | null;
  likes_count: number;
  comments_count: number;
  created_at: string;
}

interface LibepediaPageRow {
  id: string;
  title: string;
  summary: string;
  current_revision_id: string | null;
  created_by_profile_id: string | null;
  protection_level: string;
  created_at: string;
  updated_at: string;
}

interface LibepediaRevisionRow {
  id: string;
  page_id: string;
  revision_number: number;
  editor_profile_id: string | null;
  edit_summary: string;
  summary_snapshot: string;
  body: string;
  created_at: string;
}

const LIBEPEDIA_PAGE_COLUMNS =
  'id, title, summary, current_revision_id, created_by_profile_id, protection_level, created_at, updated_at';
const LIBEPEDIA_REVISION_COLUMNS =
  'id, page_id, revision_number, editor_profile_id, edit_summary, summary_snapshot, body, created_at';

function mapProtectionLevel(value: string): LibepediaProtectionLevel {
  return value === 'semi' || value === 'full' ? value : 'none';
}

/** RPC failures carry a stable libepedia_* code in the message. */
function rethrowLibepediaError(error: { message?: string } | null): never {
  const message = error?.message ?? '';
  for (const code of Object.values(LIBEPEDIA_ERROR)) {
    if (message.includes(code)) throw new Error(code);
  }
  throw error ?? new Error('LibePedia request failed');
}

const PROFILE_COLUMNS =
  'id, account_id, handle, display_name, bio, link_url, avatar_color, avatar_url, banner_color, banner_url, verified, is_private, profile_mode, moderation_status, followers_count, following_count, posts_count, interests, created_at';
const POST_COLUMNS =
  'id, author_id, content, reply_to_post_id, quote_of_post_id, article_id, hashtags, mentions, topics, language, reply_scope, pinned, edited_at, edit_history, replies_count, reposts_count, likes_count, bookmarks_count, views_count, created_at';
const ARTICLE_COLUMNS =
  'id, author_id, title, subtitle, body, cover_start, cover_end, cover_image_url, tags, reading_minutes, status, replies_count, reposts_count, likes_count, bookmarks_count, views_count, published_at, created_at, updated_at';
const VIDEO_COLUMNS =
  'id, author_id, title, description, accent_start, accent_end, duration_sec, video_url, category, tags, views_count, likes_count, comments_count, created_at';
const FAN_CLUB_COLUMNS =
  'id, owner_id, name, description, cover_start, cover_end, cover_image_url, icon_color, category, member_count, created_at';
const FAN_CLUB_POST_COLUMNS =
  'id, club_id, author_id, kind, content, image_url, image_start, image_end, video_id, article_id, likes_count, comments_count, created_at';

export function mapProfileRow(
  row: ProfileRow,
  flags: { isFollowing?: boolean; followRequestPending?: boolean } = {}
): UserProfile {
  const profileMode: ProfileMode = isProfileMode(row.profile_mode)
    ? row.profile_mode
    : row.is_private
      ? 'private'
      : 'public';
  return {
    id: row.id,
    accountId: row.account_id,
    handle: row.handle,
    displayName: row.display_name,
    bio: row.bio,
    linkUrl: row.link_url ?? undefined,
    avatarColor: row.avatar_color,
    avatarUrl: row.avatar_url ?? undefined,
    bannerColor: row.banner_color,
    bannerUrl: row.banner_url ?? undefined,
    verified: row.verified,
    isPrivate: profileMode === 'private',
    profileMode,
    moderationStatus: isModerationStatus(row.moderation_status)
      ? row.moderation_status
      : 'active',
    followersCount: row.followers_count,
    followingCount: row.following_count,
    postsCount: row.posts_count,
    joinedAt: row.created_at,
    isFollowing: flags.isFollowing ?? false,
    followRequestPending: flags.followRequestPending ?? false,
    interests: row.interests ?? [],
  };
}

function mapPostMediaRow(row: PostMediaRow): PostMedia {
  return {
    id: row.id,
    type: 'image',
    url: row.url ?? undefined,
    accentColors: [row.accent_start, row.accent_end],
    caption: row.caption,
    aspectRatio: row.aspect_ratio,
    altText: row.alt_text,
  };
}

function escapeLike(value: string): string {
  return value.replace(/[%_\\]/g, (match) => `\\${match}`);
}

interface RepoContext {
  client: SupabaseClient;
  /** Active profile id cache; resolved from storage / own profiles. */
  activeProfileId: string | null;
}

function requireClient(ctx: RepoContext): SupabaseClient {
  return ctx.client;
}

async function currentAuthUserId(ctx: RepoContext): Promise<string> {
  const { data, error } = await ctx.client.auth.getUser();
  if (error || !data.user) throw new Error('Not signed in');
  return data.user.id;
}


/**
 * Optional cover images (articles / fan clubs) live in public Storage
 * buckets, one per surface, so limits and policies stay independent.
 * Writes are restricted by RLS to {auth.uid()}/... and the bucket
 * enforces image mime types + a 5MB cap server-side. File names are
 * random UUIDs, never derived from user input.
 */
const uploadedCoverUrls = new Map<string, string>();

async function resolveCoverImageUrl(
  ctx: RepoContext,
  bucket: 'article-covers' | 'fan-club-covers',
  coverImageUrl: string | null | undefined
): Promise<string | null | undefined> {
  if (coverImageUrl === undefined || coverImageUrl === null) return coverImageUrl;
  if (isRemoteImageUri(coverImageUrl)) return coverImageUrl;
  if (!isLocalImageUri(coverImageUrl)) throw new Error(COVER_UPLOAD_FAILED);

  const cacheKey = `${bucket}:${coverImageUrl}`;
  const cached = uploadedCoverUrls.get(cacheKey);
  if (cached) return cached;

  try {
    const uid = await currentAuthUserId(ctx);
    const response = await fetch(coverImageUrl);
    if (!response.ok) throw new Error(COVER_UPLOAD_FAILED);
    const blob = await response.blob();
    const extension = COVER_IMAGE_MIME_EXTENSIONS[blob.type];
    if (!extension || blob.size === 0 || blob.size > COVER_IMAGE_MAX_BYTES) {
      throw new Error(COVER_UPLOAD_FAILED);
    }
    const random =
      typeof globalThis.crypto?.randomUUID === 'function'
        ? globalThis.crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random()
            .toString(36)
            .slice(2)}`;
    const path = `${uid}/${random}.${extension}`;
    const { error } = await ctx.client.storage
      .from(bucket)
      .upload(path, blob, { contentType: blob.type, upsert: false });
    if (error) throw error;
    const { data } = ctx.client.storage.from(bucket).getPublicUrl(path);
    uploadedCoverUrls.set(cacheKey, data.publicUrl);
    return data.publicUrl;
  } catch {
    // Normalized so the UI can offer retry / save-without-image without
    // leaking storage internals.
    throw new Error(COVER_UPLOAD_FAILED);
  }
}

async function fetchOwnProfileRows(ctx: RepoContext): Promise<ProfileRow[]> {
  const uid = await currentAuthUserId(ctx);
  const { data, error } = await ctx.client
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('account_id', uid)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as ProfileRow[];
}

const activeProfileKey = (uid: string) => `libepan:active-profile:${uid}`;

async function resolveActiveProfile(ctx: RepoContext): Promise<ProfileRow> {
  const own = await fetchOwnProfileRows(ctx);
  if (own.length === 0) throw new Error('No profile yet');
  if (ctx.activeProfileId) {
    const cached = own.find((row) => row.id === ctx.activeProfileId);
    if (cached) return cached;
  }
  const uid = await currentAuthUserId(ctx);
  const stored = await authKv.get(activeProfileKey(uid));
  const chosen = own.find((row) => row.id === stored) ?? own[0];
  ctx.activeProfileId = chosen.id;
  return chosen;
}

async function setActiveProfile(ctx: RepoContext, profileId: string): Promise<void> {
  ctx.activeProfileId = profileId;
  const uid = await currentAuthUserId(ctx);
  await authKv.set(activeProfileKey(uid), profileId);
}

/** Profiles by id, with viewer-relative follow flags filled in. */
async function fetchProfilesByIds(
  ctx: RepoContext,
  ids: string[],
  viewerId?: string
): Promise<Map<string, UserProfile>> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  const result = new Map<string, UserProfile>();
  if (unique.length === 0) return result;
  const { data, error } = await ctx.client
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .in('id', unique);
  if (error) throw error;
  const rows = (data ?? []) as ProfileRow[];

  let following = new Set<string>();
  let requested = new Set<string>();
  if (viewerId) {
    const [followsRes, requestsRes] = await Promise.all([
      ctx.client
        .from('follows')
        .select('following_id')
        .eq('follower_id', viewerId)
        .in('following_id', unique),
      ctx.client
        .from('follow_requests')
        .select('target_id')
        .eq('requester_id', viewerId)
        .in('target_id', unique),
    ]);
    following = new Set(
      ((followsRes.data ?? []) as { following_id: string }[]).map((r) => r.following_id)
    );
    requested = new Set(
      ((requestsRes.data ?? []) as { target_id: string }[]).map((r) => r.target_id)
    );
  }
  for (const row of rows) {
    result.set(
      row.id,
      mapProfileRow(row, {
        isFollowing: following.has(row.id),
        followRequestPending: requested.has(row.id),
      })
    );
  }
  return result;
}

async function viewerEngagement(
  ctx: RepoContext,
  table: 'post_likes' | 'post_reposts' | 'post_bookmarks',
  viewerId: string,
  postIds: string[]
): Promise<Set<string>> {
  if (postIds.length === 0) return new Set();
  const { data } = await ctx.client
    .from(table)
    .select('post_id')
    .eq('user_id', viewerId)
    .in('post_id', postIds);
  return new Set(((data ?? []) as { post_id: string }[]).map((r) => r.post_id));
}

/** Hydrate post rows into domain Posts (author, media, poll, quote, article, viewer state). */
async function hydratePosts(
  ctx: RepoContext,
  rows: PostRow[],
  viewerId: string,
  depth = 0
): Promise<Post[]> {
  if (rows.length === 0) return [];
  const postIds = rows.map((row) => row.id);
  const authorIds = rows.map((row) => row.author_id);

  const [authors, mediaRes, pollsRes, optionsRes, votesRes, liked, reposted, bookmarked] =
    await Promise.all([
      fetchProfilesByIds(ctx, authorIds, viewerId),
      ctx.client
        .from('post_media')
        .select('id, post_id, url, accent_start, accent_end, caption, aspect_ratio, alt_text, sort_order')
        .in('post_id', postIds)
        .order('sort_order', { ascending: true }),
      ctx.client.from('post_polls').select('post_id, ends_at').in('post_id', postIds),
      ctx.client
        .from('post_poll_options')
        .select('id, post_id, label, position, votes_count')
        .in('post_id', postIds)
        .order('position', { ascending: true }),
      ctx.client
        .from('post_poll_votes')
        .select('post_id, option_id')
        .eq('user_id', viewerId)
        .in('post_id', postIds),
      viewerEngagement(ctx, 'post_likes', viewerId, postIds),
      viewerEngagement(ctx, 'post_reposts', viewerId, postIds),
      viewerEngagement(ctx, 'post_bookmarks', viewerId, postIds),
    ]);

  const mediaByPost = new Map<string, PostMedia[]>();
  for (const media of (mediaRes.data ?? []) as PostMediaRow[]) {
    const list = mediaByPost.get(media.post_id) ?? [];
    list.push(mapPostMediaRow(media));
    mediaByPost.set(media.post_id, list);
  }
  const pollEnds = new Map(
    ((pollsRes.data ?? []) as { post_id: string; ends_at: string }[]).map((r) => [
      r.post_id,
      r.ends_at,
    ])
  );
  const optionsByPost = new Map<string, { id: string; label: string; votes: number }[]>();
  for (const option of (optionsRes.data ?? []) as {
    id: string;
    post_id: string;
    label: string;
    votes_count: number;
  }[]) {
    const list = optionsByPost.get(option.post_id) ?? [];
    list.push({ id: option.id, label: option.label, votes: option.votes_count });
    optionsByPost.set(option.post_id, list);
  }
  const viewerVote = new Map(
    ((votesRes.data ?? []) as { post_id: string; option_id: string }[]).map((r) => [
      r.post_id,
      r.option_id,
    ])
  );

  // Quoted posts and shared articles, one level deep.
  const quoteIds =
    depth === 0
      ? Array.from(
          new Set(rows.map((row) => row.quote_of_post_id).filter((id): id is string => Boolean(id)))
        )
      : [];
  const articleIds = Array.from(
    new Set(rows.map((row) => row.article_id).filter((id): id is string => Boolean(id)))
  );
  const [quotes, articles] = await Promise.all([
    quoteIds.length > 0
      ? ctx.client
          .from('posts')
          .select(POST_COLUMNS)
          .in('id', quoteIds)
          .then(async ({ data }) =>
            hydratePosts(ctx, (data ?? []) as PostRow[], viewerId, depth + 1)
          )
      : Promise.resolve([] as Post[]),
    articleIds.length > 0
      ? fetchArticlesByIds(ctx, articleIds, viewerId)
      : Promise.resolve([] as Article[]),
  ]);
  const quoteById = new Map(quotes.map((post) => [post.id, post]));
  const articleById = new Map(articles.map((article) => [article.id, article]));

  return rows
    .filter((row) => authors.has(row.author_id))
    .map((row) => ({
      id: row.id,
      authorId: row.author_id,
      author: authors.get(row.author_id) as UserProfile,
      content: row.content,
      createdAt: row.created_at,
      editedAt: row.edited_at ?? undefined,
      editHistory: row.edit_history?.length
        ? row.edit_history.map((version) => ({
            content: version.content,
            createdAt: version.created_at,
          }))
        : undefined,
      pinned: row.pinned,
      replyToPostId: row.reply_to_post_id ?? undefined,
      quoteOfPostId: row.quote_of_post_id ?? undefined,
      quote: row.quote_of_post_id ? quoteById.get(row.quote_of_post_id) : undefined,
      articleId: row.article_id ?? undefined,
      article: row.article_id ? articleById.get(row.article_id) : undefined,
      poll: pollEnds.has(row.id)
        ? {
            options: optionsByPost.get(row.id) ?? [],
            endsAt: pollEnds.get(row.id) as string,
            viewerChoiceId: viewerVote.get(row.id),
          }
        : undefined,
      replyScope:
        row.reply_scope === 'following' || row.reply_scope === 'verified'
          ? row.reply_scope
          : 'everyone',
      media: mediaByPost.get(row.id) ?? [],
      hashtags: row.hashtags ?? [],
      mentions: row.mentions ?? [],
      topics: row.topics ?? [],
      language: row.language,
      stats: {
        replies: row.replies_count,
        reposts: row.reposts_count,
        likes: row.likes_count,
        bookmarks: row.bookmarks_count,
        views: row.views_count,
      },
      viewerState: {
        liked: liked.has(row.id),
        reposted: reposted.has(row.id),
        bookmarked: bookmarked.has(row.id),
      },
    }));
}

async function fetchArticlesByIds(
  ctx: RepoContext,
  ids: string[],
  viewerId: string
): Promise<Article[]> {
  const { data, error } = await ctx.client
    .from('articles')
    .select(ARTICLE_COLUMNS)
    .in('id', ids);
  if (error) throw error;
  return hydrateArticles(ctx, (data ?? []) as ArticleRow[], viewerId);
}

async function hydrateArticles(
  ctx: RepoContext,
  rows: ArticleRow[],
  viewerId: string
): Promise<Article[]> {
  if (rows.length === 0) return [];
  const articleIds = rows.map((row) => row.id);
  const engagement = async (
    table: 'article_likes' | 'article_reposts' | 'article_bookmarks'
  ) => {
    const { data } = await ctx.client
      .from(table)
      .select('article_id')
      .eq('user_id', viewerId)
      .in('article_id', articleIds);
    return new Set(((data ?? []) as { article_id: string }[]).map((r) => r.article_id));
  };
  const [authors, liked, reposted, bookmarked] = await Promise.all([
    fetchProfilesByIds(ctx, rows.map((row) => row.author_id), viewerId),
    engagement('article_likes'),
    engagement('article_reposts'),
    engagement('article_bookmarks'),
  ]);
  return rows
    .filter((row) => authors.has(row.author_id))
    .map((row) => ({
      id: row.id,
      authorId: row.author_id,
      author: authors.get(row.author_id) as UserProfile,
      title: row.title,
      subtitle: row.subtitle,
      body: row.body,
      coverColors: [row.cover_start, row.cover_end] as [string, string],
      coverImageUrl: row.cover_image_url ?? undefined,
      tags: row.tags ?? [],
      readingMinutes: row.reading_minutes,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      publishedAt: row.published_at ?? undefined,
      stats: {
        replies: row.replies_count,
        reposts: row.reposts_count,
        likes: row.likes_count,
        bookmarks: row.bookmarks_count,
        views: row.views_count,
      },
      viewerState: {
        liked: liked.has(row.id),
        reposted: reposted.has(row.id),
        bookmarked: bookmarked.has(row.id),
      },
    }));
}

async function fetchPostById(
  ctx: RepoContext,
  postId: string,
  viewerId: string
): Promise<Post | null> {
  const { data, error } = await ctx.client
    .from('posts')
    .select(POST_COLUMNS)
    .eq('id', postId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [post] = await hydratePosts(ctx, [data as PostRow], viewerId);
  return post ?? null;
}

/** Toggle a row in an engagement table; returns the fresh counter value. */
async function toggleEngagement(
  ctx: RepoContext,
  table: string,
  userColumn: string,
  targetColumn: string,
  userId: string,
  targetId: string,
  countTable: string,
  countColumn: string
): Promise<ToggleResult> {
  const client = requireClient(ctx);
  const { data: existing } = await client
    .from(table)
    .select(targetColumn)
    .eq(userColumn, userId)
    .eq(targetColumn, targetId)
    .maybeSingle();
  let active: boolean;
  if (existing) {
    const { error } = await client
      .from(table)
      .delete()
      .eq(userColumn, userId)
      .eq(targetColumn, targetId);
    if (error) throw error;
    active = false;
  } else {
    const insertRow: Record<string, string> = {
      [userColumn]: userId,
      [targetColumn]: targetId,
    };
    const { error } = await client.from(table).insert(insertRow as never);
    if (error) throw error;
    active = true;
  }
  const { data: counted } = await client
    .from(countTable)
    .select(countColumn)
    .eq('id', targetId)
    .maybeSingle();
  const count = counted
    ? Number((counted as unknown as Record<string, unknown>)[countColumn] ?? 0)
    : 0;
  return { active, count };
}

export function createSupabaseRepositories(client?: SupabaseClient | null): DataRepositories {
  const resolved = client ?? getSupabaseClient();
  if (!resolved) {
    throw new Error('Supabase is not configured (missing EXPO_PUBLIC_SUPABASE_* env vars).');
  }
  const ctx: RepoContext = { client: resolved, activeProfileId: null };
  const db = resolved;

  const feed: DataRepositories['feed'] = {
    async getCandidatePosts(options) {
      const limit = options.limit ?? 200;
      const { data, error } = await db
        .from('posts')
        .select(POST_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      const posts = await hydratePosts(ctx, (data ?? []) as PostRow[], options.viewerId);

      // Surface recent reposts by followed profiles (and the viewer) as
      // repostedBy entries, mirroring the mock feed shape. The original
      // post keeps its own entry too when it is in the candidate window.
      const { data: followRows } = await db
        .from('follows')
        .select('following_id')
        .eq('follower_id', options.viewerId);
      const reposterIds = [
        options.viewerId,
        ...((followRows ?? []) as { following_id: string }[]).map((r) => r.following_id),
      ];
      const { data: repostRows } = await db
        .from('post_reposts')
        .select('user_id, post_id, created_at')
        .in('user_id', reposterIds)
        .order('created_at', { ascending: false })
        .limit(50);
      const reposts = (repostRows ?? []) as {
        user_id: string;
        post_id: string;
        created_at: string;
      }[];
      if (reposts.length === 0) return posts;
      const missingIds = Array.from(
        new Set(
          reposts
            .map((r) => r.post_id)
            .filter((id) => !posts.some((post) => post.id === id))
        )
      );
      let extra: Post[] = [];
      if (missingIds.length > 0) {
        const { data: extraRows } = await db
          .from('posts')
          .select(POST_COLUMNS)
          .in('id', missingIds);
        extra = await hydratePosts(ctx, (extraRows ?? []) as PostRow[], options.viewerId);
      }
      const byId = new Map([...posts, ...extra].map((post) => [post.id, post]));
      const reposters = await fetchProfilesByIds(
        ctx,
        reposts.map((r) => r.user_id),
        options.viewerId
      );
      const entries: Post[] = [];
      for (const repost of reposts) {
        const original = byId.get(repost.post_id);
        const reposter = reposters.get(repost.user_id);
        if (!original || !reposter || original.authorId === repost.user_id) continue;
        entries.push({
          ...original,
          repostedBy: reposter,
          repostOfPostId: original.id,
        });
      }
      return [...posts, ...entries];
    },

    async getPostById(postId) {
      const me = await resolveActiveProfile(ctx);
      return fetchPostById(ctx, postId, me.id);
    },

    async getReplies(postId) {
      const me = await resolveActiveProfile(ctx);
      const { data, error } = await db
        .from('posts')
        .select(POST_COLUMNS)
        .eq('reply_to_post_id', postId)
        .order('created_at', { ascending: true })
        .limit(200);
      if (error) throw error;
      return hydratePosts(ctx, (data ?? []) as PostRow[], me.id);
    },

    async getPostsByAuthor(authorId) {
      const me = await resolveActiveProfile(ctx);
      const { data, error } = await db
        .from('posts')
        .select(POST_COLUMNS)
        .eq('author_id', authorId)
        .is('reply_to_post_id', null)
        .order('pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      return hydratePosts(ctx, (data ?? []) as PostRow[], me.id);
    },

    async getLikedPostsByUser(userId) {
      const { data, error } = await db
        .from('post_likes')
        .select('post_id, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      const ids = ((data ?? []) as { post_id: string }[]).map((r) => r.post_id);
      if (ids.length === 0) return [];
      const { data: rows, error: postsError } = await db
        .from('posts')
        .select(POST_COLUMNS)
        .in('id', ids);
      if (postsError) throw postsError;
      const posts = await hydratePosts(ctx, (rows ?? []) as PostRow[], userId);
      const order = new Map(ids.map((id, index) => [id, index]));
      return posts.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    },

    async createPost(authorId, input) {
      const hashtags = extractHashtags(input.content);
      const mentions = extractMentions(input.content);
      const topics = Array.from(
        new Set([
          ...(input.topics ?? []),
          ...hashtags.map((tag) => tag.replace(/^#/, '').toLowerCase()),
        ])
      );
      const { data, error } = await db
        .from('posts')
        .insert({
          author_id: authorId,
          content: input.content.trim(),
          reply_to_post_id: input.replyToPostId ?? null,
          quote_of_post_id: input.quoteOfPostId ?? null,
          article_id: input.articleId ?? null,
          hashtags,
          mentions,
          topics,
          reply_scope: input.replyScope ?? 'everyone',
        })
        .select(POST_COLUMNS)
        .single();
      if (error) throw error;
      const postRow = data as PostRow;

      // Media rows reference already-uploaded URLs (or gradient
      // placeholders when url is absent, matching the mock shape).
      if (input.media && input.media.length > 0) {
        const { error: mediaError } = await db.from('post_media').insert(
          input.media.map((media, index) => ({
            post_id: postRow.id,
            url: media.url ?? null,
            accent_start: media.accentColors[0],
            accent_end: media.accentColors[1],
            caption: media.caption,
            aspect_ratio: media.aspectRatio,
            alt_text: media.altText,
            sort_order: index,
          }))
        );
        if (mediaError) throw mediaError;
      }

      if (input.poll && input.poll.options.length >= 2) {
        const endsAt = new Date(
          Date.now() + Math.max(1, input.poll.durationHours) * 3_600_000
        ).toISOString();
        const { error: pollError } = await db
          .from('post_polls')
          .insert({ post_id: postRow.id, ends_at: endsAt });
        if (pollError) throw pollError;
        const { error: optionsError } = await db.from('post_poll_options').insert(
          input.poll.options.slice(0, 4).map((label, index) => ({
            post_id: postRow.id,
            label,
            position: index,
          }))
        );
        if (optionsError) throw optionsError;
      }

      const created = await fetchPostById(ctx, postRow.id, authorId);
      if (!created) throw new Error('Post was created but could not be loaded');
      return created;
    },

    async updatePost(postId, authorId, content) {
      const trimmed = content.trim();
      const { error } = await db
        .from('posts')
        .update({
          content: trimmed,
          hashtags: extractHashtags(trimmed),
          mentions: extractMentions(trimmed),
        })
        .eq('id', postId)
        .eq('author_id', authorId);
      if (error) throw error;
      const updated = await fetchPostById(ctx, postId, authorId);
      if (!updated) throw new Error('Post not found after edit');
      return updated;
    },

    async deletePost(postId, authorId) {
      const { error } = await db
        .from('posts')
        .delete()
        .eq('id', postId)
        .eq('author_id', authorId);
      if (error) throw error;
    },

    async setPinnedPost(postId, authorId, pinned) {
      if (pinned) {
        // One pinned post per author (unique index); unpin the old one.
        const { error: unpinError } = await db
          .from('posts')
          .update({ pinned: false })
          .eq('author_id', authorId)
          .eq('pinned', true);
        if (unpinError) throw unpinError;
      }
      const { error } = await db
        .from('posts')
        .update({ pinned })
        .eq('id', postId)
        .eq('author_id', authorId);
      if (error) throw error;
      const updated = await fetchPostById(ctx, postId, authorId);
      if (!updated) throw new Error('Post not found after pin change');
      return updated;
    },

    toggleLike: (postId, userId) =>
      toggleEngagement(ctx, 'post_likes', 'user_id', 'post_id', userId, postId, 'posts', 'likes_count'),
    toggleRepost: (postId, userId) =>
      toggleEngagement(ctx, 'post_reposts', 'user_id', 'post_id', userId, postId, 'posts', 'reposts_count'),
    toggleBookmark: (postId, userId) =>
      toggleEngagement(ctx, 'post_bookmarks', 'user_id', 'post_id', userId, postId, 'posts', 'bookmarks_count'),

    async voteOnPoll(postId, userId, optionId) {
      const { error } = await db
        .from('post_poll_votes')
        .insert({ user_id: userId, post_id: postId, option_id: optionId });
      // Duplicate vote (23505) is a no-op: votes are final.
      if (error && error.code !== '23505') throw error;
      const post = await fetchPostById(ctx, postId, userId);
      if (!post) throw new Error('Post not found after vote');
      return post;
    },

    async searchPosts(query) {
      const me = await resolveActiveProfile(ctx);
      const term = escapeLike(query.trim());
      if (!term) return [];
      const { data, error } = await db
        .from('posts')
        .select(POST_COLUMNS)
        .ilike('content', `%${term}%`)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return hydratePosts(ctx, (data ?? []) as PostRow[], me.id);
    },

    async recordEngagement(event) {
      const { error } = await db.from('user_interactions').insert({
        user_id: event.authorId,
        post_id: event.postId ?? null,
        author_id: event.authorId,
        action_type: event.type,
        topics: event.topics,
      });
      // Signals are best-effort; never break the UI for them.
      if (error) return;
    },
  };

  const articles: DataRepositories['articles'] = {
    async getPublishedArticles() {
      const me = await resolveActiveProfile(ctx);
      const { data, error } = await db
        .from('articles')
        .select(ARTICLE_COLUMNS)
        .eq('status', 'published')
        .order('published_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return hydrateArticles(ctx, (data ?? []) as ArticleRow[], me.id);
    },

    async getArticlesByAuthor(authorId, includeDrafts = false) {
      const me = await resolveActiveProfile(ctx);
      let query = db
        .from('articles')
        .select(ARTICLE_COLUMNS)
        .eq('author_id', authorId)
        .order('created_at', { ascending: false })
        .limit(100);
      if (!includeDrafts) query = query.eq('status', 'published');
      const { data, error } = await query;
      if (error) throw error;
      return hydrateArticles(ctx, (data ?? []) as ArticleRow[], me.id);
    },

    async getArticleById(articleId) {
      const me = await resolveActiveProfile(ctx);
      const [article] = await fetchArticlesByIds(ctx, [articleId], me.id);
      return article ?? null;
    },

    async saveArticle(authorId, input) {
      const readingMinutes = Math.max(1, Math.ceil(input.body.length / 600));
      const coverImageUrl = await resolveCoverImageUrl(
        ctx,
        'article-covers',
        input.coverImageUrl
      );
      const payload: Record<string, unknown> = {
        author_id: authorId,
        title: input.title,
        subtitle: input.subtitle,
        body: input.body,
        cover_start: input.coverColors[0],
        cover_end: input.coverColors[1],
        // undefined = keep existing value on update; null = clear it.
        ...(coverImageUrl !== undefined ? { cover_image_url: coverImageUrl } : {}),
        tags: input.tags,
        reading_minutes: readingMinutes,
        status: input.status,
      };
      let row: ArticleRow;
      if (input.id) {
        const { data, error } = await db
          .from('articles')
          .update(payload)
          .eq('id', input.id)
          .eq('author_id', authorId)
          .select(ARTICLE_COLUMNS)
          .single();
        if (error) throw error;
        row = data as ArticleRow;
      } else {
        const { data, error } = await db
          .from('articles')
          .insert(payload)
          .select(ARTICLE_COLUMNS)
          .single();
        if (error) throw error;
        row = data as ArticleRow;
      }
      const [article] = await hydrateArticles(ctx, [row], authorId);
      if (input.shareToTimeline && input.status === 'published') {
        await feed.createPost(authorId, { content: '', articleId: article.id });
      }
      return article;
    },

    async deleteArticle(articleId, authorId) {
      const { error } = await db
        .from('articles')
        .delete()
        .eq('id', articleId)
        .eq('author_id', authorId);
      if (error) throw error;
    },

    toggleLike: (articleId, userId) =>
      toggleEngagement(ctx, 'article_likes', 'user_id', 'article_id', userId, articleId, 'articles', 'likes_count'),
    toggleRepost: (articleId, userId) =>
      toggleEngagement(ctx, 'article_reposts', 'user_id', 'article_id', userId, articleId, 'articles', 'reposts_count'),
    toggleBookmark: (articleId, userId) =>
      toggleEngagement(ctx, 'article_bookmarks', 'user_id', 'article_id', userId, articleId, 'articles', 'bookmarks_count'),

    async searchArticles(query) {
      const me = await resolveActiveProfile(ctx);
      const term = escapeLike(query.trim());
      if (!term) return [];
      const { data, error } = await db
        .from('articles')
        .select(ARTICLE_COLUMNS)
        .eq('status', 'published')
        .or(`title.ilike.%${term}%,subtitle.ilike.%${term}%,body.ilike.%${term}%`)
        .order('published_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return hydrateArticles(ctx, (data ?? []) as ArticleRow[], me.id);
    },
  };

  const profiles: DataRepositories['profiles'] = {
    async getCurrentUser() {
      const me = await resolveActiveProfile(ctx);
      return mapProfileRow(me);
    },

    async updateCurrentUser(input) {
      const me = await resolveActiveProfile(ctx);
      const profileMode =
        input.profileMode ??
        (input.isPrivate === undefined
          ? resolveProfileMode(mapProfileRow(me))
          : input.isPrivate
            ? 'private'
            : 'public');
      const { data, error } = await db
        .from('profiles')
        .update({
          handle: input.handle,
          display_name: input.displayName,
          bio: input.bio,
          ...(input.linkUrl !== undefined ? { link_url: input.linkUrl || null } : {}),
          ...(input.avatarColor !== undefined ? { avatar_color: input.avatarColor } : {}),
          ...(input.bannerColor !== undefined ? { banner_color: input.bannerColor } : {}),
          ...(input.avatarUrl !== undefined ? { avatar_url: input.avatarUrl } : {}),
          ...(input.bannerUrl !== undefined ? { banner_url: input.bannerUrl } : {}),
          // is_private is trigger-synced from profile_mode; never write it.
          profile_mode: profileMode,
        })
        .eq('id', me.id)
        .select(PROFILE_COLUMNS)
        .single();
      if (error) throw error;
      return mapProfileRow(data as ProfileRow);
    },

    async getProfileById(userId) {
      const me = await resolveActiveProfile(ctx);
      const found = await fetchProfilesByIds(ctx, [userId], me.id);
      return found.get(userId) ?? null;
    },

    async getSuggestedUsers(viewerId) {
      const own = await fetchOwnProfileRows(ctx);
      const ownIds = new Set(own.map((row) => row.id));
      const { data: followRows } = await db
        .from('follows')
        .select('following_id')
        .eq('follower_id', viewerId);
      const followingIds = new Set(
        ((followRows ?? []) as { following_id: string }[]).map((r) => r.following_id)
      );
      const { data, error } = await db
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .eq('moderation_status', 'active')
        .order('followers_count', { ascending: false })
        .limit(50);
      if (error) throw error;
      const rows = ((data ?? []) as ProfileRow[]).filter(
        (row) => !ownIds.has(row.id) && !followingIds.has(row.id)
      );
      const withFlags = await fetchProfilesByIds(
        ctx,
        rows.map((row) => row.id),
        viewerId
      );
      return rows
        .map((row) => withFlags.get(row.id))
        .filter((profile): profile is UserProfile => Boolean(profile))
        .slice(0, 20);
    },

    async toggleFollow(viewerId, targetUserId) {
      const target = await fetchProfilesByIds(ctx, [targetUserId], viewerId);
      const targetProfile = target.get(targetUserId);
      if (!targetProfile) throw new Error('Profile not found');

      const { data: existingFollow } = await db
        .from('follows')
        .select('following_id')
        .eq('follower_id', viewerId)
        .eq('following_id', targetUserId)
        .maybeSingle();
      if (existingFollow) {
        const { error } = await db
          .from('follows')
          .delete()
          .eq('follower_id', viewerId)
          .eq('following_id', targetUserId);
        if (error) throw error;
        return { active: false, count: Math.max(0, targetProfile.followersCount - 1) };
      }

      const { data: existingRequest } = await db
        .from('follow_requests')
        .select('target_id')
        .eq('requester_id', viewerId)
        .eq('target_id', targetUserId)
        .maybeSingle();
      if (existingRequest) {
        const { error } = await db
          .from('follow_requests')
          .delete()
          .eq('requester_id', viewerId)
          .eq('target_id', targetUserId);
        if (error) throw error;
        return { active: false, count: targetProfile.followersCount, requested: false };
      }

      if (resolveProfileMode(targetProfile) === 'private') {
        const { error } = await db
          .from('follow_requests')
          .insert({ requester_id: viewerId, target_id: targetUserId });
        if (error) throw error;
        return { active: false, count: targetProfile.followersCount, requested: true };
      }

      const { error } = await db
        .from('follows')
        .insert({ follower_id: viewerId, following_id: targetUserId });
      if (error) throw error;
      return { active: true, count: targetProfile.followersCount + 1 };
    },

    async getFollowing(userId) {
      const me = await resolveActiveProfile(ctx);
      const { data, error } = await db
        .from('follows')
        .select('following_id')
        .eq('follower_id', userId)
        .limit(500);
      if (error) throw error;
      const ids = ((data ?? []) as { following_id: string }[]).map((r) => r.following_id);
      const found = await fetchProfilesByIds(ctx, ids, me.id);
      return ids
        .map((id) => found.get(id))
        .filter((profile): profile is UserProfile => Boolean(profile));
    },

    async getFollowers(userId) {
      const me = await resolveActiveProfile(ctx);
      const { data, error } = await db
        .from('follows')
        .select('follower_id')
        .eq('following_id', userId)
        .limit(500);
      if (error) throw error;
      const ids = ((data ?? []) as { follower_id: string }[]).map((r) => r.follower_id);
      const found = await fetchProfilesByIds(ctx, ids, me.id);
      return ids
        .map((id) => found.get(id))
        .filter((profile): profile is UserProfile => Boolean(profile));
    },

    async searchUsers(query) {
      const me = await resolveActiveProfile(ctx);
      const term = escapeLike(query.trim().replace(/^@/, ''));
      if (!term) return [];
      const { data, error } = await db
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .or(`handle.ilike.%${term}%,display_name.ilike.%${term}%`)
        .limit(50);
      if (error) throw error;
      const rows = (data ?? []) as ProfileRow[];
      const found = await fetchProfilesByIds(
        ctx,
        rows.map((row) => row.id),
        me.id
      );
      return rows
        .map((row) => found.get(row.id))
        .filter((profile): profile is UserProfile => Boolean(profile));
    },
  };

  const accounts: DataRepositories['accounts'] = {
    async getAccount() {
      const uid = await currentAuthUserId(ctx);
      const { data, error } = await db
        .from('accounts')
        .select('id, libepan_id, email, created_at')
        .eq('id', uid)
        .single();
      if (error) throw error;
      const row = data as AccountRow;
      const account: LibepanAccount = {
        id: row.id,
        libepanId: row.libepan_id,
        email: row.email,
        createdAt: row.created_at,
      };
      const own = await fetchOwnProfileRows(ctx);
      const active = await resolveActiveProfile(ctx);
      return {
        account,
        profiles: own.map((profile) => mapProfileRow(profile)),
        activeProfileId: active.id,
      };
    },

    async switchProfile(profileId) {
      const own = await fetchOwnProfileRows(ctx);
      const target = own.find((row) => row.id === profileId);
      if (!target) throw new Error('Profile not found on this account');
      await setActiveProfile(ctx, profileId);
      return mapProfileRow(target);
    },

    async createProfile(input) {
      const uid = await currentAuthUserId(ctx);
      const own = await fetchOwnProfileRows(ctx);
      if (own.length >= MAX_PROFILES_PER_ACCOUNT) {
        throw new Error('Profile limit reached');
      }
      const profileMode =
        input.profileMode ?? (input.isPrivate ? 'private' : 'public');
      const { data, error } = await db
        .from('profiles')
        .insert({
          account_id: uid,
          handle: input.handle.trim(),
          display_name: input.displayName.trim(),
          bio: input.bio,
          link_url: input.linkUrl ?? null,
          avatar_color: input.avatarColor ?? '#111111',
          avatar_url: input.avatarUrl ?? null,
          banner_color: input.bannerColor ?? '#2A2A2A',
          banner_url: input.bannerUrl ?? null,
          profile_mode: profileMode,
        })
        .select(PROFILE_COLUMNS)
        .single();
      if (error) throw error;
      return mapProfileRow(data as ProfileRow);
    },

    async deleteProfile(profileId) {
      const own = await fetchOwnProfileRows(ctx);
      if (own.length <= 1) throw new Error('Cannot delete the last profile');
      if (!own.some((row) => row.id === profileId)) {
        throw new Error('Profile not found on this account');
      }
      const { error } = await db.from('profiles').delete().eq('id', profileId);
      if (error) throw error;
      if (ctx.activeProfileId === profileId) ctx.activeProfileId = null;
      const active = await resolveActiveProfile(ctx);
      await setActiveProfile(ctx, active.id);
      return mapProfileRow(active);
    },
  };

  const notifications: DataRepositories['notifications'] = {
    async getNotifications(userId) {
      const { data, error } = await db
        .from('notifications')
        .select('id, recipient_id, actor_id, type, post_id, read, created_at')
        .eq('recipient_id', userId)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      const rows = (data ?? []) as {
        id: string;
        actor_id: string;
        type: NotificationType;
        post_id: string | null;
        read: boolean;
        created_at: string;
      }[];
      const actors = await fetchProfilesByIds(
        ctx,
        rows.map((row) => row.actor_id),
        userId
      );
      const postIds = Array.from(
        new Set(rows.map((row) => row.post_id).filter((id): id is string => Boolean(id)))
      );
      let postsById = new Map<string, Post>();
      if (postIds.length > 0) {
        const { data: postRows } = await db
          .from('posts')
          .select(POST_COLUMNS)
          .in('id', postIds);
        const hydrated = await hydratePosts(ctx, (postRows ?? []) as PostRow[], userId);
        postsById = new Map(hydrated.map((post) => [post.id, post]));
      }
      return rows
        .filter((row) => actors.has(row.actor_id))
        .map((row) => ({
          id: row.id,
          type: row.type,
          actor: actors.get(row.actor_id) as UserProfile,
          post: row.post_id ? postsById.get(row.post_id) : undefined,
          createdAt: row.created_at,
          read: row.read,
        }));
    },

    async markAllRead(userId) {
      const { error } = await db
        .from('notifications')
        .update({ read: true })
        .eq('recipient_id', userId)
        .eq('read', false);
      if (error) throw error;
    },
  };

  const messages: DataRepositories['messages'] = {
    async getConversations(viewerId) {
      const { data: participations, error } = await db
        .from('conversation_participants')
        .select('conversation_id, last_read_at')
        .eq('profile_id', viewerId);
      if (error) throw error;
      const mine = (participations ?? []) as {
        conversation_id: string;
        last_read_at: string | null;
      }[];
      if (mine.length === 0) return [];
      const conversationIds = mine.map((row) => row.conversation_id);
      const myLastRead = new Map(mine.map((row) => [row.conversation_id, row.last_read_at]));

      const [{ data: others }, { data: messageRows }] = await Promise.all([
        db
          .from('conversation_participants')
          .select('conversation_id, profile_id, last_read_at')
          .in('conversation_id', conversationIds)
          .neq('profile_id', viewerId),
        db
          .from('direct_messages')
          .select('id, conversation_id, sender_id, content, created_at')
          .in('conversation_id', conversationIds)
          .order('created_at', { ascending: false })
          .limit(500),
      ]);
      const otherByConversation = new Map(
        ((others ?? []) as {
          conversation_id: string;
          profile_id: string;
          last_read_at: string | null;
        }[]).map((row) => [row.conversation_id, row])
      );
      const participants = await fetchProfilesByIds(
        ctx,
        Array.from(otherByConversation.values()).map((row) => row.profile_id),
        viewerId
      );

      const lastMessage = new Map<string, DirectMessage>();
      const unread = new Map<string, number>();
      for (const row of (messageRows ?? []) as {
        id: string;
        conversation_id: string;
        sender_id: string;
        content: string;
        created_at: string;
      }[]) {
        if (!lastMessage.has(row.conversation_id)) {
          lastMessage.set(row.conversation_id, {
            id: row.id,
            conversationId: row.conversation_id,
            senderId: row.sender_id,
            content: row.content,
            createdAt: row.created_at,
          });
        }
        const readAt = myLastRead.get(row.conversation_id);
        if (
          row.sender_id !== viewerId &&
          (!readAt || Date.parse(row.created_at) > Date.parse(readAt))
        ) {
          unread.set(row.conversation_id, (unread.get(row.conversation_id) ?? 0) + 1);
        }
      }

      const conversations: Conversation[] = [];
      for (const conversationId of conversationIds) {
        const other = otherByConversation.get(conversationId);
        const last = lastMessage.get(conversationId);
        if (!other || !last) continue; // empty conversations stay out of the inbox
        const participant = participants.get(other.profile_id);
        if (!participant) continue;
        conversations.push({
          id: conversationId,
          participant,
          lastMessage: last,
          unreadCount: unread.get(conversationId) ?? 0,
          participantLastReadAt: other.last_read_at ?? undefined,
          updatedAt: last.createdAt,
        });
      }
      return conversations.sort(
        (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
      );
    },

    async getOrCreateConversation(viewerId, otherUserId) {
      const { data, error } = await db.rpc('get_or_create_conversation', {
        me: viewerId,
        other: otherUserId,
      });
      if (error) throw error;
      const conversationId = data as string;
      const existing = (await messages.getConversations(viewerId)).find(
        (conversation) => conversation.id === conversationId
      );
      if (existing) return existing;
      const participants = await fetchProfilesByIds(ctx, [otherUserId], viewerId);
      const participant = participants.get(otherUserId);
      if (!participant) throw new Error('Profile not found');
      return {
        id: conversationId,
        participant,
        lastMessage: null,
        unreadCount: 0,
        updatedAt: new Date().toISOString(),
      };
    },

    async getMessages(viewerId, otherUserId) {
      const conversation = await messages.getOrCreateConversation(viewerId, otherUserId);
      const { data, error } = await db
        .from('direct_messages')
        .select('id, conversation_id, sender_id, content, created_at')
        .eq('conversation_id', conversation.id)
        .order('created_at', { ascending: true })
        .limit(500);
      if (error) throw error;
      return ((data ?? []) as {
        id: string;
        conversation_id: string;
        sender_id: string;
        content: string;
        created_at: string;
      }[]).map((row) => ({
        id: row.id,
        conversationId: row.conversation_id,
        senderId: row.sender_id,
        content: row.content,
        createdAt: row.created_at,
      }));
    },

    async sendMessage(viewerId, otherUserId, content) {
      const conversation = await messages.getOrCreateConversation(viewerId, otherUserId);
      const { data, error } = await db
        .from('direct_messages')
        .insert({
          conversation_id: conversation.id,
          sender_id: viewerId,
          content: content.trim(),
        })
        .select('id, conversation_id, sender_id, content, created_at')
        .single();
      if (error) throw error;
      const row = data as {
        id: string;
        conversation_id: string;
        sender_id: string;
        content: string;
        created_at: string;
      };
      return {
        id: row.id,
        conversationId: row.conversation_id,
        senderId: row.sender_id,
        content: row.content,
        createdAt: row.created_at,
      };
    },

    async markConversationRead(viewerId, otherUserId) {
      const conversation = await messages.getOrCreateConversation(viewerId, otherUserId);
      const { error } = await db
        .from('conversation_participants')
        .update({ last_read_at: new Date().toISOString() })
        .eq('conversation_id', conversation.id)
        .eq('profile_id', viewerId);
      if (error) throw error;
    },
  };

  const discovery: DataRepositories['discovery'] = {
    async getTrends() {
      // Lightweight client aggregation over recent posts; the ranking
      // engine computes the displayed trends from candidates as well.
      const since = new Date(Date.now() - 24 * 3_600_000).toISOString();
      const { data, error } = await db
        .from('posts')
        .select('hashtags, topics, created_at')
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(500);
      if (error) throw error;
      const counts = new Map<string, number>();
      for (const row of (data ?? []) as { hashtags: string[] | null }[]) {
        for (const tag of row.hashtags ?? []) {
          const name = tag.replace(/^#/, '');
          counts.set(name, (counts.get(name) ?? 0) + 1);
        }
      }
      const trends: TrendTopic[] = Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([tag, count]) => ({
          id: `trend_${tag}`,
          category: 'トレンド',
          topic: `#${tag}`,
          tag,
          postCount: count,
          velocityScore: count,
        }));
      return trends;
    },
  };

  const videos: DataRepositories['videos'] = {
    async getVideos(viewerId) {
      const { data, error } = await db
        .from('videos')
        .select(VIDEO_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      const rows = (data ?? []) as VideoRow[];
      if (rows.length === 0) return [];
      const videoIds = rows.map((row) => row.id);
      const [authors, likesRes, savesRes] = await Promise.all([
        fetchProfilesByIds(ctx, rows.map((row) => row.author_id), viewerId),
        db.from('video_likes').select('video_id').eq('user_id', viewerId).in('video_id', videoIds),
        db.from('video_saves').select('video_id').eq('user_id', viewerId).in('video_id', videoIds),
      ]);
      const liked = new Set(
        ((likesRes.data ?? []) as { video_id: string }[]).map((r) => r.video_id)
      );
      const saved = new Set(
        ((savesRes.data ?? []) as { video_id: string }[]).map((r) => r.video_id)
      );
      return rows
        .filter((row) => authors.has(row.author_id))
        .map((row) => ({
          id: row.id,
          authorId: row.author_id,
          author: authors.get(row.author_id) as UserProfile,
          title: row.title,
          description: row.description,
          accentColors: [row.accent_start, row.accent_end] as [string, string],
          durationSec: row.duration_sec,
          videoUrl: row.video_url,
          stats: {
            views: row.views_count,
            likes: row.likes_count,
            comments: row.comments_count,
          },
          viewerState: { liked: liked.has(row.id), saved: saved.has(row.id) },
          createdAt: row.created_at,
          tags: row.tags ?? [],
          category: row.category as VideoCategory,
        }));
    },

    toggleLike: (videoId, userId) =>
      toggleEngagement(ctx, 'video_likes', 'user_id', 'video_id', userId, videoId, 'videos', 'likes_count'),

    async toggleSave(videoId, userId) {
      const { data: existing } = await db
        .from('video_saves')
        .select('video_id')
        .eq('user_id', userId)
        .eq('video_id', videoId)
        .maybeSingle();
      if (existing) {
        const { error } = await db
          .from('video_saves')
          .delete()
          .eq('user_id', userId)
          .eq('video_id', videoId);
        if (error) throw error;
        return { active: false, count: 0 };
      }
      const { error } = await db
        .from('video_saves')
        .insert({ user_id: userId, video_id: videoId });
      if (error) throw error;
      return { active: true, count: 0 };
    },
  };

  async function hydrateFanClubs(
    rows: FanClubRow[],
    viewerId: string
  ): Promise<FanClub[]> {
    if (rows.length === 0) return [];
    const clubIds = rows.map((row) => row.id);
    const [owners, membersRes, postCounts] = await Promise.all([
      fetchProfilesByIds(ctx, rows.map((row) => row.owner_id), viewerId),
      db
        .from('fan_club_members')
        .select('club_id, role')
        .eq('user_id', viewerId)
        .in('club_id', clubIds),
      // RLS hides member-only posts from non-members, so postCount is
      // exact for members and 0 for others (known limitation).
      Promise.all(
        clubIds.map(async (clubId) => {
          const { count } = await db
            .from('fan_club_posts')
            .select('id', { count: 'exact', head: true })
            .eq('club_id', clubId);
          return [clubId, count ?? 0] as const;
        })
      ),
    ]);
    const membership = new Map(
      ((membersRes.data ?? []) as { club_id: string; role: string }[]).map((r) => [
        r.club_id,
        r.role,
      ])
    );
    const countByClub = new Map(postCounts);
    return rows
      .filter((row) => owners.has(row.owner_id))
      .map((row) => ({
        id: row.id,
        name: row.name,
        description: row.description,
        coverColors: [row.cover_start, row.cover_end] as [string, string],
        coverImageUrl: row.cover_image_url ?? undefined,
        iconColor: row.icon_color,
        ownerId: row.owner_id,
        owner: owners.get(row.owner_id) as UserProfile,
        memberCount: row.member_count,
        postCount: countByClub.get(row.id) ?? 0,
        category: row.category as FanClubCategory,
        createdAt: row.created_at,
        isMember: membership.has(row.id),
        isOwner: row.owner_id === viewerId,
        subscription: { enabled: false as const },
      }));
  }

  async function fetchFanClubById(clubId: string, viewerId: string): Promise<FanClub> {
    const { data, error } = await db
      .from('fan_clubs')
      .select(FAN_CLUB_COLUMNS)
      .eq('id', clubId)
      .single();
    if (error) throw error;
    const [club] = await hydrateFanClubs([data as FanClubRow], viewerId);
    if (!club) throw new Error('Fan club not found');
    return club;
  }

  const fanClubs: DataRepositories['fanClubs'] = {
    async getFanClubs(viewerId) {
      const { data, error } = await db
        .from('fan_clubs')
        .select(FAN_CLUB_COLUMNS)
        .order('member_count', { ascending: false })
        .limit(100);
      if (error) throw error;
      return hydrateFanClubs((data ?? []) as FanClubRow[], viewerId);
    },

    async searchFanClubs(query, viewerId) {
      const term = escapeLike(query.trim());
      if (!term) return fanClubs.getFanClubs(viewerId);
      const { data, error } = await db
        .from('fan_clubs')
        .select(FAN_CLUB_COLUMNS)
        .or(`name.ilike.%${term}%,description.ilike.%${term}%`)
        .limit(50);
      if (error) throw error;
      return hydrateFanClubs((data ?? []) as FanClubRow[], viewerId);
    },

    async createFanClub(ownerId, input) {
      const owner = await fetchProfilesByIds(ctx, [ownerId], ownerId);
      const ownerProfile = owner.get(ownerId);
      if (!ownerProfile || resolveProfileMode(ownerProfile) !== 'creator') {
        throw new Error('Only creator-mode profiles can create a fan club');
      }
      const coverImageUrl = await resolveCoverImageUrl(
        ctx,
        'fan-club-covers',
        input.coverImageUrl
      );
      const { data, error } = await db
        .from('fan_clubs')
        .insert({
          owner_id: ownerId,
          name: input.name,
          description: input.description,
          cover_start: input.coverColors[0],
          cover_end: input.coverColors[1],
          cover_image_url: coverImageUrl ?? null,
          icon_color: input.iconColor,
          category: input.category,
        })
        .select(FAN_CLUB_COLUMNS)
        .single();
      if (error) throw error;
      const [club] = await hydrateFanClubs([data as FanClubRow], ownerId);
      return club;
    },

    async toggleMembership(clubId, userId) {
      const club = await fetchFanClubById(clubId, userId);
      if (club.isOwner) return club;
      if (club.isMember) {
        const { error } = await db
          .from('fan_club_members')
          .delete()
          .eq('club_id', clubId)
          .eq('user_id', userId);
        if (error) throw error;
      } else {
        const { error } = await db
          .from('fan_club_members')
          .insert({ club_id: clubId, user_id: userId, role: 'member' });
        if (error) throw error;
      }
      return fetchFanClubById(clubId, userId);
    },

    async getFanClubPosts(clubId, viewerId) {
      const { data, error } = await db
        .from('fan_club_posts')
        .select(FAN_CLUB_POST_COLUMNS)
        .eq('club_id', clubId)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      const rows = (data ?? []) as FanClubPostRow[];
      if (rows.length === 0) return [];
      const [authors, likesRes] = await Promise.all([
        fetchProfilesByIds(ctx, rows.map((row) => row.author_id), viewerId),
        db
          .from('fan_club_post_likes')
          .select('post_id')
          .eq('user_id', viewerId)
          .in('post_id', rows.map((row) => row.id)),
      ]);
      const liked = new Set(
        ((likesRes.data ?? []) as { post_id: string }[]).map((r) => r.post_id)
      );
      const articleIds = Array.from(
        new Set(rows.map((row) => row.article_id).filter((id): id is string => Boolean(id)))
      );
      const articlesById = new Map(
        (articleIds.length > 0 ? await fetchArticlesByIds(ctx, articleIds, viewerId) : []).map(
          (article) => [article.id, article]
        )
      );
      return rows
        .filter((row) => authors.has(row.author_id))
        .map((row) => ({
          id: row.id,
          clubId: row.club_id,
          authorId: row.author_id,
          author: authors.get(row.author_id) as UserProfile,
          kind: row.kind as FanClubPostKind,
          content: row.content,
          createdAt: row.created_at,
          imageUrl: row.image_url ?? undefined,
          imageColors:
            row.image_start && row.image_end
              ? ([row.image_start, row.image_end] as [string, string])
              : undefined,
          videoId: row.video_id ?? undefined,
          articleId: row.article_id ?? undefined,
          article: row.article_id ? articlesById.get(row.article_id) : undefined,
          stats: { likes: row.likes_count, comments: row.comments_count },
          viewerState: { liked: liked.has(row.id) },
        }));
    },

    async createFanClubPost(clubId, authorId, input) {
      const { data, error } = await db
        .from('fan_club_posts')
        .insert({
          club_id: clubId,
          author_id: authorId,
          kind: input.kind,
          content: input.content,
          image_url: input.imageUrl ?? null,
          video_id: input.videoId ?? null,
          article_id: input.articleId ?? null,
        })
        .select(FAN_CLUB_POST_COLUMNS)
        .single();
      if (error) throw error;
      const row = data as FanClubPostRow;
      const authors = await fetchProfilesByIds(ctx, [authorId], authorId);
      return {
        id: row.id,
        clubId: row.club_id,
        authorId: row.author_id,
        author: authors.get(authorId) as UserProfile,
        kind: row.kind as FanClubPostKind,
        content: row.content,
        createdAt: row.created_at,
        imageUrl: row.image_url ?? undefined,
        videoId: row.video_id ?? undefined,
        articleId: row.article_id ?? undefined,
        stats: { likes: row.likes_count, comments: row.comments_count },
        viewerState: { liked: false },
      };
    },

    async toggleFanClubPostLike(postId, userId) {
      const { data: existing } = await db
        .from('fan_club_post_likes')
        .select('post_id')
        .eq('user_id', userId)
        .eq('post_id', postId)
        .maybeSingle();
      let active: boolean;
      if (existing) {
        const { error } = await db
          .from('fan_club_post_likes')
          .delete()
          .eq('user_id', userId)
          .eq('post_id', postId);
        if (error) throw error;
        active = false;
      } else {
        const { error } = await db
          .from('fan_club_post_likes')
          .insert({ user_id: userId, post_id: postId });
        if (error) throw error;
        active = true;
      }
      const { data: counted } = await db
        .from('fan_club_posts')
        .select('likes_count')
        .eq('id', postId)
        .maybeSingle();
      return { active, count: counted?.likes_count ?? 0 };
    },

    async getFanClubPostComments(postId, viewerId) {
      const { data, error } = await db
        .from('fan_club_post_comments')
        .select('id, post_id, club_id, author_id, content, created_at')
        .eq('post_id', postId)
        .order('created_at', { ascending: true })
        .limit(200);
      if (error) throw error;
      const rows = (data ?? []) as {
        id: string;
        post_id: string;
        club_id: string;
        author_id: string;
        content: string;
        created_at: string;
      }[];
      const authors = await fetchProfilesByIds(
        ctx,
        rows.map((row) => row.author_id),
        viewerId
      );
      return rows
        .filter((row) => authors.has(row.author_id))
        .map((row) => ({
          id: row.id,
          postId: row.post_id,
          clubId: row.club_id,
          authorId: row.author_id,
          author: authors.get(row.author_id) as UserProfile,
          content: row.content,
          createdAt: row.created_at,
        }));
    },

    async createFanClubPostComment(postId, authorId, content) {
      const { data: postRow, error: postError } = await db
        .from('fan_club_posts')
        .select('club_id')
        .eq('id', postId)
        .single();
      if (postError) throw postError;
      const { data, error } = await db
        .from('fan_club_post_comments')
        .insert({
          post_id: postId,
          club_id: postRow.club_id,
          author_id: authorId,
          content: content.trim(),
        })
        .select('id, post_id, club_id, author_id, content, created_at')
        .single();
      if (error) throw error;
      const row = data as {
        id: string;
        post_id: string;
        club_id: string;
        author_id: string;
        content: string;
        created_at: string;
      };
      const authors = await fetchProfilesByIds(ctx, [authorId], authorId);
      const comment: FanClubPostComment = {
        id: row.id,
        postId: row.post_id,
        clubId: row.club_id,
        authorId: row.author_id,
        author: authors.get(authorId) as UserProfile,
        content: row.content,
        createdAt: row.created_at,
      };
      return comment;
    },

    async deleteFanClubPostComment(commentId, authorId) {
      const { error } = await db
        .from('fan_club_post_comments')
        .delete()
        .eq('id', commentId)
        .eq('author_id', authorId);
      if (error) throw error;
    },
  };

  async function loadSafetyState(viewerId: string): Promise<SafetyState> {
    const [blocksRes, mutesRes] = await Promise.all([
      db.from('blocks').select('blocked_id').eq('blocker_id', viewerId),
      db.from('mutes').select('muted_id').eq('muter_id', viewerId),
    ]);
    const blockedUserIds = ((blocksRes.data ?? []) as { blocked_id: string }[]).map(
      (r) => r.blocked_id
    );
    const mutedUserIds = ((mutesRes.data ?? []) as { muted_id: string }[]).map(
      (r) => r.muted_id
    );
    const found = await fetchProfilesByIds(
      ctx,
      [...blockedUserIds, ...mutedUserIds],
      viewerId
    );
    return {
      blockedUserIds,
      mutedUserIds,
      blockedUsers: blockedUserIds
        .map((id) => found.get(id))
        .filter((profile): profile is UserProfile => Boolean(profile)),
      mutedUsers: mutedUserIds
        .map((id) => found.get(id))
        .filter((profile): profile is UserProfile => Boolean(profile)),
    };
  }

  async function fileReport(input: {
    reporterId: string;
    targetType: 'post' | 'user';
    targetPostId?: string;
    targetUserId: string;
    reason: Report['reason'];
    detail?: string;
  }): Promise<Report> {
    // Reports are write-only for clients: no .select() after insert.
    const { error } = await db.from('reports').insert({
      reporter_id: input.reporterId,
      target_type: input.targetType,
      target_post_id: input.targetPostId ?? null,
      target_user_id: input.targetUserId,
      reason: input.reason,
      detail: input.detail?.trim() ? input.detail.trim() : null,
    });
    // 23505 = duplicate open report; treat as already filed.
    if (error && error.code !== '23505') throw error;
    return {
      id: '',
      reporterId: input.reporterId,
      targetType: input.targetType,
      targetPostId: input.targetPostId,
      targetUserId: input.targetUserId,
      reason: input.reason,
      detail: input.detail,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
  }

  const safety: DataRepositories['safety'] = {
    getSafetyState: (viewerId) => loadSafetyState(viewerId),

    async reportPost(reporterId, postId, reason, detail) {
      const post = await fetchPostById(ctx, postId, reporterId);
      if (!post) throw new Error('Post not found');
      return fileReport({
        reporterId,
        targetType: 'post',
        targetPostId: postId,
        targetUserId: post.authorId,
        reason,
        detail,
      });
    },

    reportUser: (reporterId, targetUserId, reason, detail) =>
      fileReport({ reporterId, targetType: 'user', targetUserId, reason, detail }),

    async reportLibepediaPage(reporterId, pageId, reason, detail) {
      const page = await fetchLibepediaPageRowById(pageId);
      if (!page) throw new Error(LIBEPEDIA_ERROR.notFound);
      // Write-only like reports: insert without .select().
      const { error } = await db.from('libepedia_reports').insert({
        reporter_id: reporterId,
        page_id: pageId,
        reason,
        detail: detail?.trim() ? detail.trim() : null,
      });
      // 23505 = duplicate open report; treat as already filed.
      if (error && error.code !== '23505') throw error;
      return {
        id: '',
        reporterId,
        targetType: 'libepedia' as const,
        targetLibepediaPageId: pageId,
        targetUserId: page.created_by_profile_id ?? '',
        reason,
        detail,
        status: 'open' as const,
        createdAt: new Date().toISOString(),
      };
    },

    async blockUser(viewerId, targetUserId) {
      const { error } = await db
        .from('blocks')
        .insert({ blocker_id: viewerId, blocked_id: targetUserId });
      if (error && error.code !== '23505') throw error;
      return loadSafetyState(viewerId);
    },

    async unblockUser(viewerId, targetUserId) {
      const { error } = await db
        .from('blocks')
        .delete()
        .eq('blocker_id', viewerId)
        .eq('blocked_id', targetUserId);
      if (error) throw error;
      return loadSafetyState(viewerId);
    },

    async muteUser(viewerId, targetUserId) {
      const { error } = await db
        .from('mutes')
        .insert({ muter_id: viewerId, muted_id: targetUserId });
      if (error && error.code !== '23505') throw error;
      return loadSafetyState(viewerId);
    },

    async unmuteUser(viewerId, targetUserId) {
      const { error } = await db
        .from('mutes')
        .delete()
        .eq('muter_id', viewerId)
        .eq('muted_id', targetUserId);
      if (error) throw error;
      return loadSafetyState(viewerId);
    },
  };


  // LibePedia reads are plain SELECTs (RLS: any signed-in profile).
  // Writes go exclusively through SECURITY DEFINER RPCs that re-check
  // ownership, profile mode and protection level, append an immutable
  // revision and move the current-revision pointer atomically; clients
  // have no INSERT/UPDATE/DELETE grant on either table.
  async function fetchCurrentRevisions(
    pageRows: LibepediaPageRow[]
  ): Promise<Map<string, LibepediaRevisionRow>> {
    const revisionIds = pageRows
      .map((row) => row.current_revision_id)
      .filter((id): id is string => Boolean(id));
    const byId = new Map<string, LibepediaRevisionRow>();
    if (revisionIds.length === 0) return byId;
    const { data, error } = await db
      .from('libepedia_revisions')
      .select(LIBEPEDIA_REVISION_COLUMNS)
      .in('id', revisionIds);
    if (error) throw error;
    for (const row of (data ?? []) as LibepediaRevisionRow[]) byId.set(row.id, row);
    return byId;
  }

  async function hydrateLibepediaSummaries(
    pageRows: LibepediaPageRow[]
  ): Promise<LibepediaPageSummary[]> {
    if (pageRows.length === 0) return [];
    const revisions = await fetchCurrentRevisions(pageRows);
    const editorIds = Array.from(revisions.values())
      .map((revision) => revision.editor_profile_id)
      .filter((id): id is string => Boolean(id));
    const editors = await fetchProfilesByIds(ctx, editorIds);
    return pageRows.map((row) => {
      const current = row.current_revision_id
        ? revisions.get(row.current_revision_id)
        : undefined;
      return {
        id: row.id,
        title: row.title,
        summary: row.summary,
        currentRevisionNumber: current?.revision_number ?? 0,
        protectionLevel: mapProtectionLevel(row.protection_level),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        lastEditor: current?.editor_profile_id
          ? editors.get(current.editor_profile_id)
          : undefined,
      };
    });
  }

  async function hydrateLibepediaPage(
    row: LibepediaPageRow
  ): Promise<LibepediaPage> {
    const [summary] = await hydrateLibepediaSummaries([row]);
    let body = '';
    if (row.current_revision_id) {
      const { data, error } = await db
        .from('libepedia_revisions')
        .select('body')
        .eq('id', row.current_revision_id)
        .maybeSingle();
      if (error) throw error;
      body = (data as { body: string } | null)?.body ?? '';
    }
    const creators = row.created_by_profile_id
      ? await fetchProfilesByIds(ctx, [row.created_by_profile_id])
      : new Map<string, UserProfile>();
    return {
      ...summary,
      body,
      createdBy: row.created_by_profile_id
        ? creators.get(row.created_by_profile_id)
        : undefined,
    };
  }

  async function fetchLibepediaPageRowById(
    pageId: string
  ): Promise<LibepediaPageRow | null> {
    const { data, error } = await db
      .from('libepedia_pages')
      .select(LIBEPEDIA_PAGE_COLUMNS)
      .eq('id', pageId)
      .maybeSingle();
    if (error) throw error;
    return (data as LibepediaPageRow | null) ?? null;
  }

  const libepedia: DataRepositories['libepedia'] = {
    async listRecentPages(limit = 50) {
      const { data, error } = await db
        .from('libepedia_pages')
        .select(LIBEPEDIA_PAGE_COLUMNS)
        .order('updated_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return hydrateLibepediaSummaries((data ?? []) as LibepediaPageRow[]);
    },

    async searchPages(query) {
      // Strip PostgREST filter syntax characters from the term so the
      // .or() filter cannot be reshaped by user input.
      const term = escapeLike(query.trim().replace(/[,()]/g, ' '));
      if (!term.trim()) return [];
      const { data, error } = await db
        .from('libepedia_pages')
        .select(LIBEPEDIA_PAGE_COLUMNS)
        .or(`title.ilike.%${term}%,summary.ilike.%${term}%`)
        .order('updated_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return hydrateLibepediaSummaries((data ?? []) as LibepediaPageRow[]);
    },

    async getPageByTitle(title) {
      const { data, error } = await db
        .from('libepedia_pages')
        .select(LIBEPEDIA_PAGE_COLUMNS)
        .eq('title_normalized', normalizeLibepediaTitle(title))
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return hydrateLibepediaPage(data as LibepediaPageRow);
    },

    async getPageById(pageId) {
      const row = await fetchLibepediaPageRowById(pageId);
      return row ? hydrateLibepediaPage(row) : null;
    },

    async checkTitlesExist(titles) {
      const normalized = Array.from(
        new Set(titles.map(normalizeLibepediaTitle).filter(Boolean))
      );
      if (normalized.length === 0) return [];
      const { data, error } = await db
        .from('libepedia_pages')
        .select('title_normalized')
        .in('title_normalized', normalized);
      if (error) throw error;
      return ((data ?? []) as { title_normalized: string }[]).map(
        (row) => row.title_normalized
      );
    },

    async createPage(editorId, input) {
      validateLibepediaDraft(input);
      const { data, error } = await db.rpc('libepedia_create_page', {
        editor: editorId,
        page_title: cleanLibepediaTitle(input.title),
        page_summary: input.summary,
        page_body: input.body,
        edit_summary: input.editSummary ?? '',
      });
      if (error) rethrowLibepediaError(error);
      const row = await fetchLibepediaPageRowById(data as string);
      if (!row) throw new Error(LIBEPEDIA_ERROR.notFound);
      return hydrateLibepediaPage(row);
    },

    async editPage(editorId, pageId, input) {
      validateLibepediaDraft(input);
      const { error } = await db.rpc('libepedia_edit_page', {
        editor: editorId,
        page: pageId,
        page_summary: input.summary,
        page_body: input.body,
        edit_summary: input.editSummary ?? '',
        expected_revision: input.expectedRevisionNumber,
      });
      if (error) rethrowLibepediaError(error);
      const row = await fetchLibepediaPageRowById(pageId);
      if (!row) throw new Error(LIBEPEDIA_ERROR.notFound);
      return hydrateLibepediaPage(row);
    },

    async getRevisions(pageId) {
      const { data, error } = await db
        .from('libepedia_revisions')
        .select(LIBEPEDIA_REVISION_COLUMNS)
        .eq('page_id', pageId)
        .order('revision_number', { ascending: false })
        .limit(200);
      if (error) throw error;
      const rows = (data ?? []) as LibepediaRevisionRow[];
      const editors = await fetchProfilesByIds(
        ctx,
        rows
          .map((row) => row.editor_profile_id)
          .filter((id): id is string => Boolean(id))
      );
      return rows.map((row) => ({
        id: row.id,
        pageId: row.page_id,
        revisionNumber: row.revision_number,
        editor: row.editor_profile_id
          ? editors.get(row.editor_profile_id)
          : undefined,
        editSummary: row.edit_summary,
        summary: row.summary_snapshot,
        body: row.body,
        createdAt: row.created_at,
      }));
    },

    async revertToRevision(
      editorId,
      pageId,
      revisionNumber,
      expectedRevisionNumber,
      editSummary
    ) {
      validateLibepediaDraft({ summary: '', body: '', editSummary });
      const { error } = await db.rpc('libepedia_revert_page', {
        editor: editorId,
        page: pageId,
        target_revision: revisionNumber,
        expected_revision: expectedRevisionNumber,
        edit_summary: editSummary,
      });
      if (error) rethrowLibepediaError(error);
      const row = await fetchLibepediaPageRowById(pageId);
      if (!row) throw new Error(LIBEPEDIA_ERROR.notFound);
      return hydrateLibepediaPage(row);
    },
  };

  return {
    mode: 'supabase',
    feed,
    articles,
    profiles,
    accounts,
    notifications,
    messages,
    discovery,
    videos,
    fanClubs,
    safety,
    libepedia,
  };
}
