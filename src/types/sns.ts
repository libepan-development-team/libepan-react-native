export type FeedMode = 'for_you' | 'following';

export type HomeTab = FeedMode | 'videos' | 'articles';

export type ArticleStatus = 'draft' | 'published';

export interface ArticleCoverTheme {
  id: string;
  label: string;
  colors: [string, string];
}

export interface Article {
  id: string;
  authorId: string;
  author: UserProfile;
  title: string;
  subtitle: string;
  /** Markdown-lite body supporting headings, quotes, lists, code blocks, and dividers. */
  body: string;
  coverColors: [string, string];
  coverImageUrl?: string;
  tags: string[];
  readingMinutes: number;
  status: ArticleStatus;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  stats: PostStats;
  viewerState: PostViewerState;
}

export interface SaveArticleInput {
  id?: string;
  title: string;
  subtitle: string;
  body: string;
  coverColors: [string, string];
  /** Optional cover image. Local URI before upload, public URL after.
   *  null clears it; undefined keeps the existing value on update. */
  coverImageUrl?: string | null;
  tags: string[];
  status: ArticleStatus;
  /** When publishing, optionally share an embedded preview post to the timeline. */
  shareToTimeline?: boolean;
}

/**
 * One person = one Libepan account. The account (identified by its
 * Libepan ID) owns up to {@link MAX_PROFILES_PER_ACCOUNT} profiles, and
 * everything social (posts, follows, fan clubs, notifications) belongs
 * to a profile, not to the account. This mirrors the production model
 * (auth identity -> profiles) while still running on mock data.
 */
export interface LibepanAccount {
  id: string;
  /** Public, stable identifier for the account (not a profile handle). */
  libepanId: string;
  email: string;
  createdAt: string;
}

/** Hard cap on profiles under one Libepan ID. */
export const MAX_PROFILES_PER_ACCOUNT = 5;

/**
 * Profile visibility / role, chosen per profile:
 * - private: only approved followers see posts, media and lists
 * - public: anyone can see the profile and its posts
 * - creator: public, plus the Creator Hub tab with detailed insights
 */
export type ProfileMode = 'private' | 'public' | 'creator';

/**
 * Operator moderation state of a profile, set from the management console:
 * - active: normal account
 * - suspended: temporarily suspended; content is hidden everywhere and the
 *   profile shows a suspension notice instead of posts
 * - banned: permanently removed; same display treatment as suspended
 */
export type ModerationStatus = 'active' | 'suspended' | 'banned';

/** Why a post or account was reported to the operators. */
export type ReportReason =
  | 'spam'
  | 'harassment'
  | 'hate'
  | 'violence'
  | 'sexual'
  | 'misinformation'
  | 'impersonation'
  | 'other';

export type ReportTargetType = 'post' | 'user' | 'libepedia';

/** Operator-side lifecycle of a report (reviewed in the management console). */
export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

/** A report filed by a profile against a post or another profile. */
export interface Report {
  id: string;
  reporterId: string;
  targetType: ReportTargetType;
  /** Set when targetType is 'post'. */
  targetPostId?: string;
  /** Set when targetType is 'libepedia'. */
  targetLibepediaPageId?: string;
  /** Author of the reported post, or the reported profile itself. */
  targetUserId: string;
  reason: ReportReason;
  detail?: string;
  status: ReportStatus;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  /** Owning account; set for the signed-in person's own profiles. */
  accountId?: string;
  handle: string;
  displayName: string;
  bio: string;
  /** Optional website shown on the profile (normalized http/https URL). */
  linkUrl?: string;
  avatarColor: string;
  avatarUrl?: string;
  bannerColor: string;
  bannerUrl?: string;
  verified: boolean;
  /**
   * Private (locked) account: only approved followers see posts/media/lists.
   * Kept in sync with profileMode (true exactly when mode is 'private');
   * resolve via resolveProfileMode() instead of reading this directly.
   */
  isPrivate?: boolean;
  /** Visibility/role of this profile; absent on legacy rows (derive from isPrivate). */
  profileMode?: ProfileMode;
  /** Operator moderation state; absent means 'active'. */
  moderationStatus?: ModerationStatus;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  joinedAt: string;
  isFollowing?: boolean;
  /** Viewer has a pending follow request to this (private) account. */
  followRequestPending?: boolean;
  /** Topic tags representing user's primary posting/reading interests. */
  interests: string[];
}

export interface PostMedia {
  id: string;
  type: 'image';
  /** Optional remote or local image URL. Falls back to styled card when absent. */
  url?: string;
  accentColors: [string, string];
  caption: string;
  aspectRatio: number;
  altText: string;
}

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export interface PostPoll {
  options: PollOption[];
  /** ISO timestamp when voting closes. */
  endsAt: string;
  /** Option the viewer voted for; undefined until they vote (votes are final, like X). */
  viewerChoiceId?: string;
}

