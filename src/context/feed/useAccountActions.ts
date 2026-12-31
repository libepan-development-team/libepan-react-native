import { useCallback } from 'react';

import type { DataRepositories } from '@/services/repositories';
import type { CreateProfileInput, UserProfile } from '@/types/sns';
import type { FeedData } from './useFeedData';

type UseAccountActionsParams = Pick<
  FeedData,
  'setCurrentUser' | 'setOwnProfiles' | 'refresh'
> & {
  repos: DataRepositories;
  /** Keeps the persisted private-account toggle aligned per profile. */
  syncPrivateSetting: (isPrivate: boolean) => void;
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
  syncPrivateSetting,
}: UseAccountActionsParams) {
  const switchProfile = useCallback(
    async (profileId: string): Promise<UserProfile | null> => {
      const profile = await repos.accounts.switchProfile(profileId);
      // Reflect identity immediately, then reload everything else as
      // the new profile (follows, notifications, fan clubs, ...).
      setCurrentUser(profile);
      syncPrivateSetting(Boolean(profile.isPrivate));
      await refresh();
      return profile;
    },
    [refresh, repos, setCurrentUser, syncPrivateSetting]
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
      syncPrivateSetting(Boolean(active.isPrivate));
      // Content owned by the deleted profile is gone; reload as active.
      await refresh();
      return active;
    },
    [refresh, repos, setCurrentUser, setOwnProfiles, syncPrivateSetting]
  );

  return { switchProfile, createProfile, deleteProfile };
}
