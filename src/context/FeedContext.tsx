import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { rankTimeline, updateAffinityWeights } from '@/services/algorithm';
import { getRepositories } from '@/services/repositories';
import {
  aggregateHashtags,
  articleMatchesHashtag,
  buildHashtagTrends,
  normalizeHashtagKey,
  parseHashtagQuery,
  postMatchesHashtag,
  type HashtagStat,
} from '@/utils/hashtag';
import type {
  Article,
  CreatePostInput,
  FeedMode,
  NotificationItem,
  Post,
  RankedPost,
  SaveArticleInput,
  TrendTopic,
  UpdateProfileInput,
  UserProfile,
  VideoPost,
} from '@/types/sns';

interface FeedContextValue {
  dataSourceMode: 'mock' | 'supabase';
  isLoading: boolean;
  isRefreshing: boolean;
  currentUser: UserProfile | null;
  suggestedUsers: UserProfile[];
  trends: TrendTopic[];
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  allPosts: Post[];
  publishedArticles: Article[];
  myArticles: Article[];
  videos: VideoPost[];
  feedMode: FeedMode;
  setFeedMode: (mode: FeedMode) => void;
  rankedFeed: RankedPost[];
  forYouFeed: RankedPost[];
  followingFeed: RankedPost[];
  followingIds: ReadonlySet<string>;
  interestWeights: Readonly<Record<string, number>>;
  authorAffinity: Readonly<Record<string, number>>;
  refresh: () => Promise<void>;
  createPost: (input: CreatePostInput) => Promise<Post | null>;
  editPost: (postId: string, content: string) => Promise<Post | null>;
  deletePost: (postId: string) => Promise<void>;
  togglePinPost: (postId: string) => Promise<void>;
  saveArticle: (input: SaveArticleInput) => Promise<Article | null>;
  deleteArticle: (articleId: string) => Promise<void>;
  toggleLike: (postId: string) => Promise<void>;
  toggleRepost: (postId: string) => Promise<void>;
  toggleBookmark: (postId: string) => Promise<void>;
  toggleArticleLike: (articleId: string) => Promise<void>;
  toggleArticleRepost: (articleId: string) => Promise<void>;
  toggleArticleBookmark: (articleId: string) => Promise<void>;
  toggleVideoLike: (videoId: string) => Promise<void>;
  toggleVideoSave: (videoId: string) => Promise<void>;
  getVideoById: (videoId: string) => VideoPost | null;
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
}

const FeedContext = createContext<FeedContextValue | null>(null);

const INITIAL_AUTHOR_AFFINITY: Record<string, number> = {
  user_aoi: 0.35,
  user_ren: 0.45,
};

