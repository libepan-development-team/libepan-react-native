import type {
  Article,
  ArticleStatus,
  NotificationItem,
  NotificationType,
  Post,
  PostMedia,
  ProfileMode,
  UserProfile,
} from '@/types/sns';
import { isModerationStatus } from '@/utils/moderation';
import { isProfileMode } from '@/utils/profileMode';

import type { DataRepositories } from './types';

/**
 * Minimal structural subset of @supabase/supabase-js client.
 * Allows compiling and evolving the Supabase adapter without installing the SDK yet.
 */
export interface SupabaseQueryResult<T> {
  data: T | null;
  error: { message: string } | null;
}

export interface SupabaseClientLike {
  from: (table: string) => unknown;
  auth: {
    getUser: () => Promise<{ data: { user: { id: string } | null }; error: unknown }>;
  };
}

/** Row shapes matching `src/services/supabase/schema.sql`. */
export interface AccountRow {
  id: string;
  libepan_id: string;
  email: string;
  created_at: string;
}

export interface ProfileRow {
  id: string;
  /** Owning account (one person = one account, up to 5 profiles). */
  account_id?: string | null;
  handle: string;
  display_name: string;
  bio: string;
  link_url?: string | null;
  avatar_color: string;
  avatar_url: string | null;
  banner_color: string;
  banner_url: string | null;
  verified: boolean;
  is_private?: boolean;
  profile_mode?: ProfileMode | string | null;
  /** Operator moderation: 'active' | 'suspended' | 'banned'. */
  moderation_status?: string | null;
  followers_count: number;
  following_count: number;
  posts_count: number;
  interests: string[];
  created_at: string;
}

export interface PostMediaRow {
  id: string;
  accent_start: string;
  accent_end: string;
  caption: string;
  aspect_ratio: number;
  alt_text: string;
  url: string | null;
}

export interface PostRow {
  id: string;
  author_id: string;
  author: ProfileRow;
  content: string;
  reply_to_post_id: string | null;
  repost_of_post_id: string | null;
  media: PostMediaRow[] | null;
  hashtags: string[] | null;
  mentions: string[] | null;
  topics: string[] | null;
  language: string;
  replies_count: number;
  reposts_count: number;
  likes_count: number;
  bookmarks_count: number;
  views_count: number;
  created_at: string;
  edited_at?: string | null;
  edit_history?: { content: string; created_at: string }[] | null;
  pinned?: boolean;
  viewer_liked?: boolean;
  viewer_reposted?: boolean;
  viewer_bookmarked?: boolean;
}

export interface NotificationRow {
  id: string;
  type: NotificationType;
  actor: ProfileRow;
  post: PostRow | null;
  read: boolean;
  created_at: string;
}

export function mapProfileRow(row: ProfileRow, isFollowing = false): UserProfile {
  const profileMode: ProfileMode = isProfileMode(row.profile_mode)
    ? row.profile_mode
    : row.is_private
      ? 'private'
      : 'public';
  return {
    id: row.id,
    accountId: row.account_id ?? undefined,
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
    isFollowing,
    interests: row.interests ?? [],
  };
}

export function mapPostMediaRow(row: PostMediaRow): PostMedia {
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

export function mapPostRow(row: PostRow, isFollowingAuthor = false): Post {
  return {
    id: row.id,
    authorId: row.author_id,
    author: mapProfileRow(row.author, isFollowingAuthor),
    content: row.content,
    createdAt: row.created_at,
    editedAt: row.edited_at ?? undefined,
    editHistory: row.edit_history?.length
      ? row.edit_history.map((version) => ({
          content: version.content,
          createdAt: version.created_at,
        }))
      : undefined,
    pinned: Boolean(row.pinned),
    replyToPostId: row.reply_to_post_id ?? undefined,
    repostOfPostId: row.repost_of_post_id ?? undefined,
    media: (row.media ?? []).map(mapPostMediaRow),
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
      liked: Boolean(row.viewer_liked),
      reposted: Boolean(row.viewer_reposted),
      bookmarked: Boolean(row.viewer_bookmarked),
    },
  };
}

export function mapNotificationRow(row: NotificationRow): NotificationItem {
  return {
    id: row.id,
    type: row.type,
    actor: mapProfileRow(row.actor),
    post: row.post ? mapPostRow(row.post) : undefined,
    createdAt: row.created_at,
    read: row.read,
  };
}

function notConfigured(method: string): never {
  throw new Error(
    `Supabase repository method "${method}" is not wired yet. ` +
      'Install @supabase/supabase-js, apply src/services/supabase/schema.sql, ' +
      'and bind your client inside createSupabaseRepositories().'
  );
}

/**
 * Placeholder adapter for future Supabase integration.
 * Replace each method with `supabase.from(...).select/insert/delete` calls using the mappers above.
 */
