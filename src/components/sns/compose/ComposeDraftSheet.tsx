import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Radius } from '@/constants/theme';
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
              { backgroundColor: theme.accent, opacity: pressed ? 0.85 : 1 },
            ]}>
            <Text style={styles.primaryButtonText}>{t('compose.draftRestore')}</Text>
          </Pressable>
          <Pressable
            onPress={onDiscard}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.secondaryButton,
              { borderColor: theme.borderStrong, opacity: pressed ? 0.7 : 1 },
            ]}>
            <Text style={[styles.secondaryButtonText, { color: theme.like }]}>
              {t('compose.draftDiscard')}
            </Text>
          </Pressable>
          <Pressable
            onPress={onCancel}
            accessibilityRole="button"
            style={({ pressed }) => [styles.keepButton, { opacity: pressed ? 0.7 : 1 }]}>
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
  preview: {
    fontSize: 14,
    lineHeight: 20,
  },
  primaryButton: {
    alignItems: 'center',
    paddingVertical: 13,
    borderRadius: Radius.pill,
  },
  primaryButtonText: {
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
