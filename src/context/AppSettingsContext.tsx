import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Platform, useColorScheme as useSystemColorScheme } from 'react-native';

import { isLanguagePreference, type LanguagePreference } from '@/i18n/locales';
import type { ProfileMode } from '@/types/sns';
import { isProfileMode } from '@/utils/profileMode';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface NotificationSettings {
  likes: boolean;
  follows: boolean;
  mentions: boolean;
  reposts: boolean;
}

interface AppSettingsContextValue {
  themePreference: ThemePreference;
  setThemePreference: (preference: ThemePreference) => void;
  /** Resolved scheme after applying the preference to the system scheme. */
  colorScheme: 'light' | 'dark';
  notificationSettings: NotificationSettings;
  setNotificationSetting: (key: keyof NotificationSettings, value: boolean) => void;
  /** Active profile's mode, persisted so a reload keeps it (incl. creator). */
  profileMode: ProfileMode;
  setProfileMode: (mode: ProfileMode) => void;
  languagePreference: LanguagePreference;
  setLanguagePreference: (preference: LanguagePreference) => void;
}

const AppSettingsContext = createContext<AppSettingsContextValue | null>(null);

const STORAGE_KEY = 'libepan:app-settings:v1';

interface PersistedSettings {
  themePreference: ThemePreference;
  notificationSettings: NotificationSettings;
  profileMode: ProfileMode;
  languagePreference: LanguagePreference;
}

/** Shape written by older builds, before the three-way profile mode. */
interface LegacyPersistedSettings extends Partial<PersistedSettings> {
  isPrivateAccount?: boolean;
}

const DEFAULT_SETTINGS: PersistedSettings = {
  themePreference: 'system',
  notificationSettings: { likes: true, follows: true, mentions: true, reposts: false },
  profileMode: 'public',
  languagePreference: 'system',
};

function loadPersistedSettings(): PersistedSettings {
  // Web persists to localStorage; native keeps settings in memory for now
  // (no AsyncStorage dependency in the project yet).
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') {
    return DEFAULT_SETTINGS;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as LegacyPersistedSettings;
    return {
      themePreference:
        parsed.themePreference === 'light' || parsed.themePreference === 'dark'
          ? parsed.themePreference
          : 'system',
      notificationSettings: {
        ...DEFAULT_SETTINGS.notificationSettings,
        ...parsed.notificationSettings,
      },
      // Legacy boolean migrates: true -> private, false/missing -> public.
      profileMode: isProfileMode(parsed.profileMode)
        ? parsed.profileMode
        : parsed.isPrivateAccount
          ? 'private'
          : 'public',
      languagePreference: isLanguagePreference(parsed.languagePreference)
        ? parsed.languagePreference
        : 'system',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function persistSettings(settings: PersistedSettings) {
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage may be unavailable (private mode etc.); settings still apply in memory.
  }
}

export function AppSettingsProvider({ children }: { children: ReactNode }) {
  const systemScheme = useSystemColorScheme();
  const [settings, setSettings] = useState<PersistedSettings>(loadPersistedSettings);

  const update = useCallback((patch: Partial<PersistedSettings>) => {
    setSettings((previous) => {
      const next = { ...previous, ...patch };
      persistSettings(next);
      return next;
    });
  }, []);

  const setThemePreference = useCallback(
    (themePreference: ThemePreference) => update({ themePreference }),
    [update]
  );

  const setNotificationSetting = useCallback(
    (key: keyof NotificationSettings, value: boolean) => {
      setSettings((previous) => {
        const next: PersistedSettings = {
          ...previous,
          notificationSettings: { ...previous.notificationSettings, [key]: value },
        };
        persistSettings(next);
        return next;
      });
    },
    []
  );

  const setProfileMode = useCallback(
    (profileMode: ProfileMode) => update({ profileMode }),
    [update]
  );

  const setLanguagePreference = useCallback(
    (languagePreference: LanguagePreference) => update({ languagePreference }),
    [update]
  );

  const colorScheme: 'light' | 'dark' =
    settings.themePreference === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : settings.themePreference;

  const value = useMemo<AppSettingsContextValue>(
    () => ({
      themePreference: settings.themePreference,
      setThemePreference,
      colorScheme,
      notificationSettings: settings.notificationSettings,
      setNotificationSetting,
      profileMode: settings.profileMode,
      setProfileMode,
      languagePreference: settings.languagePreference,
      setLanguagePreference,
    }),
    [
      settings,
      setThemePreference,
      colorScheme,
      setNotificationSetting,
      setProfileMode,
      setLanguagePreference,
    ]
  );

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>;
}

export function useAppSettings(): AppSettingsContextValue {
  const ctx = useContext(AppSettingsContext);
  if (!ctx) {
    throw new Error('useAppSettings must be used within an AppSettingsProvider');
  }
  return ctx;
}

/** Resolved color scheme honoring the user's theme preference. */
export function useResolvedColorScheme(): 'light' | 'dark' {
  const ctx = useContext(AppSettingsContext);
  const systemScheme = useSystemColorScheme();
  if (ctx) return ctx.colorScheme;
  return systemScheme === 'dark' ? 'dark' : 'light';
}