export function createSupabaseRepositories(_client: SupabaseClientLike | null): DataRepositories {
  return {
    mode: 'supabase',
    feed: {
      getCandidatePosts: async () => notConfigured('feed.getCandidatePosts'),
      getPostById: async () => notConfigured('feed.getPostById'),
      getReplies: async () => notConfigured('feed.getReplies'),
      getPostsByAuthor: async () => notConfigured('feed.getPostsByAuthor'),
      getLikedPostsByUser: async () => notConfigured('feed.getLikedPostsByUser'),
      createPost: async () => notConfigured('feed.createPost'),
      updatePost: async () => notConfigured('feed.updatePost'),
      deletePost: async () => notConfigured('feed.deletePost'),
      setPinnedPost: async () => notConfigured('feed.setPinnedPost'),
      toggleLike: async () => notConfigured('feed.toggleLike'),
      toggleRepost: async () => notConfigured('feed.toggleRepost'),
      toggleBookmark: async () => notConfigured('feed.toggleBookmark'),
      voteOnPoll: async () => notConfigured('feed.voteOnPoll'),
      searchPosts: async () => notConfigured('feed.searchPosts'),
      recordEngagement: async () => notConfigured('feed.recordEngagement'),
    },
    articles: {
      getPublishedArticles: async () => notConfigured('articles.getPublishedArticles'),
      getArticlesByAuthor: async () => notConfigured('articles.getArticlesByAuthor'),
      getArticleById: async () => notConfigured('articles.getArticleById'),
      saveArticle: async () => notConfigured('articles.saveArticle'),
      deleteArticle: async () => notConfigured('articles.deleteArticle'),
      toggleLike: async () => notConfigured('articles.toggleLike'),
      toggleRepost: async () => notConfigured('articles.toggleRepost'),
      toggleBookmark: async () => notConfigured('articles.toggleBookmark'),
      searchArticles: async () => notConfigured('articles.searchArticles'),
    },
    profiles: {
      getCurrentUser: async () => notConfigured('profiles.getCurrentUser'),
      updateCurrentUser: async () => notConfigured('profiles.updateCurrentUser'),
      getProfileById: async () => notConfigured('profiles.getProfileById'),
      getSuggestedUsers: async () => notConfigured('profiles.getSuggestedUsers'),
      toggleFollow: async () => notConfigured('profiles.toggleFollow'),
      getFollowing: async () => notConfigured('profiles.getFollowing'),
      getFollowers: async () => notConfigured('profiles.getFollowers'),
      searchUsers: async () => notConfigured('profiles.searchUsers'),
    },
    accounts: {
      getAccount: async () => notConfigured('accounts.getAccount'),
      switchProfile: async () => notConfigured('accounts.switchProfile'),
      createProfile: async () => notConfigured('accounts.createProfile'),
      deleteProfile: async () => notConfigured('accounts.deleteProfile'),
    },
    notifications: {
      getNotifications: async () => notConfigured('notifications.getNotifications'),
      markAllRead: async () => notConfigured('notifications.markAllRead'),
    },
    messages: {
      getConversations: async () => notConfigured('messages.getConversations'),
      getOrCreateConversation: async () =>
        notConfigured('messages.getOrCreateConversation'),
      getMessages: async () => notConfigured('messages.getMessages'),
      sendMessage: async () => notConfigured('messages.sendMessage'),
      markConversationRead: async () => notConfigured('messages.markConversationRead'),
    },
    discovery: {
      getTrends: async () => notConfigured('discovery.getTrends'),
    },
    videos: {
      getVideos: async () => notConfigured('videos.getVideos'),
      toggleLike: async () => notConfigured('videos.toggleLike'),
      toggleSave: async () => notConfigured('videos.toggleSave'),
    },
    fanClubs: {
      getFanClubs: async () => notConfigured('fanClubs.getFanClubs'),
      searchFanClubs: async () => notConfigured('fanClubs.searchFanClubs'),
      createFanClub: async () => notConfigured('fanClubs.createFanClub'),
      toggleMembership: async () => notConfigured('fanClubs.toggleMembership'),
      getFanClubPosts: async () => notConfigured('fanClubs.getFanClubPosts'),
      createFanClubPost: async () => notConfigured('fanClubs.createFanClubPost'),
      toggleFanClubPostLike: async () => notConfigured('fanClubs.toggleFanClubPostLike'),
      getFanClubPostComments: async () => notConfigured('fanClubs.getFanClubPostComments'),
      createFanClubPostComment: async () =>
        notConfigured('fanClubs.createFanClubPostComment'),
      deleteFanClubPostComment: async () =>
        notConfigured('fanClubs.deleteFanClubPostComment'),
    },
    safety: {
      getSafetyState: async () => notConfigured('safety.getSafetyState'),
      reportPost: async () => notConfigured('safety.reportPost'),
      reportUser: async () => notConfigured('safety.reportUser'),
      blockUser: async () => notConfigured('safety.blockUser'),
      unblockUser: async () => notConfigured('safety.unblockUser'),
      muteUser: async () => notConfigured('safety.muteUser'),
      unmuteUser: async () => notConfigured('safety.unmuteUser'),
    },
  };
}

export interface ArticleRow {
  id: string;
  author_id: string;
  author: ProfileRow;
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
  viewer_liked?: boolean;
  viewer_reposted?: boolean;
  viewer_bookmarked?: boolean;
}

export function mapArticleRow(row: ArticleRow, isFollowingAuthor = false): Article {
  return {
    id: row.id,
    authorId: row.author_id,
    author: mapProfileRow(row.author, isFollowingAuthor),
    title: row.title,
    subtitle: row.subtitle,
    body: row.body,
    coverColors: [row.cover_start, row.cover_end],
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
      liked: Boolean(row.viewer_liked),
      reposted: Boolean(row.viewer_reposted),
      bookmarked: Boolean(row.viewer_bookmarked),
    },
  };
}