export interface CreatePollInput {
  /** 2–4 non-empty option labels. */
  options: string[];
  durationHours: number;
}

export interface PostStats {
  replies: number;
  reposts: number;
  likes: number;
  bookmarks: number;
  views: number;
}

export interface PostViewerState {
  liked: boolean;
  reposted: boolean;
  bookmarked: boolean;
}

/** Who may reply to a post (chosen in the composer, X-style). */
export type ReplyScope = 'everyone' | 'following' | 'verified';

/** One superseded version of a post, kept so readers can see what changed. */
export interface PostEditVersion {
  content: string;
  /** When this version became the visible one (post time, or the edit that created it). */
  createdAt: string;
}

export interface Post {
  id: string;
  authorId: string;
  author: UserProfile;
  content: string;
  createdAt: string;
  /** Set when the author edits the post after publishing. */
  editedAt?: string;
  /** Prior versions, oldest first. Absent when never edited (or history unavailable). */
  editHistory?: PostEditVersion[];
  /** Pinned to the top of the author's profile (one per author). */
  pinned?: boolean;
  replyToPostId?: string;
  repostOfPostId?: string;
  repostedBy?: UserProfile;
  quoteOfPostId?: string;
  quote?: Post;
  articleId?: string;
  article?: Article;
  poll?: PostPoll;
  /** Reply restriction; absent means everyone can reply. */
  replyScope?: ReplyScope;
  media: PostMedia[];
  hashtags: string[];
  mentions: string[];
  topics: string[];
  language: string;
  stats: PostStats;
  viewerState: PostViewerState;
}

export type NotificationType = 'like' | 'repost' | 'reply' | 'follow' | 'mention';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  actor: UserProfile;
  post?: Post;
  createdAt: string;
  read: boolean;
}

/** One direct message inside a 1:1 conversation. */
export interface DirectMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  createdAt: string;
}

/**
 * A 1:1 direct-message conversation, presented from the viewer's side:
 * `participant` is the other person, `unreadCount` counts their messages
 * the viewer has not read yet, and `participantLastReadAt` (when set)
 * drives the read receipt under the viewer's latest message.
 */
export interface Conversation {
  id: string;
  participant: UserProfile;
  lastMessage: DirectMessage | null;
  unreadCount: number;
  participantLastReadAt?: string;
  updatedAt: string;
}

export interface TrendTopic {
  id: string;
  category: string;
  topic: string;
  /** Hashtag name (no `#`) when this trend links to a hashtag page. */
  tag?: string;
  postCount: number;
  velocityScore: number;
}

export type EngagementActionType = 'like' | 'repost' | 'reply' | 'bookmark' | 'follow' | 'view';

export interface EngagementEvent {
  id: string;
  postId?: string;
  authorId: string;
  type: EngagementActionType;
  topics: string[];
  timestamp: number;
}

export interface UpdateProfileInput {
  displayName: string;
  handle: string;
  bio: string;
  /** Normalized http/https URL; null/empty clears it, undefined keeps current. */
  linkUrl?: string | null;
  /** Optional: undefined keeps the current color (color picking was removed from the UI). */
  avatarColor?: string;
  bannerColor?: string;
  /** Local/remote image URI; null clears back to the color avatar, undefined keeps current. */
  avatarUrl?: string | null;
  /** Local/remote image URI; null clears back to the color banner, undefined keeps current. */
  bannerUrl?: string | null;
  /** Private-account toggle; undefined keeps the current setting. Prefer profileMode. */
  isPrivate?: boolean;
  /** Profile visibility/role; undefined keeps the current mode. */
  profileMode?: ProfileMode;
}

/** Input for creating another profile under the signed-in account. */
export interface CreateProfileInput {
  displayName: string;
  handle: string;
  bio: string;
  /** Normalized http/https URL, when provided. */
  linkUrl?: string;
  /** Optional: a monochrome default is used when omitted. */
  avatarColor?: string;
  bannerColor?: string;
  avatarUrl?: string;
  bannerUrl?: string;
  isPrivate?: boolean;
  profileMode?: ProfileMode;
}

export interface CreatePostInput {
  content: string;
  replyToPostId?: string;
  quoteOfPostId?: string;
  articleId?: string;
  topics?: string[];
  media?: PostMedia[];
  poll?: CreatePollInput;
  replyScope?: ReplyScope;
}

export interface RankedPost {
  post: Post;
  score: number;
}


export type VideoCategory = 'テクノロジー' | 'デザイン' | '音楽' | 'ゲーム' | '日常';

