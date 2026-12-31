import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Radius } from '@/constants/theme';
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
                { backgroundColor: theme.accent, opacity: pressed ? 0.85 : 1 },
              ]}>
              <Text style={styles.primaryButtonText}>{t('compose.closeSaveDraft')}</Text>
            </Pressable>
          )}
          <Pressable
            onPress={onDiscard}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.secondaryButton,
              { borderColor: theme.borderStrong, opacity: pressed ? 0.7 : 1 },
            ]}>
            <Text style={[styles.secondaryButtonText, { color: theme.like }]}>
              {t('compose.closeDiscard')}
            </Text>
          </Pressable>
          <Pressable
            onPress={onKeepEditing}
            accessibilityRole="button"
            style={({ pressed }) => [styles.keepButton, { opacity: pressed ? 0.7 : 1 }]}>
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
    borderTopLeftRadius: Radius.large,
    borderTopRightRadius: Radius.large,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
    gap: 10,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 6,
  },
  primaryButton: {
    alignItems: 'center',
    paddingVertical: 13,
    borderRadius: Radius.pill,
  },
  primaryButtonText: {
    // White on the accent background in both schemes.
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButton: {
    alignItems: 'center',
    paddingVertical: 13,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  secondaryButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  keepButton: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  keepButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
