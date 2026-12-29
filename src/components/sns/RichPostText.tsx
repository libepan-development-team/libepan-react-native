import { StyleSheet, Text, type TextStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export interface RichPostTextProps {
  content: string;
  style?: TextStyle;
  onPress?: () => void;
  onPressTag?: (tag: string) => void;
}

const TOKEN_PATTERN = /(#[^\s#]+|@[a-zA-Z0-9_]+)/g;

export function RichPostText({ content, style, onPress, onPressTag }: RichPostTextProps) {
  const theme = useTheme();
  const parts = content.split(TOKEN_PATTERN);

  return (
    <Text onPress={onPress} style={[styles.base, { color: theme.text }, style]}>
      {parts.map((part, index) => {
        const isTag = part.startsWith('#') || part.startsWith('@');
        if (!isTag) {
          return <Text key={`${index}-t`}>{part}</Text>;
        }
        return (
          <Text
            key={`${index}-tag`}
            style={{ color: theme.accent, fontWeight: '500' }}
            onPress={onPressTag ? (event) => {
              event.stopPropagation();
              onPressTag(part);
            } : undefined}>
            {part}
          </Text>
        );
      })}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    fontSize: 15,
    lineHeight: 22,
  },
});
