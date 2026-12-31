import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { NativeSwitch } from '@/components/sns/NativeSwitch';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { isValidHashtagName, normalizeHashtagKey } from '@/utils/hashtag';

const QUICK_TAGS = ['ReactNative', 'Expo', 'algorithm', 'Supabase', 'design', 'TypeScript'];
const MAX_TAGS = 5;

interface ArticlePublishSettingsProps {
  selectedTags: string[];
  onSelectedTagsChange: (updater: (prev: string[]) => string[]) => void;
  isPublished: boolean;
  shareToTimeline: boolean;
  onShareToTimelineChange: (value: boolean) => void;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  tagInput: string;
  onTagInputChange: (value: string) => void;
}

export function ArticlePublishSettings({
  selectedTags,
  onSelectedTagsChange,
  isPublished,
  shareToTimeline,
  onShareToTimelineChange,
  settingsOpen,
  onToggleSettings,
  tagInput,
  onTagInputChange,
}: ArticlePublishSettingsProps) {
  const theme = useTheme();
  const { t } = useTranslation();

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
    onTagInputChange('');
  };

  const customTags = selectedTags.filter(
    (tag) => !QUICK_TAGS.some((quick) => quick.toLowerCase() === tag)
  );

  return (
    <View
      style={[
        styles.settingsBox,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
      ]}>
      <Pressable
        onPress={onToggleSettings}
        accessibilityRole="button"
        accessibilityLabel={t('editor.togglePublishSettings')}
        style={styles.settingsHeader}>
        <View style={styles.settingsHeaderText}>
          <Text style={[styles.settingsTitle, { color: theme.text }]} numberOfLines={1}>
            {t('editor.publishSettings')}
          </Text>
          <Text
            style={[styles.settingsSummary, { color: theme.textSecondary }]}
            numberOfLines={1}>
            {selectedTags.length > 0
              ? selectedTags.map((tag) => `#${tag}`).join(' ')
              : t('editor.noTags')}
            {!isPublished && shareToTimeline ? t('editor.shareToTimelineSuffix') : ''}
          </Text>
        </View>
        <AppIcon
          name="chevronRight"
          size={16}
          color={theme.textSecondary}
        />
      </Pressable>

      {settingsOpen && (
        <View style={styles.settingsContent}>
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
                  style={[
                    styles.tagChip,
                    {
                      backgroundColor: active ? theme.accent : theme.background,
                      borderColor: active ? theme.accent : theme.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.tagChipText,
                      { color: active ? '#FFFFFF' : theme.textSecondary },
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
                accessibilityLabel={t('editor.removeTag', { tag })}
                style={[
                  styles.tagChip,
                  { backgroundColor: theme.accent, borderColor: theme.accent },
                ]}>
                <Text style={[styles.tagChipText, { color: '#FFFFFF' }]}>
                  #{tag} ×
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.tagInputRow}>
            <TextInput
              value={tagInput}
              onChangeText={onTagInputChange}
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
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                },
              ]}
            />
            <Pressable
              onPress={addCustomTag}
              disabled={!tagInput.trim() || selectedTags.length >= MAX_TAGS}
              style={[
                styles.tagAddBtn,
                {
                  backgroundColor: theme.accent,
                  opacity:
                    !tagInput.trim() || selectedTags.length >= MAX_TAGS ? 0.45 : 1,
                },
              ]}>
              <Text style={styles.tagAddBtnText} numberOfLines={1}>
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
              <NativeSwitch value={shareToTimeline} onValueChange={onShareToTimelineChange} />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  settingsBox: {
    marginHorizontal: 16,
    marginTop: 20,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  settingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  settingsHeaderText: {
    flex: 1,
    gap: 2,
  },
  settingsTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  settingsSummary: {
    fontSize: 12,
  },
  settingsContent: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 10,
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
    color: '#FFFFFF',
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
});
