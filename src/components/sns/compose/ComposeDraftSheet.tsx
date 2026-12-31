import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Elevation, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

interface ComposeDraftSheetProps {
  visible: boolean;
  /** Short preview of the saved draft content. */
  preview: string;
  onRestore: () => void;
  onDiscard: () => void;
  onCancel: () => void;
}

/**
 * Bottom sheet behind the header "Drafts" link: restore the saved draft
 * into the composer, or discard it.
 */
export function ComposeDraftSheet({
  visible,
  preview,
  onRestore,
  onDiscard,
  onCancel,
}: ComposeDraftSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable
        style={[styles.scrim, { backgroundColor: theme.overlay }]}
        onPress={onCancel}
        accessibilityRole="button"
        accessibilityLabel={t('common.cancel')}>
        <Pressable
          style={[styles.sheet, { backgroundColor: theme.background }]}
          onPress={() => undefined}>
          <View style={[styles.handle, { backgroundColor: theme.borderStrong }]} />
          <Text style={[styles.title, { color: theme.text }]}>{t('compose.drafts')}</Text>
          {preview.length > 0 && (
            <Text
              style={[styles.preview, { color: theme.textSecondary }]}
              numberOfLines={3}>
              {preview}
            </Text>
          )}

          <Pressable
            onPress={onRestore}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.primaryButton,
              {
                  backgroundColor: theme.accent,
                  opacity: pressed ? Motion.pressedOpacity : 1,
                  transform: [{ scale: pressed ? Motion.pressedScale : 1 }],
                },
            ]}>
            <Text style={styles.primaryButtonText}>{t('compose.draftRestore')}</Text>
          </Pressable>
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
              {t('compose.draftDiscard')}
            </Text>
          </Pressable>
          <Pressable
            onPress={onCancel}
            accessibilityRole="button"
            style={({ pressed }) => [styles.keepButton, { opacity: pressed ? Motion.pressedOpacity : 1 }]}>
            <Text style={[styles.keepButtonText, { color: theme.text }]}>
              {t('common.cancel')}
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
  preview: {
    ...Typography.subhead,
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
