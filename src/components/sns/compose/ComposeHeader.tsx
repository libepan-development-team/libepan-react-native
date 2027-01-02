import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

interface ComposeHeaderProps {
  canSubmit: boolean;
  submitting: boolean;
  submitLabel: string;
  /** Show the "Drafts" text link (only when a saved draft exists). */
  showDrafts: boolean;
  /** Number of saved drafts; shown next to the link when above one. */
  draftsCount?: number;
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
  draftsCount = 0,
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
        <AppIcon name="close" size={IconSize.medium} color={theme.text} />
      </Pressable>

      <View style={styles.rightGroup}>
        {showDrafts && (
          <Pressable
            onPress={onDrafts}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('compose.drafts')}
            style={({ pressed }) => [styles.draftsLink, { opacity: pressed ? Motion.pressedOpacity : 1 }]}>
            <Text style={[styles.draftsText, { color: theme.accent }]} numberOfLines={1}>
              {draftsCount > 1 ? `${t('compose.drafts')} (${draftsCount})` : t('compose.drafts')}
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
              opacity: pressed && canSubmit ? Motion.pressedOpacity : 1,
              transform: [{ scale: pressed && canSubmit ? Motion.pressedScale : 1 }],
            },
          ]}>
          {submitting ? (
            <ActivityIndicator size="small" color={theme.inverseText} />
          ) : (
            <Text
              style={[
                styles.postBtnText,
                { color: enabled ? theme.inverseText : theme.textSecondary },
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
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  closeButton: {
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  draftsLink: {
    minHeight: TouchTarget,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xs,
  },
  draftsText: {
    ...Typography.subheadStrong,
  },
  postBtn: {
    minWidth: 88,
    minHeight: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
  },
  postBtnText: {
    ...Typography.subheadStrong,
  },
});
