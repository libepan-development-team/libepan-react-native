import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { Motion } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

interface ComposeHeaderProps {
  canSubmit: boolean;
  submitting: boolean;
  submitLabel: string;
  /** Show the "Drafts" text link (only when a saved draft exists). */
  showDrafts: boolean;
  onCancel: () => void;
  onDrafts: () => void;
  onSubmit: () => void;
}

/**
 * X-style composer header: close (×) on the left, an optional "Drafts"
 * text link and the pill-shaped post button on the right. No title —
 * the input itself is the focus. The disabled pill is pale gray, the
 * enabled one is the accent color.
 */
export function ComposeHeader({
  canSubmit,
  submitting,
  submitLabel,
  showDrafts,
  onCancel,
  onDrafts,
  onSubmit,
}: ComposeHeaderProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const enabled = canSubmit || submitting;

  return (
    <View style={styles.header}>
      <Pressable
        onPress={onCancel}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t('common.cancel')}
        style={({ pressed }) => [
          styles.closeButton,
          { backgroundColor: pressed ? theme.backgroundSelected : 'transparent' },
        ]}>
        <AppIcon name="close" size={22} color={theme.text} />
      </Pressable>

      <View style={styles.rightGroup}>
        {showDrafts && (
          <Pressable
            onPress={onDrafts}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('compose.drafts')}
            style={({ pressed }) => [styles.draftsLink, { opacity: pressed ? 0.6 : 1 }]}>
            <Text style={[styles.draftsText, { color: theme.accent }]} numberOfLines={1}>
              {t('compose.drafts')}
            </Text>
          </Pressable>
        )}

        <Pressable
          onPress={onSubmit}
          disabled={!canSubmit}
          accessibilityRole="button"
          accessibilityLabel={submitLabel}
          accessibilityState={{ disabled: !canSubmit, busy: submitting }}
          style={({ pressed }) => [
            styles.postBtn,
            {
              backgroundColor: enabled ? theme.accent : theme.backgroundSelected,
              opacity: pressed && canSubmit ? 0.85 : 1,
              transform: [{ scale: pressed && canSubmit ? Motion.pressedScale : 1 }],
            },
          ]}>
          {submitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text
              style={[
                styles.postBtnText,
                // White on accent; secondary gray on the pale disabled pill.
                { color: enabled ? '#FFFFFF' : theme.textSecondary },
              ]}
              numberOfLines={1}>
              {submitLabel}
            </Text>
          )}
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
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  draftsLink: {
    paddingVertical: 6,
  },
  draftsText: {
    fontSize: 15,
    fontWeight: '700',
  },
  postBtn: {
    minWidth: 84,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: 999,
  },
  postBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
