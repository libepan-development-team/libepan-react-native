import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';

import { useTranslation } from '@/i18n';
import { getRepositories } from '@/services/repositories';
import { resolveProfileMode } from '@/utils/profileMode';
import { useAppSettings } from './AppSettingsContext';
import type { FeedContextValue } from './feed/types';
import { useAccountActions } from './feed/useAccountActions';
import { useArticleActions } from './feed/useArticleActions';
import { useBookmarkFolders } from './feed/useBookmarkFolders';
import { useEngagementSignal } from './feed/useEngagementSignal';
import { useFeedData } from './feed/useFeedData';
import { useFanClubActions } from './feed/useFanClubActions';
import { useFeedSelectors } from './feed/useFeedSelectors';
import { useMessageActions } from './feed/useMessageActions';
import { useNotificationActions } from './feed/useNotificationActions';
import { usePostActions } from './feed/usePostActions';
import { useProfileActions } from './feed/useProfileActions';
import { useRankedFeed } from './feed/useRankedFeed';
import { useSafetyActions } from './feed/useSafetyActions';
import { useVideoActions } from './feed/useVideoActions';

/**
 * Feed state provider. The implementation is split by responsibility under
 * `./feed/` (data loading, ranking signals, selectors, and per-domain
 * actions); this file only composes those hooks into the public context
 * value, whose shape is defined in `./feed/types`.
 */
const FeedContext = createContext<FeedContextValue | null>(null);

