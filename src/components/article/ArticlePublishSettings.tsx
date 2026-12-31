import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { NativeSwitch } from '@/components/sns/NativeSwitch';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { isValidHashtagName, normalizeHashtagKey } from '@/utils/hashtag';

const QUICK_TAGS = ['ReactNative', 'Expo', 'algorithm', 'Supabase', 'design', 'TypeScript'];
const MAX_TAGS = 5;

interface ArticlePublishSettingsProps {
  visible: boolean;
  onClose: () => void;
  onPublish: () => void;
  canPublish: boolean;
  publishing: boolean;
  isPublished: boolean;
  selectedTags: string[];
  onSelectedTagsChange: (updater: (prev: string[]) => string[]) => void;
  shareToTimeline: boolean;
  onShareToTimelineChange: (value: boolean) => void;
}

/**
 * Post-settings sheet shown after preview, right before publishing.
 * Tags and share options live here — not in the editor — so writing
 * stays free of settings frames, X-style.
 */
export function ArticlePublishSettings({
  visible,
  onClose,
  onPublish,
  canPublish,
  publishing,
  isPublished,
  selectedTags,
  onSelectedTagsChange,
  shareToTimeline,
  onShareToTimelineChange,
}: ArticlePublishSettingsProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [tagInput, setTagInput] = useState('');

  const toggleTag = (tag: string) => {
    const key = normalizeHashtagKey(tag);
    onSelectedTagsChange((prev) =>
      prev.some((t) => normalizeHashtagKey(t) === key)
        ? prev.filter((t) => normalizeHashtagKey(t) !== key)
        : [...prev, key].slice(0, MAX_TAGS)
    );
  };

  const addCustomTag = () => {
    // Article tags share hashtag rules so chips link to the hashtag page.
    const name = tagInput.trim().replace(/^[#\uFF03]/, '').replace(/\s+/g, '');
    if (!isValidHashtagName(name)) return;
    const key = normalizeHashtagKey(name);
    onSelectedTagsChange((prev) =>
      prev.some((t) => normalizeHashtagKey(t) === key) || prev.length >= MAX_TAGS
        ? prev
        : [...prev, key]
    );
    setTagInput('');
  };

  const customTags = selectedTags.filter(
    (tag) => !QUICK_TAGS.some((quick) => quick.toLowerCase() === tag)
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable
          style={[styles.scrim, { backgroundColor: theme.overlay }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.cancel')}>
          <Pressable
            style={[styles.sheet, { backgroundColor: theme.background }]}
            onPress={() => undefined}>
            <View style={[styles.handle, { backgroundColor: theme.borderStrong }]} />
            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderText}>
                <Text style={[styles.title, { color: theme.text }]}>
                  {t('editor.postSettings')}
                </Text>
                <Text style={[styles.message, { color: theme.textSecondary }]}>
                  {t('editor.postSettingsHint')}
                </Text>
              </View>
              <Pressable
                onPress={onClose}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('common.close')}
                style={({ pressed }) => [{ opacity: pressed ? 0.55 : 1 }]}>
                <AppIcon name="close" size={20} color={theme.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sheetContent}>
              <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
                {t('editor.topicTags', { max: MAX_TAGS })}
              </Text>
              <View style={styles.tagsWrap}>
                {QUICK_TAGS.map((tag) => {
                  const key = tag.toLowerCase();
                  const active = selectedTags.includes(key);
                  return (
                    <Pressable
                      key={tag}
                      onPress={() => toggleTag(tag)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.tagChip,
                        {
                          backgroundColor: active ? theme.accent : theme.background,
                          borderColor: active ? theme.accent : theme.borderStrong,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.tagChipText,
                          { color: active ? theme.inverseText : theme.textSecondary },
                        ]}>
                        #{tag}
                      </Text>
                    </Pressable>
                  );
                })}
                {customTags.map((tag) => (
                  <Pressable
                    key={tag}
                    onPress={() => toggleTag(tag)}
                    accessibilityRole="button"
                    accessibilityLabel={t('editor.removeTag', { tag })}
                    style={[
                      styles.tagChip,
                      { backgroundColor: theme.accent, borderColor: theme.accent },
                    ]}>
                    <Text style={[styles.tagChipText, { color: theme.inverseText }]}>
                      #{tag} ×
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.tagInputRow}>
                <TextInput
                  value={tagInput}
                  onChangeText={setTagInput}
                  onSubmitEditing={addCustomTag}
                  placeholder={
                    selectedTags.length >= MAX_TAGS
                      ? t('editor.tagLimit', { max: MAX_TAGS })
                      : t('editor.tagPlaceholder')
                  }
                  placeholderTextColor={theme.textTertiary}
                  editable={selectedTags.length < MAX_TAGS}
                  maxLength={24}
                  returnKeyType="done"
                  style={[
                    styles.tagInput,
                    {
                      color: theme.text,
                      backgroundColor: theme.backgroundElement,
                      borderColor: theme.border,
                    },
                  ]}
                />
                <Pressable
                  onPress={addCustomTag}
                  disabled={!tagInput.trim() || selectedTags.length >= MAX_TAGS}
                  accessibilityRole="button"
                  accessibilityLabel={t('common.add')}
                  style={[
                    styles.tagAddBtn,
                    {
                      backgroundColor: theme.accent,
                      opacity:
                        !tagInput.trim() || selectedTags.length >= MAX_TAGS ? 0.45 : 1,
                    },
                  ]}>
                  <Text style={[styles.tagAddBtnText, { color: theme.inverseText }]} numberOfLines={1}>
                    {t('common.add')}
                  </Text>
                </Pressable>
              </View>

              {!isPublished && (
                <View style={styles.shareToggleRow}>
                  <View style={styles.shareToggleText}>
                    <Text style={[styles.shareTitle, { color: theme.text }]}>
                      {t('editor.shareOnPublish')}
                    </Text>
                    <Text style={[styles.shareHint, { color: theme.textSecondary }]}>
                      {t('editor.shareOnPublishHint')}
                    </Text>
                  </View>
                  <NativeSwitch
                    value={shareToTimeline}
                    onValueChange={onShareToTimelineChange}
                  />
                </View>
              )}

              {!canPublish && !publishing && (
                <Text style={[styles.needHint, { color: theme.textSecondary }]}>
                  {t('editor.needTitleBody')}
                </Text>
              )}

              <Pressable
                onPress={onPublish}
                disabled={!canPublish}
                accessibilityRole="button"
                accessibilityLabel={isPublished ? t('editor.update') : t('editor.publish')}
                style={({ pressed }) => [
                  styles.publishBtn,
                  {
                    backgroundColor: theme.accent,
                    opacity: !canPublish ? 0.45 : pressed ? 0.85 : 1,
                  },
                ]}>
                {publishing ? (
                  <ActivityIndicator color={theme.inverseText} size="small" />
                ) : (
                  <Text style={[styles.publishBtnText, { color: theme.inverseText }]} numberOfLines={1}>
                    {isPublished ? t('editor.update') : t('editor.publish')}
                  </Text>
                )}
              </Pressable>
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrim: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: Radius.large,
    borderTopRightRadius: Radius.large,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
    maxHeight: '88%',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  sheetHeaderText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  message: {
    fontSize: 13,
    lineHeight: 18,
  },
  sheetContent: {
    paddingTop: 16,
    gap: 12,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tagChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  tagInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  tagInput: {
    flex: 1,
    height: 38,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    fontSize: 13,
  },
  tagAddBtn: {
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagAddBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  shareToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 4,
  },
  shareToggleText: {
    flex: 1,
    gap: 2,
  },
  shareTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  shareHint: {
    fontSize: 12,
  },
  needHint: {
    fontSize: 12,
    textAlign: 'center',
  },
  publishBtn: {
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  publishBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
});
