import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EmptyState } from '@/components/sns/EmptyState';
import { FanClubCard } from '@/components/sns/FanClubCard';
import { SidebarTrigger } from '@/components/sns/SidebarTrigger';
import { Hairline, IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

/** Fan club discovery: search plus joined / recommended sections. */
export default function FanClubsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { fanClubs, searchFanClubs } = useFeed();
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const isSearching = query.trim().length > 0;
  const results = useMemo(() => searchFanClubs(query), [query, searchFanClubs]);
  const joined = useMemo(() => fanClubs.filter((c) => c.isMember), [fanClubs]);
  const recommended = useMemo(() => fanClubs.filter((c) => !c.isMember), [fanClubs]);

  const sectionHeader = (title: string) => (
    <View style={[styles.sectionHeader, { borderBottomColor: theme.border }]}>
      <AppIcon name="fanClub" size={IconSize.small} color={theme.accent} />
      <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
        {title}
      </Text>
    </View>
  );

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <SidebarTrigger />
          <Text style={[styles.headerTitle, { color: theme.text }]}>{t('fanClub.title')}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('fanClub.create')}
            hitSlop={8}
            onPress={() => router.push('/fan-clubs/new')}
            style={({ pressed }) => [
              styles.createButton,
              { backgroundColor: theme.accent },
              pressed && {
                opacity: Motion.pressedOpacity,
                transform: [{ scale: Motion.pressedScale }],
              },
            ]}>
            <AppIcon name="add" size={IconSize.small} color={theme.inverseText} />
            <Text style={[styles.createText, { color: theme.inverseText }]}>
              {t('fanClub.createButton')}
            </Text>
          </Pressable>
        </View>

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
              placeholder={t('fanClub.searchPlaceholder')}
              placeholderTextColor={theme.textSecondary}
              style={[styles.searchInput, { color: theme.text }]}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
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

        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {isSearching ? (
            results.length === 0 ? (
              <EmptyState icon="fanClub" title={t('fanClub.emptySearch')} />
            ) : (
              results.map((club) => <FanClubCard key={club.id} club={club} />)
            )
          ) : (
            <>
              {joined.length > 0 && (
                <>
                  {sectionHeader(t('fanClub.joined'))}
                  {joined.map((club) => (
                    <FanClubCard key={club.id} club={club} />
                  ))}
                </>
              )}
              {recommended.length > 0 && (
                <>
                  {sectionHeader(t('fanClub.recommended'))}
                  {recommended.map((club) => (
                    <FanClubCard key={club.id} club={club} />
                  ))}
                </>
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: Hairline,
  },
  headerTitle: {
    flex: 1,
    ...Typography.headline,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
  },
  createText: {
    ...Typography.subheadStrong,
  },
  searchWrap: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    height: TouchTarget,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    borderWidth: 1,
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
    padding: 0,
  },
  scrollContent: {
    paddingBottom: Spacing.xxxl,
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
});
