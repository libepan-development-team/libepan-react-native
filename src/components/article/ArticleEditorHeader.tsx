import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

interface ArticleEditorHeaderProps {
  mode: 'write' | 'preview';
  /** Back chevron: closes the editor in write mode, returns to editing in preview. */
  onBack: () => void;
  /** Write mode: go to preview. Preview mode: open the post-settings sheet. */
  onPrimaryAction: () => void;
  primaryDisabled?: boolean;
  saveStatusText: string;
  isSaveError: boolean;
}

/**
 * X-style article header: back chevron on the left, draft status and an
 * outlined pill (Preview / Post settings) on the right. No title, no tabs —
 * the writing surface below is the whole point of the screen.
 */
export function ArticleEditorHeader({
  mode,
  onBack,
  onPrimaryAction,
  primaryDisabled = false,
  saveStatusText,
  isSaveError,
}: ArticleEditorHeaderProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View style={styles.header}>
      <Pressable
        onPress={onBack}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={mode === 'preview' ? t('editor.backToEdit') : t('common.close')}
        style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.55 : 1 }]}>
        <AppIcon name="chevronLeft" size={26} color={theme.text} />
      </Pressable>

      <View style={styles.rightSide}>
        <Text
          style={[
            styles.draftText,
            { color: isSaveError ? theme.like : theme.textSecondary },
          ]}
          numberOfLines={1}>
          {saveStatusText}
        </Text>
        <Pressable
          onPress={onPrimaryAction}
          disabled={primaryDisabled}
          accessibilityRole="button"
          accessibilityLabel={
            mode === 'preview' ? t('editor.postSettings') : t('editor.preview')
          }
          style={({ pressed }) => [
            styles.pillBtn,
            {
              borderColor: theme.borderStrong,
              backgroundColor: pressed ? theme.backgroundSelected : 'transparent',
              opacity: primaryDisabled ? 0.45 : 1,
            },
          ]}>
          <Text style={[styles.pillBtnText, { color: theme.text }]} numberOfLines={1}>
            {mode === 'preview' ? t('editor.postSettings') : t('editor.preview')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightSide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flexShrink: 1,
  },
  draftText: {
    fontSize: 14,
    fontWeight: '500',
    flexShrink: 1,
  },
  pillBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pillBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
