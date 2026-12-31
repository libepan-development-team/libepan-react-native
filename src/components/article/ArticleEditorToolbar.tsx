import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { useTheme } from '@/hooks/use-theme';

import type { ToolItem } from './markdownFormat';

interface ArticleEditorToolbarProps {
  tools: ToolItem[];
  onApply: (run: ToolItem['run']) => void;
}

/**
 * X-style formatting bar: bare glyphs in a row above the keyboard, no
 * pills or labels. Bold/italic/headings render as letterforms like X;
 * the rest use the custom icon set. Labels stay as accessibility text.
 */
const GLYPHS: Record<string, { text: string; italic?: boolean }> = {
  bold: { text: 'B' },
  italic: { text: 'I', italic: true },
  h2: { text: 'H2' },
  h3: { text: 'H3' },
};

export function ArticleEditorToolbar({ tools, onApply }: ArticleEditorToolbarProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.toolbar,
        { borderTopColor: theme.border, backgroundColor: theme.background },
      ]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.toolbarRow}>
        {tools.map((tool) => {
          const glyph = GLYPHS[tool.id];
          return (
            <Pressable
              key={tool.id}
              onPress={() => onApply(tool.run)}
              accessibilityRole="button"
              accessibilityLabel={tool.label}
              style={({ pressed }) => [
                styles.toolBtn,
                {
                  backgroundColor: pressed ? theme.backgroundSelected : 'transparent',
                },
              ]}>
              {glyph ? (
                <Text
                  style={[
                    styles.glyph,
                    {
                      color: theme.text,
                      fontStyle: glyph.italic ? 'italic' : 'normal',
                      fontSize: glyph.text.length > 1 ? 16 : 20,
                    },
                  ]}>
                  {glyph.text}
                </Text>
              ) : (
                <AppIcon name={tool.icon} size={22} color={theme.text} />
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  toolbarRow: {
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  toolBtn: {
    minWidth: 46,
    height: 48,
    paddingHorizontal: 8,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: {
    fontWeight: '800',
    lineHeight: 24,
  },
});
