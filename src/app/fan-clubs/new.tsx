import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EmptyState } from '@/components/sns/EmptyState';
import { CoverImagePicker } from '@/components/sns/CoverImagePicker';
import { FAN_CLUB_CATEGORY_KEYS } from '@/components/sns/FanClubCard';
import { Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { FanClubCategory } from '@/types/sns';
import { isCoverUploadError } from '@/utils/coverImage';
import { resolveProfileMode } from '@/utils/profileMode';

const COVER_THEMES: { colors: [string, string]; iconColor: string }[] = [
  { colors: ['#0F4C81', '#1D9BF0'], iconColor: '#1D9BF0' },
  { colors: ['#881337', '#E11D48'], iconColor: '#E11D48' },
  { colors: ['#064E3B', '#059669'], iconColor: '#059669' },
  { colors: ['#4C1D95', '#7C3AED'], iconColor: '#7C3AED' },
  { colors: ['#78350F', '#D97706'], iconColor: '#D97706' },
  { colors: ['#0C4A6E', '#0EA5E9'], iconColor: '#0EA5E9' },
  { colors: ['#831843', '#DB2777'], iconColor: '#DB2777' },
  { colors: ['#14532D', '#16A34A'], iconColor: '#16A34A' },
];

const CATEGORIES: FanClubCategory[] = ['music', 'creator', 'tech', 'lifestyle', 'game', 'other'];
const MAX_NAME = 50;
const MAX_DESCRIPTION = 200;

export default function NewFanClubScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { createFanClub, currentUser, fanClubs } = useFeed();
  // One fan club per profile: owners cannot create a second one.
  const ownedClub = fanClubs.find((c) => c.isOwner) ?? null;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(null);
  const [category, setCategory] = useState<FanClubCategory>('creator');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const trimmedName = name.trim();
  const canCreate = trimmedName.length > 0 && !creating;
  // Cover colors stay as the fallback when no image is uploaded.
  const selectedTheme = COVER_THEMES[0];

  const handleCreate = async () => {
    if (!canCreate) return;
    setCreating(true);
    setCreateError(null);
    try {
      const club = await createFanClub({
        name: trimmedName,
        description: description.trim(),
        coverColors: selectedTheme.colors,
        coverImageUrl,
        iconColor: selectedTheme.iconColor,
        category,
      });
      if (club) {
        router.replace(`/fan-clubs/${club.id}`);
      } else {
        router.back();
      }
    } catch (error) {
      // e.g. the one-club-per-profile limit in the repository layer, or
      // a cover upload failure (retry, or remove the image and create).
      setCreateError(
        isCoverUploadError(error) ? t('cover.uploadFailed') : t('fanClub.createFailed')
      );
    } finally {
      setCreating(false);
    }
  };

  // Creator-mode only: other modes can join and explore, not create.
  if (!ownedClub && resolveProfileMode(currentUser) !== 'creator') {
    return (
      <ColumnShell>
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              hitSlop={8}
              onPress={() => router.back()}
              style={({ pressed }) => pressed && { opacity: 0.6 }}>
              <AppIcon name="close" size={22} color={theme.text} />
            </Pressable>
            <Text style={[styles.headerTitle, { color: theme.text }]}>
              {t('fanClub.create')}
            </Text>
          </View>
          <EmptyState
            icon="insights"
            title={t('fanClub.creatorOnlyTitle')}
            message={t('fanClub.creatorOnlyBody')}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('fanClub.creatorOnlyAction')}
              onPress={() => router.replace('/settings/privacy')}
              style={({ pressed }) => [
                styles.myClubButton,
                { backgroundColor: theme.accent },
                pressed && {
                  opacity: Motion.pressedOpacity,
                  transform: [{ scale: Motion.pressedScale }],
                },
              ]}>
              <Text style={[styles.myClubText, { color: theme.inverseText }]}>
                {t('fanClub.creatorOnlyAction')}
              </Text>
            </Pressable>
          </EmptyState>
        </SafeAreaView>
      </ColumnShell>
    );
  }

  if (ownedClub) {
    return (
      <ColumnShell>
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              hitSlop={8}
              onPress={() => router.back()}
              style={({ pressed }) => pressed && { opacity: 0.6 }}>
              <AppIcon name="close" size={22} color={theme.text} />
            </Pressable>
            <Text style={[styles.headerTitle, { color: theme.text }]}>
              {t('fanClub.create')}
            </Text>
          </View>
          <EmptyState
            icon="fanClub"
            title={t('fanClub.onePerProfileTitle')}
            message={t('fanClub.onePerProfile', { name: ownedClub.name })}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('fanClub.goToMyClub')}
              onPress={() => router.replace(`/fan-clubs/${ownedClub.id}`)}
              style={({ pressed }) => [
                styles.myClubButton,
                { backgroundColor: theme.accent },
                pressed && {
                  opacity: Motion.pressedOpacity,
                  transform: [{ scale: Motion.pressedScale }],
                },
              ]}>
              <Text style={[styles.myClubText, { color: theme.inverseText }]}>
                {t('fanClub.goToMyClub')}
              </Text>
            </Pressable>
          </EmptyState>
        </SafeAreaView>
      </ColumnShell>
    );
  }

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            hitSlop={8}
            onPress={() => router.back()}
            style={({ pressed }) => pressed && { opacity: 0.6 }}>
            <AppIcon name="close" size={22} color={theme.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: theme.text }]}>{t('fanClub.create')}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('fanClub.createButton')}
            accessibilityState={{ disabled: !canCreate }}
            disabled={!canCreate}
            onPress={handleCreate}
            style={({ pressed }) => [
              styles.createButton,
              { backgroundColor: canCreate ? theme.accent : theme.backgroundSelected },
              pressed && canCreate && { opacity: 0.8 },
            ]}>
            {creating ? (
              <ActivityIndicator size="small" color={theme.inverseText} />
            ) : (
              <Text
                style={[
                  styles.createText,
                  { color: canCreate ? theme.inverseText : theme.textSecondary },
                ]}>
                {t('fanClub.createButton')}
              </Text>
            )}
          </Pressable>
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            <CoverImagePicker
              coverColors={selectedTheme.colors}
              coverImageUrl={coverImageUrl}
              onChange={setCoverImageUrl}
              height={120}
            />
            <View style={styles.iconOverlap}>
              <View
                style={[
                  styles.iconCircle,
                  { backgroundColor: selectedTheme.iconColor, borderColor: theme.background },
                ]}>
                <AppIcon name="fanClub" size={34} color="#FFFFFF" />
              </View>
            </View>

            <View style={styles.form}>
              <Text style={[styles.label, { color: theme.text }]}>{t('fanClub.nameLabel')}</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder={t('fanClub.namePlaceholder')}
                placeholderTextColor={theme.textSecondary}
                maxLength={MAX_NAME}
                style={[
                  styles.input,
                  { color: theme.text, borderColor: theme.borderStrong },
                ]}
              />
              {trimmedName.length === 0 && name.length > 0 ? (
                <Text style={[styles.error, { color: theme.like }]}>
                  {t('fanClub.nameRequired')}
                </Text>
              ) : null}
              {createError ? (
                <Text accessibilityRole="alert" style={[styles.error, { color: theme.like }]}>
                  {createError}
                </Text>
              ) : null}

              <Text style={[styles.label, { color: theme.text }]}>
                {t('fanClub.descriptionLabel')}
              </Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder={t('fanClub.descriptionPlaceholder')}
                placeholderTextColor={theme.textSecondary}
                maxLength={MAX_DESCRIPTION}
                multiline
                style={[
                  styles.input,
                  styles.multiline,
                  { color: theme.text, borderColor: theme.borderStrong },
                ]}
              />

              <Text style={[styles.label, { color: theme.text }]}>
                {t('fanClub.categoryLabel')}
              </Text>
              <View style={styles.chipRow}>
                {CATEGORIES.map((cat) => {
                  const active = cat === category;
                  return (
                    <Pressable
                      key={cat}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => setCategory(cat)}
                      style={({ pressed }) => [
                        styles.chip,
                        {
                          backgroundColor: active ? theme.accent : theme.backgroundElement,
                          borderColor: active ? theme.accent : theme.border,
                        },
                        pressed && { opacity: 0.8 },
                      ]}>
                      <Text
                        style={[
                          styles.chipText,
                          { color: active ? theme.inverseText : theme.text },
                        ]}>
                        {t(FAN_CLUB_CATEGORY_KEYS[cat])}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
  },
  createButton: {
    minWidth: 76,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  createText: {
    fontSize: 14,
    fontWeight: '700',
  },
  scrollContent: {
    paddingBottom: 48,
  },
  iconOverlap: {
    paddingHorizontal: 16,
    marginTop: -30,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  form: {
    paddingHorizontal: 16,
    paddingTop: 18,
    gap: 10,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 8,
  },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.medium,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  multiline: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  error: {
    fontSize: 13,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  myClubButton: {
    minHeight: TouchTarget,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
  },
  myClubText: {
    ...Typography.subheadStrong,
  },
});
