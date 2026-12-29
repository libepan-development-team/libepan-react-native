export type FeedMode = 'for_you' | 'following';

export type HomeTab = FeedMode | 'articles';

export type RankingPresetId = 'balanced' | 'latest' | 'trending' | 'discovery';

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
  tags: string[];
  status: ArticleStatus;
  /** When publishing, optionally share an embedded preview post to the timeline. */
  shareToTimeline?: boolean;
}

export interface UserProfile {
  id: string;
  handle: string;
  displayName: string;
  bio: string;
  avatarColor: string;
  avatarUrl?: string;
  bannerColor: string;
  verified: boolean;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  joinedAt: string;
  isFollowing?: boolean;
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

export interface Post {
  id: string;
  authorId: string;
  author: UserProfile;
  content: string;
  createdAt: string;
  replyToPostId?: string;
  repostOfPostId?: string;
  repostedBy?: UserProfile;
  articleId?: string;
  article?: Article;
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

export interface TrendTopic {
  id: string;
  category: string;
  topic: string;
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

export interface CreatePostInput {
  content: string;
  replyToPostId?: string;
  articleId?: string;
  topics?: string[];
  media?: PostMedia[];
}

export interface AlgorithmWeights {
  /** Weight for log-scaled engagement score (replies, reposts, bookmarks, likes). */
  engagement: number;
  /** Half-life in hours for exponential recency decay. */
  halfLifeHours: number;
  /** Weight for recency freshness bonus. */
  recency: number;
  /** Weight for relationship affinity (following + interaction history). */
  affinity: number;
  /** Weight for topic / interest overlap with the viewer. */
  topicMatch: number;
  /** Bonus for posts containing rich media attachments. */
  mediaBonus: number;
  /** Decay factor applied per repeat occurrence of the same author in the feed (0-1). */
  diversityPenalty: number;
  /** Multiplier applied to out-of-network posts in the For You feed (0-1). */
  outOfNetworkFactor: number;
}

export interface ScoreBreakdown {
  engagement: number;
  recency: number;
  affinity: number;
  topicMatch: number;
  mediaBonus: number;
  rawScore: number;
  decayMultiplier: number;
  diversityMultiplier: number;
  finalScore: number;
}

export type RankReasonCode =
  | 'following'
  | 'fresh'
  | 'trending'
  | 'high_conversation'
  | 'interest_match'
  | 'media'
  | 'article'
  | 'self';

export interface RankedPost {
  post: Post;
  score: number;
  breakdown: ScoreBreakdown;
  reasons: RankReasonCode[];
}

export interface UserSignalContext {
  currentUserId: string;
  followingIds: ReadonlySet<string>;
  /** Explicit and inferred topic affinity weights (0..1+). */
  interestWeights: Readonly<Record<string, number>>;
  /** Author affinity accumulated from likes/reposts/replies/follows. */
  authorAffinity: Readonly<Record<string, number>>;
  viewedPostIds?: ReadonlySet<string>;
  nowMs?: number;
}

export interface RankingPreset {
  id: RankingPresetId;
  label: string;
  description: string;
  weights: AlgorithmWeights;
}
