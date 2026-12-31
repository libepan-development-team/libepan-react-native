import { useCallback } from 'react';

import type { DataRepositories } from '@/services/repositories';
import type { VideoPost } from '@/types/sns';
import type { FeedData } from './useFeedData';

type UseVideoActionsParams = Pick<FeedData, 'currentUser' | 'setVideos'> & {
  repos: DataRepositories;
};

/**
 * Video like/save. Unlike posts/articles these patch local state from the
 * toggle result instead of resyncing, so playback state is not disturbed.
 */
export function useVideoActions({ repos, currentUser, setVideos }: UseVideoActionsParams) {
  const patchVideo = useCallback(
    (videoId: string, patch: (video: VideoPost) => VideoPost) => {
      setVideos((prev) => prev.map((v) => (v.id === videoId ? patch(v) : v)));
    },
    [setVideos]
  );

  const toggleVideoLike = useCallback(
    async (videoId: string) => {
      if (!currentUser) return;
      const result = await repos.videos.toggleLike(videoId, currentUser.id);
      patchVideo(videoId, (v) => ({
        ...v,
        stats: { ...v.stats, likes: result.count },
        viewerState: { ...v.viewerState, liked: result.active },
      }));
    },
    [currentUser, patchVideo, repos]
  );

  const toggleVideoSave = useCallback(
    async (videoId: string) => {
      if (!currentUser) return;
      const result = await repos.videos.toggleSave(videoId, currentUser.id);
      patchVideo(videoId, (v) => ({
        ...v,
        viewerState: { ...v.viewerState, saved: result.active },
      }));
    },
    [currentUser, patchVideo, repos]
  );

  return { toggleVideoLike, toggleVideoSave };
}
