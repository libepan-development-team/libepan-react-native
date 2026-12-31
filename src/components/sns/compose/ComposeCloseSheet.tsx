import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Elevation, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

interface ComposeCloseSheetProps {
  visible: boolean;
  /** Editing an existing post cannot be saved as a draft. */
  canSaveDraft: boolean;
  onSaveDraft: () => void;
  onDiscard: () => void;
  onKeepEditing: () => void;
}

/**
 * Bottom sheet shown when closing the composer with unsaved content:
 * save as draft / discard / keep editing (X / Threads style).
 */
export function ComposeCloseSheet({
  visible,
  canSaveDraft,
  onSaveDraft,
  onDiscard,
  onKeepEditing,
}: ComposeCloseSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onKeepEditing}>
      <Pressable
        style={[styles.scrim, { backgroundColor: theme.overlay }]}
        onPress={onKeepEditing}
        accessibilityRole="button"
        accessibilityLabel={t('compose.closeKeepEditing')}>
        <Pressable
          style={[styles.sheet, { backgroundColor: theme.background }]}
          onPress={() => undefined}>
          <View style={[styles.handle, { backgroundColor: theme.borderStrong }]} />
          <Text style={[styles.title, { color: theme.text }]}>{t('compose.closeTitle')}</Text>
          <Text style={[styles.message, { color: theme.textSecondary }]}>
            {canSaveDraft ? t('compose.closeMessage') : t('compose.closeMessageEdit')}
          </Text>

          {canSaveDraft && (
            <Pressable
              onPress={onSaveDraft}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.primaryButton,
                {
                  backgroundColor: theme.accent,
                  opacity: pressed ? Motion.pressedOpacity : 1,
                  transform: [{ scale: pressed ? Motion.pressedScale : 1 }],
                },
              ]}>
              <Text style={[styles.primaryButtonText, { color: theme.inverseText }]}>{t('compose.closeSaveDraft')}</Text>
            </Pressable>
          )}
          <Pressable
            onPress={onDiscard}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.secondaryButton,
              {
                  borderColor: theme.borderStrong,
                  opacity: pressed ? Motion.pressedOpacity : 1,
                  transform: [{ scale: pressed ? Motion.pressedScale : 1 }],
                },
            ]}>
            <Text style={[styles.secondaryButtonText, { color: theme.like }]}>
              {t('compose.closeDiscard')}
            </Text>
          </Pressable>
          <Pressable
            onPress={onKeepEditing}
            accessibilityRole="button"
            style={({ pressed }) => [styles.keepButton, { opacity: pressed ? Motion.pressedOpacity : 1 }]}>
            <Text style={[styles.keepButtonText, { color: theme.text }]}>
              {t('compose.closeKeepEditing')}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    ...Elevation.sheet,
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.md,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: Radius.pill,
    marginBottom: Spacing.sm,
  },
  title: {
    ...Typography.headline,
  },
  message: {
    ...Typography.subhead,
    marginBottom: Spacing.sm,
  },
  primaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    borderRadius: Radius.pill,
  },
  primaryButtonText: {
    ...Typography.callout,
    fontWeight: '600',
  },
  secondaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  secondaryButtonText: {
    ...Typography.callout,
    fontWeight: '600',
  },
  keepButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TouchTarget,
  },
  keepButtonText: {
    ...Typography.callout,
    fontWeight: '600',
  },
});
