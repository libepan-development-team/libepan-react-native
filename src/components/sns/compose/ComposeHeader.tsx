import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { Motion } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

interface ComposeHeaderProps {
  /** Mode title shown next to the close button (new post / reply / quote / edit). */
  title: string;
  showSwitchToArticle: boolean;
  canSubmit: boolean;
  submitting: boolean;
  submitLabel: string;
  onCancel: () => void;
  onSwitchToArticle: () => void;
  onSubmit: () => void;
}

export function ComposeHeader({
  title,
  showSwitchToArticle,
  canSubmit,
  submitting,
  submitLabel,
  onCancel,
  onSwitchToArticle,
  onSubmit,
}: ComposeHeaderProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View style={[styles.header, { borderBottomColor: theme.border }]}>
      <View style={styles.leftGroup}>
        <Pressable
          onPress={onCancel}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('common.cancel')}
          style={({ pressed }) => [
            styles.closeButton,
            { backgroundColor: pressed ? theme.backgroundSelected : 'transparent' },
          ]}>
          <AppIcon name="close" size={20} color={theme.text} />
        </Pressable>
        <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
          {title}
        </Text>
      </View>

      <View style={styles.rightGroup}>
        {showSwitchToArticle && (
          <Pressable
            onPress={onSwitchToArticle}
            accessibilityRole="button"
            accessibilityLabel={t('nav.writeArticle')}
            style={({ pressed }) => [
              styles.switchArticleBtn,
              {
                backgroundColor: theme.accentSoft,
                opacity: pressed ? 0.75 : 1,
                transform: [{ scale: pressed ? Motion.pressedScale : 1 }],
              },
            ]}>
            <AppIcon name="article" size={14} color={theme.accent} />
            <Text style={[styles.switchArticleText, { color: theme.accent }]} numberOfLines={1}>
              {t('nav.writeArticle')}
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
              backgroundColor: theme.accent,
              opacity: !canSubmit && !submitting ? 0.4 : pressed ? 0.85 : 1,
              transform: [{ scale: pressed && canSubmit ? Motion.pressedScale : 1 }],
            },
          ]}>
          {submitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.postBtnText} numberOfLines={1}>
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
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  switchArticleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  switchArticleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  postBtn: {
    minWidth: 76,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
  },
  postBtnText: {
    // White on the accent background in both schemes; theme.inverseText is
    // dark in dark mode, so it is not a drop-in replacement here.
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
