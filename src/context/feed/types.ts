import type { BookmarkFolder } from '@/utils/bookmarkFolders';
import type { HashtagStat } from '@/utils/hashtag';
import type {
  Article,
  Conversation,
  CreateFanClubInput,
  CreateFanClubPostInput,
  CreatePostInput,
  CreateProfileInput,
  DirectMessage,
  FanClub,
  FanClubPost,
  FanClubPostComment,
  FeedMode,
  LibepanAccount,
  NotificationItem,
  Post,
  RankedPost,
  Report,
  ReportReason,
  SaveArticleInput,
  TrendTopic,
  UpdateProfileInput,
  UserProfile,
  VideoPost,
} from '@/types/sns';

/**
 * Public shape of the feed context. This is the contract consumed via
 * `useFeed()`; internal refactors must not change it.
 */
export interface FeedContextValue {
  dataSourceMode: 'mock' | 'supabase';
  isLoading: boolean;
  isRefreshing: boolean;
  /** The active profile (the account may own up to 5). */
  currentUser: UserProfile | null;
  /** The signed-in Libepan account (one person = one Libepan ID). */
  account: LibepanAccount | null;
  /** All profiles owned by the account, active one included. */
  ownProfiles: UserProfile[];
  /** Switch the active profile; the whole app re-loads as that profile. */
  switchProfile: (profileId: string) => Promise<UserProfile | null>;
  /** Create another profile (max 5); does not switch to it. */
  createProfile: (input: CreateProfileInput) => Promise<UserProfile | null>;
  /** Delete a profile (not the last one); resolves to the active profile. */
  deleteProfile: (profileId: string) => Promise<UserProfile | null>;
  suggestedUsers: UserProfile[];
  trends: TrendTopic[];
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  /** Direct-message inbox rows, newest activity first. */
  conversations: Conversation[];
  unreadMessagesCount: number;
  /** Open (or start) the 1:1 thread with a profile; marks it read. */
  loadMessageThread: (
    otherUserId: string
  ) => Promise<{ conversation: Conversation; messages: DirectMessage[] } | null>;
  sendDirectMessage: (otherUserId: string, content: string) => Promise<DirectMessage | null>;
  allPosts: Post[];
  publishedArticles: Article[];
  myArticles: Article[];
  videos: VideoPost[];
  fanClubs: FanClub[];
  /** Members-only posts by club id; only joined clubs are present. */
  fanClubPostsByClub: Record<string, FanClubPost[]>;
  feedMode: FeedMode;
  setFeedMode: (mode: FeedMode) => void;
  rankedFeed: RankedPost[];
  forYouFeed: RankedPost[];
  followingFeed: RankedPost[];
  followingIds: ReadonlySet<string>;
  authorAffinity: Readonly<Record<string, number>>;
  /** Record feed impressions for the active profile (seen-post demotion). */
  markPostsSeen: (posts: Post[]) => void;
  /** Re-fetch the snapshot; resolves false when it failed (old data kept). */
  refresh: () => Promise<boolean>;
  createPost: (input: CreatePostInput) => Promise<Post | null>;
  editPost: (postId: string, content: string) => Promise<Post | null>;
  /** Hides the post now, deletes it after the undo window; resolves to an undo function. */
  deletePost: (postId: string) => Promise<(() => void) | null>;
  togglePinPost: (postId: string) => Promise<void>;
  saveArticle: (input: SaveArticleInput) => Promise<Article | null>;
  deleteArticle: (articleId: string) => Promise<void>;
  toggleLike: (postId: string) => Promise<void>;
  toggleRepost: (postId: string) => Promise<void>;
  toggleBookmark: (postId: string) => Promise<void>;
  /** Bookmark folders (viewer-local organization of saved posts). */
  bookmarkFolders: BookmarkFolder[];
  /** postId -> folderId; absent means unfiled. */
  bookmarkFolderAssignments: Readonly<Record<string, string>>;
  createBookmarkFolder: (name: string) => BookmarkFolder | null;
  renameBookmarkFolder: (folderId: string, name: string) => void;
  /** Deletes the folder (bookmarks stay, unfiled); resolves to an undo fn. */
  deleteBookmarkFolder: (folderId: string) => () => void;
  setPostBookmarkFolder: (postId: string, folderId: string | null) => void;
  voteOnPoll: (postId: string, optionId: string) => Promise<void>;
  toggleArticleLike: (articleId: string) => Promise<void>;
  toggleArticleRepost: (articleId: string) => Promise<void>;
  toggleArticleBookmark: (articleId: string) => Promise<void>;
  toggleVideoLike: (videoId: string) => Promise<void>;
  toggleVideoSave: (videoId: string) => Promise<void>;
  getVideoById: (videoId: string) => VideoPost | null;
  createFanClub: (input: CreateFanClubInput) => Promise<FanClub | null>;
  toggleFanClubMembership: (clubId: string) => Promise<FanClub | null>;
  createFanClubPost: (
    clubId: string,
    input: CreateFanClubPostInput
  ) => Promise<FanClubPost | null>;
  toggleFanClubPostLike: (clubId: string, postId: string) => Promise<void>;
  getFanClubPostComments: (postId: string) => Promise<FanClubPostComment[]>;
  createFanClubPostComment: (
    clubId: string,
    postId: string,
    content: string
  ) => Promise<FanClubPostComment | null>;
  deleteFanClubPostComment: (
    clubId: string,
    postId: string,
    commentId: string
  ) => Promise<boolean>;
  getFanClubById: (clubId: string) => FanClub | null;
  searchFanClubs: (query: string) => FanClub[];
  pendingFollowIds: ReadonlySet<string>;
  loadProfile: (userId: string) => Promise<{ profile: UserProfile; posts: Post[] } | null>;
  loadConnections: (
    userId: string
  ) => Promise<{ profile: UserProfile; following: UserProfile[]; followers: UserProfile[] } | null>;
  updateProfile: (input: UpdateProfileInput) => Promise<UserProfile | null>;
  toggleFollow: (targetUserId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  getRepliesForPost: (postId: string) => Post[];
  getPostById: (postId: string) => Post | null;
  getArticleById: (articleId: string) => Article | null;
  exploreQuery: string;
  setExploreQuery: (query: string) => void;
  searchPosts: (query: string) => Post[];
  searchArticles: (query: string) => Article[];
  /** Hashtag usage aggregated from real posts/articles, ranked by momentum. */
  hashtagStats: HashtagStat[];
  /** Posts and published articles carrying the given hashtag (name or `#name`). */
  getHashtagFeed: (tag: string) => { posts: Post[]; articles: Article[] };
  /** Resolve an @handle to a known user, for mention links/completion. */
  findUserByHandle: (handle: string) => UserProfile | null;
  /** Current user + suggested users + authors seen in the feed. */
  knownUsers: UserProfile[];
  /** Profiles the active profile has blocked (per-profile state). */
  blockedUserIds: ReadonlySet<string>;
  /** Profiles the active profile has muted (per-profile state). */
  mutedUserIds: ReadonlySet<string>;
  /** Blocked profiles resolved for the settings list. */
  blockedUsers: UserProfile[];
  /** Muted profiles resolved for the settings list. */
  mutedUsers: UserProfile[];
  /** Report a post to the operators. */
  reportPost: (postId: string, reason: ReportReason, detail?: string) => Promise<Report | null>;
  /** Report a profile to the operators. */
  reportUser: (userId: string, reason: ReportReason, detail?: string) => Promise<Report | null>;
  /** Report a LibePedia page to the operators. */
  reportLibepediaPage: (pageId: string, reason: ReportReason, detail?: string) => Promise<Report | null>;
  /** Block a profile: severs follows both ways and hides their content. */
  blockUser: (userId: string) => Promise<void>;
  unblockUser: (userId: string) => Promise<void>;
  /** Mute a profile: hides their content without notifying them. */
  muteUser: (userId: string) => Promise<void>;
  unmuteUser: (userId: string) => Promise<void>;
}
