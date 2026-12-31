import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { useTheme } from '@/hooks/use-theme';

import type { ToolItem } from './markdownFormat';

interface ArticleEditorToolbarProps {
  tools: ToolItem[];
  onApply: (run: ToolItem['run']) => void;
}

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
        {tools.map((tool) => (
          <Pressable
            key={tool.id}
            onPress={() => onApply(tool.run)}
            accessibilityRole="button"
            accessibilityLabel={tool.label}
            style={({ pressed }) => [
              styles.toolBtn,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}>
            <AppIcon name={tool.icon} size={15} color={theme.text} />
            <Text style={[styles.toolLabel, { color: theme.text }]} numberOfLines={1}>
              {tool.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
  },
  toolbarRow: {
    paddingHorizontal: 12,
    gap: 8,
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  toolLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
});
