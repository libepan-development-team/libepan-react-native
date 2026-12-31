import { router } from 'expo-router';
import { useState } from 'react';
import {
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
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { Radius } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

const AVATAR_COLORS = [
  '#1D9BF0',
  '#E11D48',
  '#059669',
  '#7C3AED',
  '#D97706',
  '#0EA5E9',
  '#2563EB',
  '#DB2777',
];

const BANNER_COLORS = [
  '#0F4C81',
  '#881337',
  '#064E3B',
  '#4C1D95',
  '#78350F',
  '#0C4A6E',
  '#1E3A8A',
  '#831843',
];

const HANDLE_PATTERN = /^[A-Za-z0-9_]+$/;
const MAX_DISPLAY_NAME = 50;
const MAX_HANDLE = 15;
const MAX_BIO = 160;

export default function EditProfileScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { currentUser, updateProfile } = useFeed();

  const [displayName, setDisplayName] = useState(currentUser?.displayName ?? '');
  const [handle, setHandle] = useState(currentUser?.handle ?? '');
  const [bio, setBio] = useState(currentUser?.bio ?? '');
  const [avatarColor, setAvatarColor] = useState(currentUser?.avatarColor ?? AVATAR_COLORS[0]);
  const [bannerColor, setBannerColor] = useState(currentUser?.bannerColor ?? BANNER_COLORS[0]);
  const [saving, setSaving] = useState(false);

  const trimmedName = displayName.trim();
  const trimmedHandle = handle.trim().replace(/^@/, '');
  const nameError = trimmedName.length === 0 ? t('profileEdit.nameRequired') : null;
  const handleError =
    trimmedHandle.length === 0
      ? t('profileEdit.usernameRequired')
      : !HANDLE_PATTERN.test(trimmedHandle)
        ? t('profileEdit.usernameInvalid')
        : null;
  const canSave = !nameError && !handleError && !saving;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await updateProfile({
        displayName: trimmedName,
        handle: trimmedHandle,
        bio: bio.trim(),
        avatarColor,
        bannerColor,
      });
      router.back();
    } finally {
      setSaving(false);
    }
  };

  const renderSwatches = (
    colors: string[],
    selected: string,
    onSelect: (color: string) => void
  ) => (
    <View style={styles.swatchRow}>
      {colors.map((color) => {
        const active = color === selected;
        return (
          <Pressable
            key={color}
            onPress={() => onSelect(color)}
            accessibilityLabel={t('profileEdit.colorLabel', { color })}
            accessibilityState={{ selected: active }}
            style={[
              styles.swatch,
              { backgroundColor: color, borderColor: active ? theme.text : 'transparent' },
            ]}>
            {active && <AppIcon name="check" size={16} color="#FFFFFF" />}
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Pressable onPress={() => router.back()} hitSlop={8}>
              <Text style={[styles.cancelText, { color: theme.text }]} numberOfLines={1}>
              {t('common.cancel')}
            </Text>
            </Pressable>
            <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
              {t('profileEdit.title')}
            </Text>
            <Pressable
              onPress={() => void handleSave()}
              disabled={!canSave}
              style={({ pressed }) => [
                styles.saveBtn,
                {
                  backgroundColor: theme.accent,
                  opacity: !canSave ? 0.45 : pressed ? 0.8 : 1,
                },
              ]}>
              <Text style={styles.saveBtnText} numberOfLines={1}>
                {t('common.save')}
              </Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <View style={[styles.previewBanner, { backgroundColor: bannerColor }]} />
            <View style={styles.previewAvatarRow}>
              <Avatar
                name={trimmedName || currentUser?.displayName || 'L'}
                color={avatarColor}
                size={72}
                borderColor={theme.background}
                borderWidth={4}
              />
            </View>
            <View style={styles.previewText}>
              <Text style={[styles.previewName, { color: theme.text }]}>
                {trimmedName || t('profileEdit.displayName')}
              </Text>
              <Text style={[styles.previewHandle, { color: theme.textSecondary }]}>
                @{trimmedHandle || 'username'}
              </Text>
              {bio.trim().length > 0 && (
                <Text style={[styles.previewBio, { color: theme.text }]}>{bio.trim()}</Text>
              )}
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>
                {t('profileEdit.displayName')}
              </Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder={t('profileEdit.displayName')}
                placeholderTextColor={theme.textSecondary}
                maxLength={MAX_DISPLAY_NAME}
                style={[
                  styles.input,
                  {
                    color: theme.text,
                    borderColor: nameError ? theme.like : theme.borderStrong,
                    backgroundColor: theme.backgroundElement,
                  },
                ]}
              />
              {nameError && <Text style={[styles.errorText, { color: theme.like }]}>{nameError}</Text>}
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>
                {t('profileEdit.username')}
              </Text>
              <View
                style={[
                  styles.handleInputWrap,
                  {
                    borderColor: handleError ? theme.like : theme.borderStrong,
                    backgroundColor: theme.backgroundElement,
                  },
                ]}>
                <Text style={[styles.handlePrefix, { color: theme.textSecondary }]}>@</Text>
                <TextInput
                  value={handle}
                  onChangeText={setHandle}
                  placeholder="username"
                  placeholderTextColor={theme.textSecondary}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={MAX_HANDLE}
                  style={[styles.handleInput, { color: theme.text }]}
                />
              </View>
              {handleError && (
                <Text style={[styles.errorText, { color: theme.like }]}>{handleError}</Text>
              )}
            </View>

            <View style={styles.field}>
              <View style={styles.labelRow}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  {t('profileEdit.bio')}
                </Text>
                <Text style={[styles.counter, { color: theme.textSecondary }]}>
                  {bio.length}/{MAX_BIO}
                </Text>
              </View>
              <TextInput
                value={bio}
                onChangeText={setBio}
                placeholder={t('profileEdit.bioPlaceholder')}
                placeholderTextColor={theme.textSecondary}
                multiline
                maxLength={MAX_BIO}
                style={[
                  styles.input,
                  styles.bioInput,
                  {
                    color: theme.text,
                    borderColor: theme.borderStrong,
                    backgroundColor: theme.backgroundElement,
                  },
                ]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>
                {t('profileEdit.avatarColor')}
              </Text>
              {renderSwatches(AVATAR_COLORS, avatarColor, setAvatarColor)}
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>
                {t('profileEdit.bannerColor')}
              </Text>
              {renderSwatches(BANNER_COLORS, bannerColor, setBannerColor)}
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
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '500',
  },
  headerTitle: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '800',
  },
  saveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  body: {
    padding: 16,
    paddingBottom: 40,
    gap: 18,
  },
  previewBanner: {
    height: 96,
    borderRadius: Radius.large,
  },
  previewAvatarRow: {
    marginTop: -52,
    paddingHorizontal: 12,
  },
  previewText: {
    marginTop: -10,
    paddingHorizontal: 4,
    gap: 2,
  },
  previewName: {
    fontSize: 19,
    fontWeight: '800',
  },
  previewHandle: {
    fontSize: 14,
  },
  previewBio: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
  },
  field: {
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
  counter: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  input: {
    borderWidth: 1,
    borderRadius: Radius.medium,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  handleInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radius.medium,
    paddingHorizontal: 14,
  },
  handlePrefix: {
    fontSize: 15,
    fontWeight: '600',
  },
  handleInput: {
    flex: 1,
    paddingVertical: 12,
    paddingLeft: 2,
    fontSize: 15,
  },
  bioInput: {
    minHeight: 96,
    textAlignVertical: 'top',
    lineHeight: 21,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
