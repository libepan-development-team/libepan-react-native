import { router } from 'expo-router';

import type { TranslationKey } from '@/i18n';

import type { AppIconName } from './AppIcon';

export type NavDestinationId =
  | 'home'
  | 'explore'
  | 'notifications'
  | 'messages'
  | 'bookmarks'
  | 'article'
  | 'fanClubs'
  | 'libepedia'
  | 'creatorHub'
  | 'profile'
  | 'settings';

export interface NavDestination {
  id: NavDestinationId;
  labelKey: TranslationKey;
  icon: AppIconName;
  activeIcon?: AppIconName;
  isActive: (pathname: string) => boolean;
  navigate: () => void;
}

/**
 * Single source of truth for sidebar destinations, shared by the
 * slide-out SideDrawer (mobile) and the DesktopSidebar (wide web).
 * Each surface picks its own subset and order.
 */
export const NAV_DESTINATIONS: Record<NavDestinationId, NavDestination> = {
  home: {
    id: 'home',
    labelKey: 'nav.home',
    icon: 'home',
    activeIcon: 'homeFilled',
    isActive: (p) => p === '/',
    navigate: () => router.push('/'),
  },
  explore: {
    id: 'explore',
    labelKey: 'nav.search',
    icon: 'search',
    isActive: (p) => p.startsWith('/explore') || p.startsWith('/hashtag'),
    navigate: () => router.push('/explore'),
  },
  notifications: {
    id: 'notifications',
    labelKey: 'nav.notifications',
    icon: 'notifications',
    activeIcon: 'notificationsFilled',
    isActive: (p) => p.startsWith('/notifications'),
    navigate: () => router.push('/notifications'),
  },
  messages: {
    id: 'messages',
    labelKey: 'nav.messages',
    icon: 'mail',
    activeIcon: 'mailFilled',
    isActive: (p) => p.startsWith('/messages'),
    navigate: () => router.push('/messages'),
  },
  bookmarks: {
    id: 'bookmarks',
    labelKey: 'nav.bookmarks',
    icon: 'bookmark',
    activeIcon: 'bookmarkFilled',
    isActive: () => false,
    navigate: () => router.push({ pathname: '/profile', params: { tab: 'bookmarks' } }),
  },
  article: {
    id: 'article',
    labelKey: 'nav.writeArticle',
    icon: 'article',
    isActive: (p) => p.startsWith('/article/new'),
    navigate: () => router.push('/article/new'),
  },
  fanClubs: {
    id: 'fanClubs',
    labelKey: 'nav.fanClubs',
    icon: 'fanClub',
    isActive: (p) => p.startsWith('/fan-clubs'),
    navigate: () => router.push('/fan-clubs'),
  },
  libepedia: {
    id: 'libepedia',
    labelKey: 'nav.libepedia',
    icon: 'libepedia',
    isActive: (p) => p.startsWith('/libepedia'),
    navigate: () => router.push('/libepedia'),
  },
  creatorHub: {
    id: 'creatorHub',
    labelKey: 'nav.creatorHub',
    icon: 'insights',
    activeIcon: 'insightsFilled',
    isActive: (p) => p.startsWith('/creator'),
    navigate: () => router.push('/creator'),
  },
  profile: {
    id: 'profile',
    labelKey: 'nav.profile',
    icon: 'person',
    activeIcon: 'personFilled',
    isActive: (p) => p === '/profile' || p.startsWith('/profile/'),
    navigate: () => router.push('/profile'),
  },
  settings: {
    id: 'settings',
    labelKey: 'nav.settings',
    icon: 'settings',
    isActive: (p) => p.startsWith('/settings'),
    navigate: () => router.push('/settings'),
  },
};

/** Unread-count badge label, optionally capped at "9+". */
export function unreadBadge(count: number, capAtNine = false): string | undefined {
  if (count <= 0) return undefined;
  return capAtNine && count > 9 ? '9+' : String(count);
}