export function FeedProvider({ children }: { children: ReactNode }) {
  const repos = useMemo(() => getRepositories(), []);

  const {
    authorAffinity,
    applySignal,
    applyFollowSignal,
    markPostsSeen,
    ensureProfileSignals,
    getSignalsSnapshot,
  } = useEngagementSignal();
  const { locale } = useTranslation();

  const data = useFeedData({ repos, ensureProfileSignals });
  const {
    isLoading,
    isRefreshing,
    currentUser,
    allPosts,
    publishedArticles,
    myArticles,
    videos,
    fanClubs,
    fanClubPostsByClub,
    suggestedUsers,
    notifications,
    pendingFollowIds,
    refresh,
  } = data;

  const {
    createPost,
    editPost,
    deletePost,
    pendingDeleteIds,
    togglePinPost,
    toggleLike,
    toggleRepost,
    toggleBookmark: toggleBookmarkRaw,
    voteOnPoll,
  } =
    usePostActions({
      repos,
      currentUser,
      allPosts,
      syncAfterMutation: data.syncAfterMutation,
      bumpRankSnapshot: data.bumpRankSnapshot,
      applySignal,
    });


  // Posts inside the delete-undo window (and their replies) vanish from
  // every list at once; undoing simply stops filtering them out.
  const visiblePosts = useMemo(() => {
    if (pendingDeleteIds.size === 0) return allPosts;
    const hidden = new Set(pendingDeleteIds);
    let grew = true;
    while (grew) {
      grew = false;
      for (const post of allPosts) {
        if (post.replyToPostId && hidden.has(post.replyToPostId) && !hidden.has(post.id)) {
          hidden.add(post.id);
          grew = true;
        }
      }
    }
    return allPosts.filter((post) => !hidden.has(post.id));
  }, [allPosts, pendingDeleteIds]);

  const {
    exploreQuery,
    setExploreQuery,
    followingIds,
    getRepliesForPost,
    getPostById,
    getArticleById,
    getVideoById,
    searchPosts,
    searchArticles,
    hashtagStats,
    getHashtagFeed,
    knownUsers,
    findUserByHandle,
    unreadNotificationsCount,
  } = useFeedSelectors({ ...data, allPosts: visiblePosts });

  const { feedMode, setFeedMode, rankedFeed, forYouFeed, followingFeed, trends, isRanking } =
    useRankedFeed({
      allPosts: visiblePosts,
      publishedArticles,
      currentUser,
      followingIds,
      getSignalsSnapshot,
      language: locale,
      rankSnapshotMs: data.rankSnapshotMs,
    });

  const { saveArticle, deleteArticle, toggleArticleLike, toggleArticleRepost, toggleArticleBookmark } =
    useArticleActions({
      repos,
      currentUser,
      publishedArticles,
      myArticles,
      syncAfterMutation: data.syncAfterMutation,
      bumpRankSnapshot: data.bumpRankSnapshot,
      applySignal,
    });

  const { toggleVideoLike, toggleVideoSave } = useVideoActions({
    repos,
    currentUser,
    setVideos: data.setVideos,
  });

  const { loadProfile, loadConnections, updateProfile, toggleFollow } = useProfileActions({
    repos,
    currentUser,
    setCurrentUser: data.setCurrentUser,
    ownProfiles: data.ownProfiles,
    setOwnProfiles: data.setOwnProfiles,
    suggestedUsers,
    setSuggestedUsers: data.setSuggestedUsers,
    setAllPosts: data.setAllPosts,
    setPublishedArticles: data.setPublishedArticles,
    setMyArticles: data.setMyArticles,
    setNotifications: data.setNotifications,
    setPendingFollowIds: data.setPendingFollowIds,
    followRequestsRef: data.followRequestsRef,
    followRevisionRef: data.followRevisionRef,
    bumpRankSnapshot: data.bumpRankSnapshot,
    applyFollowSignal,
  });

  const {
    createFanClub,
    toggleFanClubMembership,
    createFanClubPost,
    toggleFanClubPostLike,
    getFanClubPostComments,
    createFanClubPostComment,
    deleteFanClubPostComment,
  } = useFanClubActions({
    repos,
    currentUser,
    fanClubs: data.fanClubs,
    setFanClubs: data.setFanClubs,
    fanClubPostsByClub: data.fanClubPostsByClub,
    setFanClubPostsByClub: data.setFanClubPostsByClub,
  });

  const getFanClubById = useMemo(
    () => (clubId: string) => fanClubs.find((c) => c.id === clubId) ?? null,
    [fanClubs]
  );
  const searchFanClubs = useMemo(
    () => (query: string) => {
      const normalized = query.trim().toLowerCase();
      if (!normalized) return fanClubs;
      return fanClubs.filter((c) =>
        `${c.name} ${c.description} ${c.owner.displayName} ${c.owner.handle} ${c.category}`
          .toLowerCase()
          .includes(normalized)
      );
    },
    [fanClubs]
  );

  const {
    blockedUserIds,
    mutedUserIds,
    blockedUsers,
    mutedUsers,
    reportPost,
    reportUser,
    reportLibepediaPage,
    blockUser,
    unblockUser,
    muteUser,
    unmuteUser,
  } = useSafetyActions({
    repos,
    currentUser,
    safetyState: data.safetyState,
    setSafetyState: data.setSafetyState,
    refresh,
  });

  const { unreadMessagesCount, loadMessageThread, sendDirectMessage } = useMessageActions({
    repos,
    currentUser,
    conversations: data.conversations,
    setConversations: data.setConversations,
  });

  const {
    bookmarkFolders,
    bookmarkFolderAssignments,
    createBookmarkFolder,
    renameBookmarkFolder,
    deleteBookmarkFolder,
    setPostBookmarkFolder,
  } = useBookmarkFolders(currentUser?.id ?? null);

  // Un-bookmarking a post also takes it out of its folder (X-style), so a
  // later re-bookmark starts unfiled instead of resurrecting the filing.
  const toggleBookmark = useCallback(
    async (postId: string) => {
      const post = visiblePosts.find((candidate) => candidate.id === postId);
      if (post?.viewerState.bookmarked) setPostBookmarkFolder(postId, null);
      await toggleBookmarkRaw(postId);
    },
    [visiblePosts, setPostBookmarkFolder, toggleBookmarkRaw]
  );

  const { markAllNotificationsRead } = useNotificationActions({
    repos,
    currentUser,
    setNotifications: data.setNotifications,
  });

  // The profile mode persists in app settings; re-apply it to the (mock)
  // profile once after load so a reload keeps private/creator mode.
  const { profileMode, setProfileMode } = useAppSettings();
  const modeSyncDoneRef = useRef(false);
  useEffect(() => {
    // Supabase mode: the database profile_mode is the source of truth;
    // never overwrite it from local app settings.
    if (repos.mode !== 'mock') return;
    if (!currentUser || modeSyncDoneRef.current) return;
    modeSyncDoneRef.current = true;
    if (resolveProfileMode(currentUser) !== profileMode) {
      void updateProfile({
        displayName: currentUser.displayName,
        handle: currentUser.handle,
        bio: currentUser.bio,
        profileMode,
      });
    }
  }, [currentUser, profileMode, updateProfile, repos.mode]);

  const { switchProfile, createProfile, deleteProfile } = useAccountActions({
    repos,
    setCurrentUser: data.setCurrentUser,
    setOwnProfiles: data.setOwnProfiles,
    refresh,
    syncProfileMode: setProfileMode,
  });

  const value = useMemo<FeedContextValue>(
    () => ({
      dataSourceMode: repos.mode,
      isLoading: isLoading || (isRanking && forYouFeed.length === 0 && allPosts.length > 0),
      isRefreshing,
      currentUser,
      account: data.account,
      ownProfiles: data.ownProfiles,
      switchProfile,
      createProfile,
      deleteProfile,
      suggestedUsers,
      trends,
      notifications,
      unreadNotificationsCount,
      conversations: data.conversations,
      unreadMessagesCount,
      loadMessageThread,
      sendDirectMessage,
      allPosts: visiblePosts,
      publishedArticles,
      myArticles,
      videos,
      fanClubs,
      fanClubPostsByClub,
      feedMode,
      setFeedMode,
      rankedFeed,
      forYouFeed,
      followingFeed,
      followingIds,
      authorAffinity,
      markPostsSeen,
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
      bookmarkFolders,
      bookmarkFolderAssignments,
      createBookmarkFolder,
      renameBookmarkFolder,
      deleteBookmarkFolder,
      setPostBookmarkFolder,
      voteOnPoll,
      toggleArticleLike,
      toggleArticleRepost,
      toggleArticleBookmark,
      toggleVideoLike,
      toggleVideoSave,
      getVideoById,
      createFanClub,
      toggleFanClubMembership,
      createFanClubPost,
      toggleFanClubPostLike,
      getFanClubPostComments,
      createFanClubPostComment,
      deleteFanClubPostComment,
      getFanClubById,
      searchFanClubs,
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
      blockedUserIds,
      mutedUserIds,
      blockedUsers,
      mutedUsers,
      reportPost,
      reportUser,
      reportLibepediaPage,
      blockUser,
      unblockUser,
      muteUser,
      unmuteUser,
    }),
    [
      repos.mode,
      isLoading,
      isRanking,
      isRefreshing,
      currentUser,
      data.account,
      data.ownProfiles,
      switchProfile,
      createProfile,
      deleteProfile,
      suggestedUsers,
      trends,
      notifications,
      unreadNotificationsCount,
      data.conversations,
      unreadMessagesCount,
      loadMessageThread,
      sendDirectMessage,
      visiblePosts,
      publishedArticles,
      myArticles,
      videos,
      fanClubs,
      fanClubPostsByClub,
      feedMode,
      setFeedMode,
      rankedFeed,
      forYouFeed,
      followingFeed,
      followingIds,
      authorAffinity,
      markPostsSeen,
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
      bookmarkFolders,
      bookmarkFolderAssignments,
      createBookmarkFolder,
      renameBookmarkFolder,
      deleteBookmarkFolder,
      setPostBookmarkFolder,
      voteOnPoll,
      toggleArticleLike,
      toggleArticleRepost,
      toggleArticleBookmark,
      toggleVideoLike,
      toggleVideoSave,
      getVideoById,
      createFanClub,
      toggleFanClubMembership,
      createFanClubPost,
      toggleFanClubPostLike,
      getFanClubPostComments,
      createFanClubPostComment,
      deleteFanClubPostComment,
      getFanClubById,
      searchFanClubs,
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
      blockedUserIds,
      mutedUserIds,
      blockedUsers,
      mutedUsers,
      reportPost,
      reportUser,
      reportLibepediaPage,
      blockUser,
      unblockUser,
      muteUser,
      unmuteUser,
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
