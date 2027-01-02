import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LibepediaPageRow } from '@/components/libepedia/LibepediaPageRow';
import { AppIcon } from '@/components/sns/AppIcon';
import { AppRefreshControl } from '@/components/sns/AppRefreshControl';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EmptyState } from '@/components/sns/EmptyState';
import { SidebarTrigger } from '@/components/sns/SidebarTrigger';
import {
  Hairline,
  IconSize,
  Motion,
  Radius,
  Spacing,
  TouchTarget,
  Typography,
} from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { getRepositories } from '@/services/repositories';
import type { LibepediaPageSummary } from '@/types/sns';
import { canEditLibepedia } from '@/utils/libepedia';

/**
 * LibePedia top: search plus most recently updated pages. Everyone can
 * read; creating/editing needs a public/creator profile.
 */
export default function LibepediaTopScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { currentUser } = useFeed();
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [recent, setRecent] = useState<LibepediaPageSummary[] | null>(null);
  const [searchState, setSearchState] = useState<{ query: string; pages: LibepediaPageSummary[] }>({ query: '', pages: [] });
  const [loadFailed, setLoadFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const canEdit = canEditLibepedia(currentUser);
  const isSearching = query.trim().length > 0;

  const loadRecent = useCallback(async () => {
    try {
      const pages = await getRepositories().libepedia.listRecentPages();
      setRecent(pages);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
      setRecent((prev) => prev ?? []);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadRecent();
    }, [loadRecent])
  );

  useEffect(() => {
    if (!isSearching) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      getRepositories()
        .libepedia.searchPages(query)
        .then((pages) => {
          if (!cancelled) setSearchState({ query, pages });
        })
        .catch(() => {
          if (!cancelled) setSearchState({ query, pages: [] });
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, isSearching]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadRecent();
    } finally {
      setRefreshing(false);
    }
  }, [loadRecent]);

  const results = searchState.query === query ? searchState.pages : [];
  const pages = isSearching ? results : (recent ?? []);

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <SidebarTrigger />
          <Text style={[styles.headerTitle, { color: theme.text }]}>
            {t('nav.libepedia')}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('libepedia.createPage')}
            hitSlop={8}
            onPress={() => router.push('/libepedia/new')}
            style={({ pressed }) => [
              styles.createButton,
              {
                backgroundColor: theme.accent,
                opacity: pressed ? Motion.pressedOpacity : 1,
              },
            ]}>
            <AppIcon name="add" size={IconSize.small} color={theme.inverseText} />
            <Text style={[styles.createText, { color: theme.inverseText }]}>
              {t('libepedia.createPage')}
            </Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <AppRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }>
          <Text style={[styles.tagline, { color: theme.textSecondary }]}>
            {t('libepedia.tagline')}
          </Text>

          <View style={styles.searchWrap}>
            <View
              style={[
                styles.searchBox,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: searchFocused ? theme.accent : 'transparent',
                },
              ]}>
              <AppIcon name="search" size={IconSize.small} color={theme.textSecondary} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t('libepedia.searchPlaceholder')}
                placeholderTextColor={theme.textSecondary}
                style={[styles.searchInput, { color: theme.text }]}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                accessibilityLabel={t('libepedia.searchPlaceholder')}
              />
              {isSearching && (
                <Pressable
                  onPress={() => setQuery('')}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t('settings.clearSearch')}
                  style={({ pressed }) => [
                    styles.clearButton,
                    { backgroundColor: theme.backgroundSelected },
                    pressed && { opacity: Motion.pressedOpacity },
                  ]}>
                  <AppIcon name="close" size={14} color={theme.textSecondary} />
                </Pressable>
              )}
            </View>
          </View>

          {!canEdit && (
            <Text style={[styles.notice, { color: theme.textSecondary }]}>
              {t('libepedia.privateProfileNotice')}
            </Text>
          )}

          <View style={[styles.sectionHeader, { borderBottomColor: theme.border }]}>
            <AppIcon name="libepedia" size={IconSize.small} color={theme.accent} />
            <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
              {isSearching
                ? t('nav.libepedia')
                : t('libepedia.recentlyUpdated')}
            </Text>
          </View>

          {recent === null && !isSearching ? (
            <ActivityIndicator style={styles.loading} color={theme.accent} />
          ) : loadFailed && pages.length === 0 ? (
            <EmptyState icon="libepedia" message={t('common.loadFailed')}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('common.retry')}
                onPress={() => void loadRecent()}
                style={[styles.retryButton, { backgroundColor: theme.accent }]}>
                <Text style={[styles.retryText, { color: theme.inverseText }]}>
                  {t('common.retry')}
                </Text>
              </Pressable>
            </EmptyState>
          ) : pages.length === 0 ? (
            <EmptyState
              icon="libepedia"
              message={
                isSearching ? t('libepedia.noSearchResults') : t('libepedia.noPages')
              }
            />
          ) : (
            pages.map((page) => <LibepediaPageRow key={page.id} page={page} />)
          )}
        </ScrollView>
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: Hairline,
  },
  headerTitle: {
    ...Typography.headline,
    flex: 1,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    minHeight: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
  },
  createText: {
    ...Typography.subheadStrong,
  },
  scrollContent: {
    paddingBottom: Spacing.xxxl,
  },
  tagline: {
    ...Typography.subhead,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  searchWrap: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    height: TouchTarget,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    ...Typography.callout,
  },
  clearButton: {
    width: 24,
    height: 24,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notice: {
    ...Typography.footnote,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: Hairline,
  },
  sectionTitle: {
    ...Typography.headline,
  },
  loading: {
    paddingVertical: Spacing.xxxl,
  },
  retryButton: {
    minHeight: TouchTarget,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
  },
  retryText: {
    ...Typography.bodyStrong,
  },
});
