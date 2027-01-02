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
  CreateLibepediaPageInput,
  EditLibepediaPageInput,
  FanClubPostComment,
  EngagementEvent,
  LibepediaPage,
  LibepediaPageSummary,
  LibepediaRevision,
  FeedMode,
  LibepanAccount,
  NotificationItem,
  Post,
  Report,
  ReportReason,
  SaveArticleInput,
  TrendTopic,
  UpdateProfileInput,
  UserProfile,
  VideoPost,
} from '@/types/sns';

export interface FeedQueryOptions {
  mode: FeedMode;
  viewerId: string;
  limit?: number;
  cursor?: string | null;
}

export interface ToggleResult {
  active: boolean;
  count: number;
  /** Follow only: a request to a private account is now pending approval. */
  requested?: boolean;
}

export interface FeedRepository {
  getCandidatePosts(options: FeedQueryOptions): Promise<Post[]>;
  getPostById(postId: string): Promise<Post | null>;
  getReplies(postId: string): Promise<Post[]>;
  getPostsByAuthor(authorId: string): Promise<Post[]>;
  getLikedPostsByUser(userId: string): Promise<Post[]>;
  createPost(authorId: string, input: CreatePostInput): Promise<Post>;
  /** Edit own post content; re-derives hashtags/mentions, stamps editedAt, keeps prior version in editHistory. */
  updatePost(postId: string, authorId: string, content: string): Promise<Post>;
  /** Delete own post (and its reply subtree in the mock adapter). */
  deletePost(postId: string, authorId: string): Promise<void>;
  /** Pin/unpin own top-level post on the profile; pinning unpins the previous one. */
  setPinnedPost(postId: string, authorId: string, pinned: boolean): Promise<Post>;
  toggleLike(postId: string, userId: string): Promise<ToggleResult>;
  toggleRepost(postId: string, userId: string): Promise<ToggleResult>;
  toggleBookmark(postId: string, userId: string): Promise<ToggleResult>;
  /** Cast the viewer's (final) vote on a post's poll; no-op if already voted or ended. */
  voteOnPoll(postId: string, userId: string, optionId: string): Promise<Post>;
  searchPosts(query: string): Promise<Post[]>;
  recordEngagement(event: Omit<EngagementEvent, 'id' | 'timestamp'>): Promise<void>;
}

export interface ArticleRepository {
  getPublishedArticles(): Promise<Article[]>;
  getArticlesByAuthor(authorId: string, includeDrafts?: boolean): Promise<Article[]>;
  getArticleById(articleId: string): Promise<Article | null>;
  saveArticle(authorId: string, input: SaveArticleInput): Promise<Article>;
  deleteArticle(articleId: string, authorId: string): Promise<void>;
  toggleLike(articleId: string, userId: string): Promise<ToggleResult>;
  toggleRepost(articleId: string, userId: string): Promise<ToggleResult>;
  toggleBookmark(articleId: string, userId: string): Promise<ToggleResult>;
  searchArticles(query: string): Promise<Article[]>;
}

export interface ProfileRepository {
  getCurrentUser(): Promise<UserProfile>;
  updateCurrentUser(input: UpdateProfileInput): Promise<UserProfile>;
  getProfileById(userId: string): Promise<UserProfile | null>;
  getSuggestedUsers(viewerId: string): Promise<UserProfile[]>;
  toggleFollow(viewerId: string, targetUserId: string): Promise<ToggleResult>;
  getFollowing(userId: string): Promise<UserProfile[]>;
  getFollowers(userId: string): Promise<UserProfile[]>;
  searchUsers(query: string): Promise<UserProfile[]>;
}

/**
 * The signed-in account and its profiles. One person = one account
 * (one Libepan ID) with up to MAX_PROFILES_PER_ACCOUNT profiles; the
 * active profile is what `profiles.getCurrentUser()` returns.
 */
export interface AccountRepository {
  getAccount(): Promise<{
    account: LibepanAccount;
    profiles: UserProfile[];
    activeProfileId: string;
  }>;
  /** Switch the active profile; resolves to the now-active profile. */
  switchProfile(profileId: string): Promise<UserProfile>;
  /**
   * Create another profile under the account. Rejects at the
   * MAX_PROFILES_PER_ACCOUNT cap or on a duplicate handle.
   * Does not switch to the new profile.
   */
  createProfile(input: CreateProfileInput): Promise<UserProfile>;
  /**
   * Delete one of the account's profiles (and its content). Rejects
   * when it is the last remaining profile. If the active profile is
   * deleted, another profile becomes active; resolves to the active
   * profile after deletion.
   */
  deleteProfile(profileId: string): Promise<UserProfile>;
}

export interface NotificationRepository {
  getNotifications(userId: string): Promise<NotificationItem[]>;
  markAllRead(userId: string): Promise<void>;
}

/**
 * 1:1 direct messages. Conversations are addressed by the other
 * participant's profile id; an empty conversation (created by opening a
 * thread) stays out of the inbox list until the first message is sent.
 */
export interface MessageRepository {
  /** Inbox rows, newest activity first; empty conversations omitted. */
  getConversations(viewerId: string): Promise<Conversation[]>;
  /** The conversation with `otherUserId`, creating an empty one if needed. */
  getOrCreateConversation(viewerId: string, otherUserId: string): Promise<Conversation>;
  /** Thread history, oldest first. */
  getMessages(viewerId: string, otherUserId: string): Promise<DirectMessage[]>;
  sendMessage(viewerId: string, otherUserId: string, content: string): Promise<DirectMessage>;
  markConversationRead(viewerId: string, otherUserId: string): Promise<void>;
}

