import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { NativeSegmentedTabs } from '@/components/sns/NativeSegmentedTabs';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

interface ArticleEditorHeaderProps {
  mode: 'write' | 'preview';
  onModeChange: (mode: 'write' | 'preview') => void;
  onClose: () => void;
  onPublish: () => void;
  canPublish: boolean;
  publishing: boolean;
  isPublished: boolean;
  saveStatusText: string;
  isSaveError: boolean;
  charCount: number;
  readingMinutes: number;
  headingCount: number;
}

export function ArticleEditorHeader({
  mode,
  onModeChange,
  onClose,
  onPublish,
  canPublish,
  publishing,
  isPublished,
  saveStatusText,
  isSaveError,
  charCount,
  readingMinutes,
  headingCount,
}: ArticleEditorHeaderProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <>
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <Pressable
          onPress={onClose}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}>
          <Text style={[styles.cancelText, { color: theme.text }]} numberOfLines={1}>
          {t('common.close')}
        </Text>
        </Pressable>

        <View style={{ minWidth: Platform.OS === 'web' ? undefined : 148 }}>
          <NativeSegmentedTabs
            variant="pill"
            items={[
              { id: 'write', label: t('editor.write') },
              { id: 'preview', label: t('editor.preview') },
            ]}
            selectedId={mode}
            onSelect={onModeChange}
          />
        </View>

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
          <Text style={styles.publishBtnText} numberOfLines={1}>
            {publishing
              ? t('editor.publishing')
              : isPublished
                ? t('editor.update')
                : t('editor.publish')}
          </Text>
        </Pressable>
      </View>

      <View style={[styles.statusBar, { borderBottomColor: theme.border }]}>
        <Text
          style={[
            styles.statusText,
            { color: isSaveError ? theme.like : theme.textSecondary },
          ]}>
          {saveStatusText}
        </Text>
        <Text
          style={[styles.statusText, { color: theme.textSecondary }]}
          numberOfLines={1}>
          {t('editor.charCount', { count: charCount, minutes: readingMinutes })}
          {headingCount > 0 ? t('editor.headingCount', { count: headingCount }) : ''}
        </Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '500',
  },
  publishBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  publishBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 28,
  },
  statusText: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