export interface VideoStats {
  views: number;
  likes: number;
  comments: number;
}

export interface VideoViewerState {
  liked: boolean;
  saved: boolean;
}

export interface VideoPost {
  id: string;
  authorId: string;
  author: UserProfile;
  title: string;
  description: string;
  /** Gradient placeholder colors for the thumbnail (no external image dependency). */
  accentColors: [string, string];
  durationSec: number;
  videoUrl: string;
  stats: VideoStats;
  viewerState: VideoViewerState;
  createdAt: string;
  tags: string[];
  category: VideoCategory;
}

/** Fan club categories (Weverse-style communities around a creator). */
export type FanClubCategory = 'music' | 'creator' | 'tech' | 'lifestyle' | 'game' | 'other';

export interface FanClub {
  id: string;
  name: string;
  description: string;
  /** Gradient cover placeholder colors (used when coverImageUrl is absent). */
  coverColors: [string, string];
  coverImageUrl?: string;
  /** Color of the round club icon shown over the cover. */
  iconColor: string;
  ownerId: string;
  owner: UserProfile;
  memberCount: number;
  /** Number of members-only posts, shown in the non-member preview. */
  postCount: number;
  category: FanClubCategory;
  createdAt: string;
  /** Whether the viewer is a member (owners are always members). */
  isMember: boolean;
  isOwner: boolean;
  /**
   * Placeholder for a future paid-membership tier. Subscriptions are not
   * offered yet, so this is always disabled and never shown in the UI.
   */
  subscription?: { enabled: false };
}

export interface CreateFanClubInput {
  name: string;
  description: string;
  coverColors: [string, string];
  /** Optional cover image (local URI before upload, public URL after). */
  coverImageUrl?: string | null;
  iconColor: string;
  category: FanClubCategory;
}

/** Kinds of members-only content shared inside a fan club. */
export type FanClubPostKind = 'text' | 'image' | 'video' | 'article';

export interface FanClubPost {
  id: string;
  clubId: string;
  authorId: string;
  author: UserProfile;
  kind: FanClubPostKind;
  content: string;
  createdAt: string;
  /** Image posts: picked image URI, or gradient placeholder colors. */
  imageUrl?: string;
  imageColors?: [string, string];
  /** Video posts link an existing video; article posts link an existing article. */
  videoId?: string;
  video?: VideoPost;
  articleId?: string;
  article?: Article;
  stats: { likes: number; comments: number };
  viewerState: { liked: boolean };
}

export interface CreateFanClubPostInput {
  kind: FanClubPostKind;
  content: string;
  imageUrl?: string;
  videoId?: string;
  articleId?: string;
}

/**
 * A comment on a members-only fan club post. Only the club owner can create
 * posts; every member (owner included) can comment on them.
 */
export interface FanClubPostComment {
  id: string;
  postId: string;
  clubId: string;
  authorId: string;
  author: UserProfile;
  content: string;
  createdAt: string;
}

/**
 * LibePedia: the collaboratively edited encyclopedia inside Libepan
 * (Wikipedia-style). Anyone signed in can read; public/creator profiles
 * can create and edit pages. Every edit appends an immutable revision,
 * so the full history (who changed what, when, and why) stays public —
 * transparency is the point. Content is published under CC BY-SA 4.0.
 */
export type LibepediaProtectionLevel = 'none' | 'semi' | 'full';

export interface LibepediaPageSummary {
  id: string;
  title: string;
  /** Lead paragraph shown in lists and at the top of the page. */
  summary: string;
  currentRevisionNumber: number;
  protectionLevel: LibepediaProtectionLevel;
  createdAt: string;
  updatedAt: string;
  /** Editor of the current revision; absent if that profile was deleted. */
  lastEditor?: UserProfile;
}

export interface LibepediaPage extends LibepediaPageSummary {
  /** Markdown body of the current revision. */
  body: string;
  /** Creator profile; absent if that profile was deleted. */
  createdBy?: UserProfile;
}

/** One immutable version of a LibePedia page. Revisions are never edited
 *  or deleted; reverting copies an old revision into a new one. */
export interface LibepediaRevision {
  id: string;
  pageId: string;
  revisionNumber: number;
  /** Absent if the editor profile was deleted (attribution is kept as
   *  long as the profile exists). */
  editor?: UserProfile;
  editSummary: string;
  summary: string;
  body: string;
  createdAt: string;
}

export interface CreateLibepediaPageInput {
  title: string;
  summary: string;
  body: string;
  editSummary?: string;
}

export interface EditLibepediaPageInput {
  summary: string;
  body: string;
  editSummary?: string;
  /** Revision the editor started from; the save is rejected as a
   *  conflict when the page has moved past it (optimistic locking). */
  expectedRevisionNumber: number;
}