export interface DiscoveryRepository {
  getTrends(): Promise<TrendTopic[]>;
}

export interface VideoRepository {
  getVideos(viewerId: string): Promise<VideoPost[]>;
  toggleLike(videoId: string, userId: string): Promise<ToggleResult>;
  toggleSave(videoId: string, userId: string): Promise<ToggleResult>;
}

export interface FanClubRepository {
  /** All clubs, viewer-relative membership flags filled in. */
  getFanClubs(viewerId: string): Promise<FanClub[]>;
  searchFanClubs(query: string, viewerId: string): Promise<FanClub[]>;
  /**
   * Creates a club; the creator becomes owner and first member.
   * One club per profile: rejects when the owner already owns a club.
   */
  createFanClub(ownerId: string, input: CreateFanClubInput): Promise<FanClub>;
  /** Join/leave a club. Owners cannot leave their own club. */
  toggleMembership(clubId: string, userId: string): Promise<FanClub>;
  /** Members-only feed; resolves to [] when the viewer is not a member. */
  getFanClubPosts(clubId: string, viewerId: string): Promise<FanClubPost[]>;
  /** Owner-only: rejects when authorId is not the club owner. */
  createFanClubPost(
    clubId: string,
    authorId: string,
    input: CreateFanClubPostInput
  ): Promise<FanClubPost>;
  toggleFanClubPostLike(postId: string, userId: string): Promise<ToggleResult>;
  /** Comments on a members-only post; [] when the viewer is not a member. */
  getFanClubPostComments(postId: string, viewerId: string): Promise<FanClubPostComment[]>;
  /** Any member (owner included) can comment; non-members are rejected. */
  createFanClubPostComment(
    postId: string,
    authorId: string,
    content: string
  ): Promise<FanClubPostComment>;
  /** Deletes the viewer's own comment; rejects for other authors. */
  deleteFanClubPostComment(commentId: string, authorId: string): Promise<void>;
}

/** Block/mute state of one profile, with the profiles resolved for lists. */
export interface SafetyState {
  blockedUserIds: string[];
  mutedUserIds: string[];
  blockedUsers: UserProfile[];
  mutedUsers: UserProfile[];
}

/**
 * Safety features: reports to the operators plus per-profile block/mute.
 * Blocking also severs the follow graph in both directions; muting only
 * suppresses display and is never signalled to the muted profile.
 */
export interface SafetyRepository {
  getSafetyState(viewerId: string): Promise<SafetyState>;
  /** File a report against a post; duplicate open reports are not stacked. */
  reportPost(
    reporterId: string,
    postId: string,
    reason: ReportReason,
    detail?: string
  ): Promise<Report>;
  /** File a report against a LibePedia page; duplicate open reports are not stacked. */
  reportLibepediaPage(
    reporterId: string,
    pageId: string,
    reason: ReportReason,
    detail?: string
  ): Promise<Report>;
  /** File a report against a profile; duplicate open reports are not stacked. */
  reportUser(
    reporterId: string,
    targetUserId: string,
    reason: ReportReason,
    detail?: string
  ): Promise<Report>;
  blockUser(viewerId: string, targetUserId: string): Promise<SafetyState>;
  unblockUser(viewerId: string, targetUserId: string): Promise<SafetyState>;
  muteUser(viewerId: string, targetUserId: string): Promise<SafetyState>;
  unmuteUser(viewerId: string, targetUserId: string): Promise<SafetyState>;
}

/**
 * LibePedia: collaboratively edited encyclopedia pages. Reads are open
 * to every signed-in profile; writes require a public/creator profile
 * and always append an immutable revision. Edits carry the revision
 * number the editor started from and are rejected with
 * LIBEPEDIA_ERROR.conflict when the page has moved on.
 */
export interface LibepediaRepository {
  /** Most recently updated pages first. */
  listRecentPages(limit?: number): Promise<LibepediaPageSummary[]>;
  searchPages(query: string): Promise<LibepediaPageSummary[]>;
  getPageByTitle(title: string): Promise<LibepediaPage | null>;
  getPageById(pageId: string): Promise<LibepediaPage | null>;
  /** Which of these titles already exist (normalized titles returned). */
  checkTitlesExist(titles: string[]): Promise<string[]>;
  createPage(editorId: string, input: CreateLibepediaPageInput): Promise<LibepediaPage>;
  editPage(
    editorId: string,
    pageId: string,
    input: EditLibepediaPageInput
  ): Promise<LibepediaPage>;
  /** Full revision history, newest first. */
  getRevisions(pageId: string): Promise<LibepediaRevision[]>;
  /**
   * Restore an old revision by copying it into a brand-new revision
   * (history is never rewritten). Same conflict rule as editPage.
   */
  revertToRevision(
    editorId: string,
    pageId: string,
    revisionNumber: number,
    expectedRevisionNumber: number,
    editSummary: string
  ): Promise<LibepediaPage>;
}

export interface DataRepositories {
  mode: 'mock' | 'supabase';
  feed: FeedRepository;
  articles: ArticleRepository;
  profiles: ProfileRepository;
  accounts: AccountRepository;
  notifications: NotificationRepository;
  messages: MessageRepository;
  discovery: DiscoveryRepository;
  videos: VideoRepository;
  fanClubs: FanClubRepository;
  safety: SafetyRepository;
  libepedia: LibepediaRepository;
}
