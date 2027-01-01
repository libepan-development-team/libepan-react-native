import { useCallback } from 'react';

import type { DataRepositories } from '@/services/repositories';
import type { CreateProfileInput, ProfileMode, UserProfile } from '@/types/sns';
import { resolveProfileMode } from '@/utils/profileMode';
import type { FeedData } from './useFeedData';

type UseAccountActionsParams = Pick<
  FeedData,
  'setCurrentUser' | 'setOwnProfiles' | 'refresh'
> & {
  repos: DataRepositories;
  /** Keeps the persisted profile mode aligned per profile. */
  syncProfileMode: (mode: ProfileMode) => void;
};

/**
 * Account-level actions: switching between the account's profiles
 * (max 5 under one Libepan ID), creating and deleting profiles.
 * Switching reloads the whole snapshot so posts, follows,
 * notifications and fan-club state all reflect the new profile.
 */
export function useAccountActions({
  repos,
  setCurrentUser,
  setOwnProfiles,
  refresh,
  syncProfileMode,
}: UseAccountActionsParams) {
  const switchProfile = useCallback(
    async (profileId: string): Promise<UserProfile | null> => {
      const profile = await repos.accounts.switchProfile(profileId);
      // Reflect identity immediately, then reload everything else as
      // the new profile (follows, notifications, fan clubs, ...).
      setCurrentUser(profile);
      syncProfileMode(resolveProfileMode(profile));
      await refresh();
      return profile;
    },
    [refresh, repos, setCurrentUser, syncProfileMode]
  );

  const createProfile = useCallback(
    async (input: CreateProfileInput): Promise<UserProfile | null> => {
      const profile = await repos.accounts.createProfile(input);
      setOwnProfiles((profiles) => [...profiles, profile]);
      return profile;
    },
    [repos, setOwnProfiles]
  );

  const deleteProfile = useCallback(
    async (profileId: string): Promise<UserProfile | null> => {
      const active = await repos.accounts.deleteProfile(profileId);
      setOwnProfiles((profiles) => profiles.filter((profile) => profile.id !== profileId));
      setCurrentUser(active);
      syncProfileMode(resolveProfileMode(active));
      // Content owned by the deleted profile is gone; reload as active.
      await refresh();
      return active;
    },
    [refresh, repos, setCurrentUser, setOwnProfiles, syncProfileMode]
  );

  return { switchProfile, createProfile, deleteProfile };
}
