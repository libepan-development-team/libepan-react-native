import { useCallback, useEffect, useRef, useState } from 'react';

import type { DataRepositories, SafetyState } from '@/services/repositories';
import type {
  Article,
  Conversation,
  FanClub,
  FanClubPost,
  LibepanAccount,
  NotificationItem,
  Post,
  UserProfile,
  VideoPost,
} from '@/types/sns';
import type { EngagementSignal } from './useEngagementSignal';

interface UseFeedDataParams {
  repos: DataRepositories;
  ensureProfileSignals: EngagementSignal['ensureProfileSignals'];
}

/**
 * Owns the loaded feed data (profile, posts, articles, videos,
 * notifications) plus the initial load / refresh / post-mutation resync.
 *
 * Follow requests are tracked here because a snapshot fetched while a
 * follow is in flight may carry stale profile counts; such snapshots must
 * not overwrite currentUser/suggestedUsers (see profileRevision below).
 */
export function useFeedData({ repos, ensureProfileSignals }: UseFeedDataParams) {
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  // The signed-in account and its profiles (max 5). `currentUser` is
  // the active profile; switching re-runs the snapshot as that profile.
  const [account, setAccount] = useState<LibepanAccount | null>(null);
  const [ownProfiles, setOwnProfiles] = useState<UserProfile[]>([]);
  const [allPosts, setAllPosts] = useState<Post[]>([]);
  const [publishedArticles, setPublishedArticles] = useState<Article[]>([]);
  const [myArticles, setMyArticles] = useState<Article[]>([]);
  const [videos, setVideos] = useState<VideoPost[]>([]);
  const [fanClubs, setFanClubs] = useState<FanClub[]>([]);
  const [fanClubPostsByClub, setFanClubPostsByClub] = useState<
    Record<string, FanClubPost[]>
  >({});
  const [suggestedUsers, setSuggestedUsers] = useState<UserProfile[]>([]);
  const followRequestsRef = useRef(new Set<string>());
  // A refresh that overlaps a follow request may contain older profile counts.
  const followRevisionRef = useRef(0);
  const [pendingFollowIds, setPendingFollowIds] = useState<ReadonlySet<string>>(new Set());
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  // Per-profile block/mute state; reloaded with every snapshot so
  // switching profiles switches the safety viewpoint too.
  const [safetyState, setSafetyState] = useState<SafetyState>({
    blockedUserIds: [],
    mutedUserIds: [],
    blockedUsers: [],
    mutedUsers: [],
  });
  const [rankSnapshotMs, setRankSnapshotMs] = useState(() => Date.now());

  const fetchSnapshot = useCallback(async () => {
    const profileRevision = followRequestsRef.current.size ? null : followRevisionRef.current;
    const me = await repos.profiles.getCurrentUser();
    const accountInfo = await repos.accounts.getAccount();
    const [candidates, pubArticles, mineArticles, users, notifList, conversationList, videoList, clubList, safety] =
      await Promise.all([
        repos.feed.getCandidatePosts({ mode: 'for_you', viewerId: me.id }),
        repos.articles.getPublishedArticles(),
        repos.articles.getArticlesByAuthor(me.id, true),
        repos.profiles.getSuggestedUsers(me.id),
        repos.notifications.getNotifications(me.id),
        repos.messages.getConversations(me.id),
        repos.videos.getVideos(me.id),
        repos.fanClubs.getFanClubs(me.id),
        repos.safety.getSafetyState(me.id),
      ]);
    // Members-only feeds are loaded for joined clubs only.
    const joinedPosts = await Promise.all(
      clubList
        .filter((club) => club.isMember)
        .map(async (club) => [club.id, await repos.fanClubs.getFanClubPosts(club.id, me.id)] as const)
    );
    return {
      me,
      accountInfo,
      candidates,
      pubArticles,
      mineArticles,
      users,
      notifList,
      conversationList,
      videoList,
      clubList,
      safety,
      clubPosts: Object.fromEntries(joinedPosts) as Record<string, FanClubPost[]>,
      profileRevision,
    };
  }, [repos]);

  const applySnapshot = useCallback(
    (snapshot: Awaited<ReturnType<typeof fetchSnapshot>>) => {
      if (snapshot.profileRevision === followRevisionRef.current) {
        setCurrentUser(snapshot.me);
        setSuggestedUsers(snapshot.users);
      }
      setAccount(snapshot.accountInfo.account);
      setOwnProfiles(snapshot.accountInfo.profiles);
      setAllPosts(snapshot.candidates);
      setPublishedArticles(snapshot.pubArticles);
      setMyArticles(snapshot.mineArticles);
      setNotifications(snapshot.notifList);
      setConversations(snapshot.conversationList);
      setVideos(snapshot.videoList);
      setFanClubs(snapshot.clubList);
      setSafetyState(snapshot.safety);
      setFanClubPostsByClub(snapshot.clubPosts);
      setRankSnapshotMs(Date.now());

      ensureProfileSignals(snapshot.me);
    },
    [ensureProfileSignals]
  );

  // Guards against overlapping refreshes (pull gesture spam, several
  // screens mounted at once) hammering the backend with duplicate
  // snapshot fetches.
  const refreshInFlightRef = useRef(false);

  /**
   * Load (or reload) the whole snapshot. Resolves false when the fetch
   * failed, keeping the previously loaded data on screen; callers that
   * surface pull-to-refresh turn that into a toast.
   */
  const loadData = useCallback(
    async (isRefresh = false): Promise<boolean> => {
      if (isRefresh) {
        if (refreshInFlightRef.current) return true;
        refreshInFlightRef.current = true;
        setIsRefreshing(true);
      }
      try {
        const snapshot = await fetchSnapshot();
        applySnapshot(snapshot);
        return true;
      } catch {
        return false;
      } finally {
        setIsLoading(false);
        if (isRefresh) {
          refreshInFlightRef.current = false;
          setIsRefreshing(false);
        }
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

  const refresh = useCallback(() => loadData(true), [loadData]);

  /** Re-fetch feed data after a mutation. Videos are not part of the resync. */
  const syncAfterMutation = useCallback(async () => {
    if (!currentUser) return;
    const profileRevision = followRequestsRef.current.size ? null : followRevisionRef.current;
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
    if (profileRevision === followRevisionRef.current) {
      setSuggestedUsers(users);
      setCurrentUser(me);
    }
  }, [currentUser, repos]);

  /** Re-anchor ranking recency to now (after creating content / following). */
  const bumpRankSnapshot = useCallback(() => {
    setRankSnapshotMs(Date.now());
  }, []);

  return {
    isLoading,
    isRefreshing,
    currentUser,
    setCurrentUser,
    account,
    ownProfiles,
    setOwnProfiles,
    allPosts,
    setAllPosts,
    publishedArticles,
    setPublishedArticles,
    myArticles,
    setMyArticles,
    videos,
    setVideos,
    fanClubs,
    setFanClubs,
    fanClubPostsByClub,
    setFanClubPostsByClub,
    suggestedUsers,
    setSuggestedUsers,
    notifications,
    setNotifications,
    conversations,
    setConversations,
    safetyState,
    setSafetyState,
    pendingFollowIds,
    setPendingFollowIds,
    followRequestsRef,
    followRevisionRef,
    rankSnapshotMs,
    bumpRankSnapshot,
    refresh,
    syncAfterMutation,
  };
}

export type FeedData = ReturnType<typeof useFeedData>;
