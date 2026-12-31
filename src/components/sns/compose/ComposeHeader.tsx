import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

interface ComposeHeaderProps {
  showSwitchToArticle: boolean;
  canSubmit: boolean;
  submitLabel: string;
  onCancel: () => void;
  onSwitchToArticle: () => void;
  onSubmit: () => void;
}

export function ComposeHeader({
  showSwitchToArticle,
  canSubmit,
  submitLabel,
  onCancel,
  onSwitchToArticle,
  onSubmit,
}: ComposeHeaderProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View style={[styles.header, { borderBottomColor: theme.border }]}>
      <Pressable onPress={onCancel} hitSlop={8}>
        <Text style={[styles.cancelText, { color: theme.text }]} numberOfLines={1}>
          {t('common.cancel')}
        </Text>
      </Pressable>

      {showSwitchToArticle && (
        <Pressable
          onPress={onSwitchToArticle}
          style={({ pressed }) => [
            styles.switchArticleBtn,
            {
              backgroundColor: theme.accentSoft,
              opacity: pressed ? 0.75 : 1,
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
        style={({ pressed }) => [
          styles.postBtn,
          {
            backgroundColor: theme.accent,
            opacity: !canSubmit ? 0.45 : pressed ? 0.8 : 1,
          },
        ]}>
        <Text style={styles.postBtnText} numberOfLines={1}>
          {submitLabel}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '500',
  },
  switchArticleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  switchArticleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  postBtn: {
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