export function FeedProvider({ children }: { children: ReactNode }) {
  const repos = useMemo(() => getRepositories(), []);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [allPosts, setAllPosts] = useState<Post[]>([]);
  const [publishedArticles, setPublishedArticles] = useState<Article[]>([]);
  const [myArticles, setMyArticles] = useState<Article[]>([]);
  const [videos, setVideos] = useState<VideoPost[]>([]);
  const [suggestedUsers, setSuggestedUsers] = useState<UserProfile[]>([]);
  const followRequests = useRef(new Set<string>());
  // A refresh that overlaps a follow request may contain older profile counts.
  const followRevision = useRef(0);
  const [pendingFollowIds, setPendingFollowIds] = useState<ReadonlySet<string>>(new Set());
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [exploreQuery, setExploreQuery] = useState('');
  const [feedMode, setFeedMode] = useState<FeedMode>('for_you');
  const [rankSnapshotMs, setRankSnapshotMs] = useState(() => Date.now());

  const [interestWeights, setInterestWeights] = useState<Record<string, number>>({});
  const [authorAffinity, setAuthorAffinity] = useState<Record<string, number>>(
    INITIAL_AUTHOR_AFFINITY
  );

  const fetchSnapshot = useCallback(async () => {
    const profileRevision = followRequests.current.size ? null : followRevision.current;
    const me = await repos.profiles.getCurrentUser();
    const [candidates, pubArticles, mineArticles, users, notifList, videoList] =
      await Promise.all([
        repos.feed.getCandidatePosts({ mode: 'for_you', viewerId: me.id }),
        repos.articles.getPublishedArticles(),
        repos.articles.getArticlesByAuthor(me.id, true),
        repos.profiles.getSuggestedUsers(me.id),
        repos.notifications.getNotifications(me.id),
        repos.videos.getVideos(me.id),
      ]);
    return { me, candidates, pubArticles, mineArticles, users, notifList, videoList, profileRevision };
  }, [repos]);

  const applySnapshot = useCallback(
    (snapshot: Awaited<ReturnType<typeof fetchSnapshot>>) => {
      if (snapshot.profileRevision === followRevision.current) {
        setCurrentUser(snapshot.me);
        setSuggestedUsers(snapshot.users);
      }
      setAllPosts(snapshot.candidates);
      setPublishedArticles(snapshot.pubArticles);
      setMyArticles(snapshot.mineArticles);
      setNotifications(snapshot.notifList);
      setVideos(snapshot.videoList);
      setRankSnapshotMs(Date.now());

      setInterestWeights((prev) => {
        if (Object.keys(prev).length > 0) return prev;
        const seeded: Record<string, number> = {};
        for (const topic of snapshot.me.interests) {
          seeded[topic.toLowerCase()] = 0.75;
        }
        return seeded;
      });
    },
    []
  );

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setIsRefreshing(true);
      }
      try {
        const snapshot = await fetchSnapshot();
        applySnapshot(snapshot);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [applySnapshot, fetchSnapshot]
  );

  useEffect(() => {
    let active = true;
    fetchSnapshot()
      .then((snapshot) => {
        if (active) applySnapshot(snapshot);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applySnapshot, fetchSnapshot]);

  const followingIds = useMemo(() => {
    const set = new Set<string>();
    for (const user of suggestedUsers) {
      if (user.isFollowing) {
        set.add(user.id);
      }
    }
    return set;
  }, [suggestedUsers]);

  const signalContext = useMemo(
    () => ({
      currentUserId: currentUser?.id ?? 'user_me',
      followingIds,
      interestWeights,
      authorAffinity,
      nowMs: rankSnapshotMs,
    }),
    [currentUser?.id, followingIds, interestWeights, authorAffinity, rankSnapshotMs]
  );

  const forYouFeed = useMemo(
    () => rankTimeline(allPosts, 'for_you', signalContext),
    [allPosts, signalContext]
  );

  const followingFeed = useMemo(
    () => rankTimeline(allPosts, 'following', signalContext),
    [allPosts, signalContext]
  );

  const rankedFeed = feedMode === 'for_you' ? forYouFeed : followingFeed;

  const syncAfterMutation = useCallback(async () => {
    if (!currentUser) return;
    const profileRevision = followRequests.current.size ? null : followRevision.current;
    const [candidates, pubArticles, mineArticles, users, me, notifList] = await Promise.all([
      repos.feed.getCandidatePosts({ mode: 'for_you', viewerId: currentUser.id }),
      repos.articles.getPublishedArticles(),
      repos.articles.getArticlesByAuthor(currentUser.id, true),
      repos.profiles.getSuggestedUsers(currentUser.id),
      repos.profiles.getCurrentUser(),
      repos.notifications.getNotifications(currentUser.id),
    ]);
    setAllPosts(candidates);
    setNotifications(notifList);
    setPublishedArticles(pubArticles);
    setMyArticles(mineArticles);
    if (profileRevision === followRevision.current) {
      setSuggestedUsers(users);
      setCurrentUser(me);
    }
  }, [currentUser, repos]);

  const createPost = useCallback(
    async (input: CreatePostInput): Promise<Post | null> => {
      if (!currentUser || (!input.content.trim() && !input.quoteOfPostId)) return null;
      const created = await repos.feed.createPost(currentUser.id, input);
      if (input.replyToPostId) {
        const target = allPosts.find((p) => p.id === input.replyToPostId);
        if (target) {
          const next = updateAffinityWeights(
            authorAffinity,
            interestWeights,
            target.authorId,
            target.topics,
            'reply',
            1
          );
          setAuthorAffinity(next.authorAffinity);
          setInterestWeights(next.interestWeights);
          void repos.feed.recordEngagement({
            postId: target.id,
            authorId: target.authorId,
            type: 'reply',
            topics: target.topics,
          });
        }
      }
      await syncAfterMutation();
      setRankSnapshotMs(Date.now());
      return created;
    },
    [allPosts, authorAffinity, currentUser, interestWeights, repos, syncAfterMutation]
  );

  const editPost = useCallback(
    async (postId: string, content: string): Promise<Post | null> => {
      if (!currentUser) return null;
      const target = allPosts.find((p) => p.id === postId);
      if (!target || target.authorId !== currentUser.id) return null;
      if (!content.trim() && !target.quoteOfPostId && !target.articleId) return null;
      const updated = await repos.feed.updatePost(postId, currentUser.id, content);
      await syncAfterMutation();
      return updated;
    },
    [allPosts, currentUser, repos, syncAfterMutation]
  );

  const deletePost = useCallback(
    async (postId: string) => {
      if (!currentUser) return;
      const target = allPosts.find((p) => p.id === postId);
      if (!target || target.authorId !== currentUser.id) return;
      await repos.feed.deletePost(postId, currentUser.id);
      await syncAfterMutation();
    },
    [allPosts, currentUser, repos, syncAfterMutation]
  );

  const togglePinPost = useCallback(
    async (postId: string) => {
      if (!currentUser) return;
      const target = allPosts.find((p) => p.id === postId);
      if (!target || target.authorId !== currentUser.id || target.replyToPostId) return;
      await repos.feed.setPinnedPost(postId, currentUser.id, !target.pinned);
      await syncAfterMutation();
    },
    [allPosts, currentUser, repos, syncAfterMutation]
  );

  const toggleLike = useCallback(
    async (postId: string) => {
      if (!currentUser) return;
      const post = allPosts.find((p) => p.id === postId);
      const result = await repos.feed.toggleLike(postId, currentUser.id);
      if (post) {
        const next = updateAffinityWeights(
          authorAffinity,
          interestWeights,
          post.authorId,
          post.topics,
          'like',
          result.active ? 1 : -1
        );
        setAuthorAffinity(next.authorAffinity);
        setInterestWeights(next.interestWeights);
        void repos.feed.recordEngagement({
          postId,
          authorId: post.authorId,
          type: 'like',
          topics: post.topics,
        });
      }
      await syncAfterMutation();
    },
    [allPosts, authorAffinity, currentUser, interestWeights, repos, syncAfterMutation]
  );

  const toggleRepost = useCallback(
    async (postId: string) => {
      if (!currentUser) return;
      const post = allPosts.find((p) => p.id === postId);
      const result = await repos.feed.toggleRepost(postId, currentUser.id);
      if (post) {
        const next = updateAffinityWeights(
          authorAffinity,
          interestWeights,
          post.authorId,
          post.topics,
          'repost',
          result.active ? 1 : -1
        );
        setAuthorAffinity(next.authorAffinity);
        setInterestWeights(next.interestWeights);
      }
      await syncAfterMutation();
    },
    [allPosts, authorAffinity, currentUser, interestWeights, repos, syncAfterMutation]
  );

  const toggleBookmark = useCallback(
    async (postId: string) => {
      if (!currentUser) return;
      const post = allPosts.find((p) => p.id === postId);
      const result = await repos.feed.toggleBookmark(postId, currentUser.id);
      if (post) {
        const next = updateAffinityWeights(
          authorAffinity,
          interestWeights,
          post.authorId,
          post.topics,
          'bookmark',
          result.active ? 1 : -1
        );
        setAuthorAffinity(next.authorAffinity);
        setInterestWeights(next.interestWeights);
      }
      await syncAfterMutation();
    },
    [allPosts, authorAffinity, currentUser, interestWeights, repos, syncAfterMutation]
  );

  const loadProfile = useCallback(async (userId: string) => {
    const profile = await repos.profiles.getProfileById(userId);
    if (!profile) return null;
    return { profile, posts: await repos.feed.getPostsByAuthor(userId) };
  }, [repos]);

  const loadConnections = useCallback(
    async (userId: string) => {
      const profile = await repos.profiles.getProfileById(userId);
      if (!profile) return null;
      const [following, followers] = await Promise.all([
        repos.profiles.getFollowing(userId),
        repos.profiles.getFollowers(userId),
      ]);
      return { profile, following, followers };
    },
    [repos]
  );

  const updateProfile = useCallback(
    async (input: UpdateProfileInput): Promise<UserProfile | null> => {
      if (!currentUser) return null;
      const updated = await repos.profiles.updateCurrentUser(input);
      const withFreshAuthor = <T extends { authorId: string; author: UserProfile }>(item: T): T =>
        item.authorId === updated.id ? { ...item, author: { ...updated } } : item;
      setCurrentUser(updated);
      setAllPosts((posts) =>
        posts.map((post) => {
          const next = withFreshAuthor(post);
          return post.article
            ? { ...next, article: withFreshAuthor(post.article) }
            : next;
        })
      );
      setPublishedArticles((articles) => articles.map(withFreshAuthor));
      setMyArticles((articles) => articles.map(withFreshAuthor));
      setNotifications((items) =>
        items.map((item) => ({
          ...item,
          actor: item.actor.id === updated.id ? { ...updated } : item.actor,
          post: item.post ? withFreshAuthor(item.post) : item.post,
        }))
      );
      return updated;
    },
    [currentUser, repos]
  );

  const toggleFollow = useCallback(
    async (targetUserId: string) => {
      if (!currentUser || targetUserId === currentUser.id || followRequests.current.has(targetUserId)) {
        return;
      }

      const requests = followRequests.current;
      requests.add(targetUserId);
      followRevision.current += 1;
      setPendingFollowIds(new Set(requests));
      try {
        const target = suggestedUsers.find((u) => u.id === targetUserId)
          ?? await repos.profiles.getProfileById(targetUserId);
        if (!target) throw new Error('User not found');

        const { active, count } = await repos.profiles.toggleFollow(currentUser.id, targetUserId);
        const delta = active ? 1 : -1;
        const updatedTarget = { ...target, isFollowing: active, followersCount: count };
        setSuggestedUsers((users) => users.some((user) => user.id === targetUserId)
          ? users.map((user) => user.id === targetUserId ? updatedTarget : user)
          : [...users, updatedTarget]);
        setCurrentUser((user) => user && ({
          ...user,
          followingCount: Math.max(0, user.followingCount + delta),
        }));
        setAuthorAffinity((previous) => updateAffinityWeights(
          previous, {}, target.id, target.interests, 'follow', delta
        ).authorAffinity);
        setInterestWeights((previous) => updateAffinityWeights(
          {}, previous, target.id, target.interests, 'follow', delta
        ).interestWeights);
        setRankSnapshotMs(Date.now());
      } finally {
        requests.delete(targetUserId);
        setPendingFollowIds(new Set(requests));
      }
    },
    [currentUser, repos, suggestedUsers]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!currentUser) return;
    await repos.notifications.markAllRead(currentUser.id);
    const updated = await repos.notifications.getNotifications(currentUser.id);
    setNotifications(updated);
  }, [currentUser, repos]);

  const getRepliesForPost = useCallback(
    (postId: string) =>
      allPosts
        .filter((p) => p.replyToPostId === postId)
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)),
    [allPosts]
  );

  const getPostById = useCallback(
    (postId: string) => allPosts.find((p) => p.id === postId) ?? null,
    [allPosts]
  );

  const saveArticle = useCallback(
    async (input: SaveArticleInput): Promise<Article | null> => {
      if (!currentUser) return null;
      // Drafts may be untitled as long as they have a body (autosave).
      if (input.status === 'published' && !input.title.trim()) return null;
      if (input.status === 'draft' && !input.title.trim() && !input.body.trim()) return null;
      const saved = await repos.articles.saveArticle(currentUser.id, input);
      await syncAfterMutation();
      setRankSnapshotMs(Date.now());
      return saved;
    },
    [currentUser, repos, syncAfterMutation]
  );

  const deleteArticle = useCallback(
    async (articleId: string) => {
      if (!currentUser) return;
      await repos.articles.deleteArticle(articleId, currentUser.id);
      await syncAfterMutation();
    },
    [currentUser, repos, syncAfterMutation]
  );

  const toggleArticleLike = useCallback(
    async (articleId: string) => {
      if (!currentUser) return;
      const target =
        publishedArticles.find((a) => a.id === articleId) ??
        myArticles.find((a) => a.id === articleId);
      const result = await repos.articles.toggleLike(articleId, currentUser.id);
      if (target) {
        const next = updateAffinityWeights(
          authorAffinity,
          interestWeights,
          target.authorId,
          target.tags,
          'like',
          result.active ? 1 : -1
        );
        setAuthorAffinity(next.authorAffinity);
        setInterestWeights(next.interestWeights);
      }
      await syncAfterMutation();
    },
    [authorAffinity, currentUser, interestWeights, myArticles, publishedArticles, repos, syncAfterMutation]
  );

  const toggleArticleRepost = useCallback(
    async (articleId: string) => {
      if (!currentUser) return;
      await repos.articles.toggleRepost(articleId, currentUser.id);
      await syncAfterMutation();
    },
    [currentUser, repos, syncAfterMutation]
  );

  const toggleArticleBookmark = useCallback(
    async (articleId: string) => {
      if (!currentUser) return;
      await repos.articles.toggleBookmark(articleId, currentUser.id);
      await syncAfterMutation();
    },
    [currentUser, repos, syncAfterMutation]
  );

  const toggleVideoLike = useCallback(
    async (videoId: string) => {
      if (!currentUser) return;
      const result = await repos.videos.toggleLike(videoId, currentUser.id);
      setVideos((prev) =>
        prev.map((v) =>
          v.id === videoId
            ? {
                ...v,
                stats: { ...v.stats, likes: result.count },
                viewerState: { ...v.viewerState, liked: result.active },
              }
            : v
        )
      );
    },
    [currentUser, repos]
  );

  const toggleVideoSave = useCallback(
    async (videoId: string) => {
      if (!currentUser) return;
      const result = await repos.videos.toggleSave(videoId, currentUser.id);
      setVideos((prev) =>
        prev.map((v) =>
          v.id === videoId
            ? { ...v, viewerState: { ...v.viewerState, saved: result.active } }
            : v
        )
      );
    },
    [currentUser, repos]
  );

  const getVideoById = useCallback(
    (videoId: string) => videos.find((v) => v.id === videoId) ?? null,
    [videos]
  );

  const getArticleById = useCallback(
    (articleId: string) =>
      myArticles.find((a) => a.id === articleId) ??
      publishedArticles.find((a) => a.id === articleId) ??
      null,
    [myArticles, publishedArticles]
  );

  const searchPosts = useCallback(
    (query: string) => {
      const hashtag = parseHashtagQuery(query);
      if (hashtag) {
        return allPosts
          .filter((p) => postMatchesHashtag(p, hashtag.key))
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      }
      const normalized = query.trim().toLowerCase();
      if (!normalized) {
        return allPosts
          .filter((p) => !p.replyToPostId)
          .sort((a, b) => b.stats.likes - a.stats.likes);
      }
      return allPosts
        .filter((p) => {
          const text = [
            p.content,
            p.author.displayName,
            p.author.handle,
            p.article?.title ?? '',
            p.article?.subtitle ?? '',
            ...p.hashtags,
            ...p.topics,
          ]
            .join(' ')
            .toLowerCase();
          return text.includes(normalized);
        })
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    },
    [allPosts]
  );

  const searchArticles = useCallback(
    (query: string) => {
      const hashtag = parseHashtagQuery(query);
      if (hashtag) {
        return publishedArticles.filter((a) => articleMatchesHashtag(a, hashtag.key));
      }
      const normalized = query.trim().toLowerCase();
      if (!normalized) return publishedArticles;
      return publishedArticles.filter((a) =>
        `${a.title} ${a.subtitle} ${a.body} ${a.author.displayName} ${a.tags.join(' ')}`
          .toLowerCase()
          .includes(normalized)
      );
    },
    [publishedArticles]
  );

  // Trends are derived from actual hashtag usage so they stay correct as
  // posts/articles are created, instead of being fixed mock values.
  const hashtagStats = useMemo(
    () => aggregateHashtags(allPosts, publishedArticles),
    [allPosts, publishedArticles]
  );

  const trends = useMemo<TrendTopic[]>(
    () => buildHashtagTrends(allPosts, publishedArticles),
    [allPosts, publishedArticles]
  );

  const getHashtagFeed = useCallback(
    (tag: string) => {
      const key = normalizeHashtagKey(tag);
      const posts = allPosts.filter((p) => postMatchesHashtag(p, key));
      // An article already shown via its timeline share post is not repeated.
      const sharedArticleIds = new Set(
        posts.map((p) => p.articleId).filter((id): id is string => Boolean(id))
      );
      return {
        posts,
        articles: publishedArticles.filter(
          (a) => articleMatchesHashtag(a, key) && !sharedArticleIds.has(a.id)
        ),
      };
    },
    [allPosts, publishedArticles]
  );

  const knownUsers = useMemo<UserProfile[]>(() => {
    const byId = new Map<string, UserProfile>();
    const add = (user: UserProfile | null | undefined) => {
      if (user && !byId.has(user.id)) byId.set(user.id, user);
    };
    add(currentUser);
    for (const user of suggestedUsers) add(user);
    for (const post of allPosts) {
      add(post.author);
      add(post.repostedBy);
      add(post.quote?.author);
    }
    for (const article of publishedArticles) add(article.author);
    for (const item of notifications) add(item.actor);
    return Array.from(byId.values());
  }, [allPosts, currentUser, notifications, publishedArticles, suggestedUsers]);

  const findUserByHandle = useCallback(
    (handle: string) => {
      const normalized = handle.replace(/^[@\uFF20]/, '').toLowerCase();
      return knownUsers.find((user) => user.handle.toLowerCase() === normalized) ?? null;
    },
    [knownUsers]
  );

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const refresh = useCallback(() => loadData(true), [loadData]);

  const value = useMemo<FeedContextValue>(
    () => ({
      dataSourceMode: repos.mode,
      isLoading,
      isRefreshing,
      currentUser,
      suggestedUsers,
      trends,
      notifications,
      unreadNotificationsCount,
      allPosts,
      publishedArticles,
      myArticles,
      videos,
      feedMode,
      setFeedMode,
      rankedFeed,
      forYouFeed,
      followingFeed,
      followingIds,
      interestWeights,
      authorAffinity,
      refresh,
      createPost,
      editPost,
      deletePost,
      togglePinPost,
      saveArticle,
      deleteArticle,
      toggleLike,
      toggleRepost,
      toggleBookmark,
      toggleArticleLike,
      toggleArticleRepost,
      toggleArticleBookmark,
      toggleVideoLike,
      toggleVideoSave,
      getVideoById,
      pendingFollowIds,
      loadProfile,
      loadConnections,
      updateProfile,
      toggleFollow,
      markAllNotificationsRead,
      getRepliesForPost,
      getPostById,
      getArticleById,
      exploreQuery,
      setExploreQuery,
      searchPosts,
      searchArticles,
      hashtagStats,
      getHashtagFeed,
      findUserByHandle,
      knownUsers,
    }),
    [
      repos.mode,
      isLoading,
      isRefreshing,
      currentUser,
      suggestedUsers,
      trends,
      notifications,
      unreadNotificationsCount,
      allPosts,
      publishedArticles,
      myArticles,
      videos,
      feedMode,
      rankedFeed,
      forYouFeed,
      followingFeed,
      followingIds,
      interestWeights,
      authorAffinity,
      refresh,
      createPost,
      editPost,
      deletePost,
      togglePinPost,
      saveArticle,
      deleteArticle,
      toggleLike,
      toggleRepost,
      toggleBookmark,
      toggleArticleLike,
      toggleArticleRepost,
      toggleArticleBookmark,
      toggleVideoLike,
      toggleVideoSave,
      getVideoById,
      pendingFollowIds,
      loadProfile,
      loadConnections,
      updateProfile,
      toggleFollow,
      markAllNotificationsRead,
      getRepliesForPost,
      getPostById,
      getArticleById,
      exploreQuery,
      setExploreQuery,
      searchPosts,
      searchArticles,
      hashtagStats,
      getHashtagFeed,
      findUserByHandle,
      knownUsers,
    ]
  );

  return <FeedContext.Provider value={value}>{children}</FeedContext.Provider>;
}

export function useFeed(): FeedContextValue {
  const ctx = useContext(FeedContext);
  if (!ctx) {
    throw new Error('useFeed must be used within a FeedProvider');
  }
  return ctx;
}
