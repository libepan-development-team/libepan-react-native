import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { ColumnShell } from '@/components/sns/ColumnShell';
import {
  SETTINGS_SECTIONS,
  SettingsHeader,
  SettingsRow,
  type SettingsSection,
} from '@/components/sns/SettingsUI';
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
          <View style={[styles.searchBar, { backgroundColor: theme.backgroundSelected }]}>
            <AppIcon name="search" size={18} color={theme.textSecondary} />
            <TextInput
              accessibilityLabel={t('settings.searchPlaceholder')}
              value={query}
              onChangeText={setQuery}
              placeholder={t('settings.searchPlaceholder')}
              placeholderTextColor={theme.textSecondary}
              returnKeyType="search"
              autoCorrect={false}
              style={[styles.searchInput, { color: theme.text }]}
            />
            {query.length > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('settings.clearSearch')}
                hitSlop={8}
                onPress={() => setQuery('')}>
                <AppIcon name="close" size={16} color={theme.textSecondary} />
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
            <View style={styles.empty}>
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                {t('settings.noResults', { query: query.trim() })}
              </Text>
              <Text style={[styles.emptyBody, { color: theme.textSecondary }]}>
                {t('settings.noResultsHint')}
              </Text>
            </View>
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
    gap: 8,
    height: 44,
    borderRadius: 999,
    paddingHorizontal: 16,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 0,
  },
  body: { paddingTop: 8, paddingBottom: 48 },
  empty: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 32,
    paddingTop: 64,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  emptyBody: { fontSize: 14, textAlign: 'center' },
});
