import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/sns/Avatar';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { UserProfile } from '@/types/sns';
import type { ActiveToken, HashtagStat } from '@/utils/hashtag';

interface ComposeCompletionSuggestionsProps {
  activeToken: ActiveToken | null;
  hashtagSuggestions: HashtagStat[];
  mentionSuggestions: UserProfile[];
  onApplyCompletion: (insert: string) => void;
}

/** Hashtag / mention completion popup shown above the composer footer. */
export function ComposeCompletionSuggestions({
  activeToken,
  hashtagSuggestions,
  mentionSuggestions,
  onApplyCompletion,
}: ComposeCompletionSuggestionsProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View
      style={[
        styles.suggestions,
        { borderTopColor: theme.border, backgroundColor: theme.background },
      ]}>
      {activeToken?.type === 'hashtag'
        ? hashtagSuggestions.map((stat) => (
            <Pressable
              key={stat.key}
              accessibilityRole="button"
              accessibilityLabel={t('compose.completeHashtag', { tag: stat.name })}
              onPress={() => onApplyCompletion(`#${stat.name} `)}
              style={({ pressed }) => [
                styles.suggestionRow,
                pressed && { backgroundColor: theme.backgroundElement },
              ]}>
              <Text style={[styles.suggestionTag, { color: theme.accent }]}>#{stat.name}</Text>
              <Text style={[styles.suggestionCount, { color: theme.textSecondary }]}>
                {t('common.postsCount', { count: stat.count })}
              </Text>
            </Pressable>
          ))
        : mentionSuggestions.map((user) => (
            <Pressable
              key={user.id}
              accessibilityRole="button"
              accessibilityLabel={t('compose.mentionUser', { name: user.displayName })}
              onPress={() => onApplyCompletion(`@${user.handle} `)}
              style={({ pressed }) => [
                styles.suggestionRow,
                pressed && { backgroundColor: theme.backgroundElement },
              ]}>
              <Avatar name={user.displayName} color={user.avatarColor} size={32} />
              <View style={styles.suggestionUserCol}>
                <Text style={[styles.suggestionName, { color: theme.text }]} numberOfLines={1}>
                  {user.displayName}
                </Text>
                <Text
                  style={[styles.suggestionCount, { color: theme.textSecondary }]}
                  numberOfLines={1}>
                  @{user.handle}
                </Text>
              </View>
            </Pressable>
          ))}
    </View>
  );
}

const styles = StyleSheet.create({
  suggestions: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 4,
    maxHeight: 264,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  suggestionTag: {
    fontSize: 15,
    fontWeight: '700',
  },
  suggestionCount: {
    fontSize: 12,
  },
  suggestionUserCol: {
    flex: 1,
    minWidth: 0,
  },
  suggestionName: {
    fontSize: 14,
    fontWeight: '700',
  },
});
