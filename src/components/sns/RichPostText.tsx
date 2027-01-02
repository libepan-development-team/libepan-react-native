import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, type TextStyle } from 'react-native';

import { Typography } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { tokenizeRichText } from '@/utils/hashtag';
import { openExternalUrl } from '@/utils/linkify';
import { openHashtag } from '@/utils/openHashtag';

export interface RichPostTextProps {
  content: string;
  style?: TextStyle;
  numberOfLines?: number;
  onPress?: () => void;
  /** Override hashtag navigation. Receives the tag name without `#`. */
  onPressHashtag?: (tag: string) => void;
  /** Override mention navigation. Receives the handle without `@`. */
  onPressMention?: (handle: string) => void;
  /** Color for hashtags/mentions/URLs (e.g. inverse text on an accent bubble). */
  linkColor?: string;
  selectable?: boolean;
}

/**
 * Post/bio/DM text with tappable hashtags, mentions and URLs.
 * Hashtags open the hashtag page; mentions open the user's profile
 * (falling back to search when the handle is unknown); URLs open the
 * validated http(s) destination shown in the text itself.
 */
export function RichPostText({
  content,
  style,
  numberOfLines,
  onPress,
  onPressHashtag,
  onPressMention,
  linkColor,
  selectable,
}: RichPostTextProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { findUserByHandle } = useFeed();
  const tokens = useMemo(() => tokenizeRichText(content), [content]);

  const handleHashtag = (tag: string) => {
    if (onPressHashtag) {
      onPressHashtag(tag);
    } else {
      openHashtag(tag);
    }
  };

  const handleMention = (handle: string) => {
    if (onPressMention) {
      onPressMention(handle);
      return;
    }
    const user = findUserByHandle(handle);
    if (user) {
      router.push({ pathname: '/profile/[id]', params: { id: user.id } });
    } else {
      router.push({ pathname: '/explore', params: { q: `@${handle}` } });
    }
  };

  return (
    <Text
      onPress={onPress}
      selectable={selectable}
      numberOfLines={numberOfLines}
      style={[styles.base, { color: theme.text }, style]}>
      {tokens.map((token, index) => {
        if (token.type === 'text') {
          return <Text key={`${index}-t`}>{token.text}</Text>;
        }
        const isHashtag = token.type === 'hashtag';
        const isUrl = token.type === 'url';
        return (
          <Text
            key={`${index}-${token.type}`}
            accessibilityRole="link"
            accessibilityLabel={
              isUrl
                ? t('profile.openLink', { url: token.text })
                : isHashtag
                  ? t('post.hashtagLabel', { tag: token.text })
                  : t('post.profileOf', { name: token.text })
            }
            style={{
              color: linkColor ?? theme.accent,
              fontWeight: '600',
              ...(isUrl ? { textDecorationLine: 'underline' as const } : null),
            }}
            onPress={(event) => {
              event.stopPropagation();
              if (isUrl) {
                openExternalUrl(token.value);
              } else if (isHashtag) {
                handleHashtag(token.value);
              } else {
                handleMention(token.value);
              }
            }}>
            {token.text}
          </Text>
        );
      })}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    ...Typography.callout,
  },
});
