import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EmptyState } from '@/components/sns/EmptyState';
import {
  SETTINGS_SECTIONS,
  SettingsHeader,
  SettingsRow,
  type SettingsSection,
} from '@/components/sns/SettingsUI';
import { IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useAppSettings } from '@/context/AppSettingsContext';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { LOCALE_INFO, useTranslation } from '@/i18n';

export default function SettingsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { currentUser } = useFeed();
  const { languagePreference } = useAppSettings();
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const languageValue =
    languagePreference === 'system'
      ? t('settings.languageSystem')
      : (LOCALE_INFO.find((info) => info.locale === languagePreference)?.nativeName ??
        languagePreference);

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return SETTINGS_SECTIONS.map((section) => ({ section, matchedKeyword: undefined }));
    }
    const matched: { section: SettingsSection; matchedKeyword?: string }[] = [];
    for (const section of SETTINGS_SECTIONS) {
      if (t(section.labelKey).toLowerCase().includes(normalized)) {
        matched.push({ section });
        continue;
      }
      const keyword = section.keywords.find((item) => item.toLowerCase().includes(normalized));
      if (keyword) {
        matched.push({ section, matchedKeyword: keyword });
      }
    }
    return matched;
  }, [query, t]);

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <SettingsHeader>
          <View
            style={[
              styles.searchBar,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: searchFocused ? theme.accent : 'transparent',
              },
            ]}>
            <AppIcon name="search" size={IconSize.small} color={theme.textSecondary} />
            <TextInput
              accessibilityLabel={t('settings.searchPlaceholder')}
              value={query}
              onChangeText={setQuery}
              placeholder={t('settings.searchPlaceholder')}
              placeholderTextColor={theme.textSecondary}
              returnKeyType="search"
              autoCorrect={false}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              style={[styles.searchInput, { color: theme.text }]}
            />
            {query.length > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('settings.clearSearch')}
                hitSlop={8}
                onPress={() => setQuery('')}
                style={({ pressed }) => [
                  styles.clearButton,
                  { backgroundColor: theme.backgroundSelected },
                  pressed && { opacity: Motion.pressedOpacity },
                ]}>
                <AppIcon name="close" size={14} color={theme.textSecondary} />
              </Pressable>
            )}
          </View>
        </SettingsHeader>

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {results.map(({ section, matchedKeyword }) => (
            <SettingsRow
              key={section.id}
              icon={section.icon}
              label={t(section.labelKey)}
              subtitle={matchedKeyword}
              value={
                section.id === 'account' && currentUser
                  ? `@${currentUser.handle}`
                  : section.id === 'language'
                    ? languageValue
                    : undefined
              }
              onPress={() => router.push(`/settings/${section.id}`)}
            />
          ))}
          {results.length === 0 && (
            <EmptyState
              icon="search"
              title={t('settings.noResults', { query: query.trim() })}
              message={t('settings.noResultsHint')}
              style={styles.empty}
            />
          )}
        </ScrollView>
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    height: TouchTarget,
    borderRadius: Radius.pill,
    borderWidth: 1,
    paddingHorizontal: Spacing.lg,
  },
  clearButton: {
    width: 24,
    height: 24,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInput: {
    flex: 1,
    ...Typography.callout,
    paddingVertical: 0,
  },
  body: { paddingTop: Spacing.sm, paddingBottom: 48 },
  empty: {
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xxxl,
    paddingTop: 64,
  },
});
