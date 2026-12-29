import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon, type AppIconName } from '@/components/sns/AppIcon';
import { ArticleBody } from '@/components/sns/ArticleBody';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { useFeed } from '@/context/FeedContext';
import { ARTICLE_COVER_THEMES } from '@/data/mockData';
import { useTheme } from '@/hooks/use-theme';
import { estimateReadingMinutes } from '@/utils/format';

const QUICK_TAGS = ['ReactNative', 'Expo', 'algorithm', 'Supabase', 'design', 'TypeScript'];

interface FormatSnippet {
  id: string;
  label: string;
  icon: AppIconName;
  insert: string;
}

const FORMAT_SNIPPETS: FormatSnippet[] = [
  { id: 'h2', label: '見出し', icon: 'heading', insert: '\n\n## 見出し\n' },
  { id: 'quote', label: '引用', icon: 'quote', insert: '\n\n> 引用テキスト\n' },
  { id: 'list', label: '箇条書き', icon: 'list', insert: '\n\n- 項目 1\n- 項目 2\n' },
  { id: 'code', label: 'コード', icon: 'code', insert: '\n\n```ts\n// コード\n```\n' },
  { id: 'divider', label: '区切り', icon: 'divider', insert: '\n\n---\n\n' },
];

export default function ArticleEditorScreen() {
  const theme = useTheme();
  const { draftId, initialBody } = useLocalSearchParams<{
    draftId?: string;
    initialBody?: string;
  }>();
  const { getArticleById, saveArticle } = useFeed();

  const existing = draftId ? getArticleById(draftId) : null;

  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [subtitle, setSubtitle] = useState(existing?.subtitle ?? '');
  const [body, setBody] = useState(existing?.body ?? initialBody ?? '');
  const [coverColors, setCoverColors] = useState<[string, string]>(
    existing?.coverColors ?? ARTICLE_COVER_THEMES[0].colors
  );
  const [selectedTags, setSelectedTags] = useState<string[]>(existing?.tags ?? ['reactnative']);
  const [shareToTimeline, setShareToTimeline] = useState(true);
  const [saving, setSaving] = useState(false);

  const charCount = `${title}${subtitle}${body}`.replace(/\s+/g, '').length;
  const readingMinutes = estimateReadingMinutes(`${title} ${subtitle} ${body}`);
  const canPublish = title.trim().length > 0 && body.trim().length > 0 && !saving;
  const canSaveDraft = title.trim().length > 0 && !saving;

  const toggleTag = (tag: string) => {
    const key = tag.toLowerCase();
    setSelectedTags((prev) =>
      prev.includes(key) ? prev.filter((t) => t !== key) : [...prev, key].slice(0, 5)
    );
  };

  const handleInsert = (snippet: string) => {
    setBody((prev) => {
      if (!prev.trim()) return snippet.trimStart();
      return `${prev}${snippet}`;
    });
  };

  const handleSave = async (status: 'draft' | 'published') => {
    if (status === 'published' && !canPublish) return;
    if (status === 'draft' && !canSaveDraft) return;

    setSaving(true);
    try {
      const saved = await saveArticle({
        id: existing?.id,
        title,
        subtitle,
        body,
        coverColors,
        tags: selectedTags,
        status,
        shareToTimeline: status === 'published' ? shareToTimeline : false,
      });
      if (saved) {
        if (status === 'published') {
          router.replace(`/article/${saved.id}`);
        } else {
          router.back();
        }
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Pressable onPress={() => router.back()} hitSlop={8}>
              <Text style={[styles.cancelText, { color: theme.text }]}>閉じる</Text>
            </Pressable>

            <View
              style={[
                styles.modeSwitch,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}>
              {(
                [
                  { id: 'write', label: '執筆' },
                  { id: 'preview', label: 'プレビュー' },
                ] as const
              ).map((item) => {
                const active = mode === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setMode(item.id)}
                    style={[
                      styles.modePill,
                      active && { backgroundColor: theme.background },
                    ]}>
                    <Text
                      style={[
                        styles.modeLabel,
                        { color: active ? theme.text : theme.textSecondary },
                      ]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.headerRight}>
              <Pressable
                onPress={() => void handleSave('draft')}
                disabled={!canSaveDraft}
                hitSlop={6}
                style={[styles.draftBtn, { opacity: canSaveDraft ? 1 : 0.4 }]}>
                <Text style={[styles.draftBtnText, { color: theme.textSecondary }]}>下書き</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleSave('published')}
                disabled={!canPublish}
                style={({ pressed }) => [
                  styles.publishBtn,
                  {
                    backgroundColor: theme.accent,
                    opacity: !canPublish ? 0.45 : pressed ? 0.85 : 1,
                  },
                ]}>
                <Text style={styles.publishBtnText}>
                  {existing?.status === 'published' ? '更新' : '公開'}
                </Text>
              </Pressable>
            </View>
          </View>

          {mode === 'write' ? (
            <ScrollView
              contentContainerStyle={styles.editorBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              <View style={[styles.coverPreview, { backgroundColor: coverColors[0] }]}>
                <View style={[styles.coverGlow, { backgroundColor: coverColors[1] }]} />
                <View style={styles.coverPreviewMeta}>
                  <View style={styles.coverMetaPill}>
                    <AppIcon name="article" size={12} color="#FFFFFF" />
                    <Text style={styles.coverMetaText}>記事カバー</Text>
                  </View>
                  <Text style={styles.coverReadText}>約 {readingMinutes} 分 · {charCount} 文字</Text>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.swatchRow}>
                  {ARTICLE_COVER_THEMES.map((item) => {
                    const active =
                      item.colors[0] === coverColors[0] && item.colors[1] === coverColors[1];
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => setCoverColors(item.colors)}
                        style={[
                          styles.swatch,
                          {
                            backgroundColor: item.colors[1],
                            borderColor: active ? '#FFFFFF' : 'rgba(255,255,255,0.35)',
                            borderWidth: active ? 2.5 : 1,
                          },
                        ]}>
                        {active && <AppIcon name="check" size={12} color="#FFFFFF" />}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="記事のタイトル"
                placeholderTextColor={theme.textTertiary}
                style={[styles.titleInput, { color: theme.text }]}
                multiline
                maxLength={120}
              />

              <TextInput
                value={subtitle}
                onChangeText={setSubtitle}
                placeholder="サブタイトル・リード文（任意）"
                placeholderTextColor={theme.textSecondary}
                style={[styles.subtitleInput, { color: theme.textSecondary }]}
                multiline
                maxLength={200}
              />

              <View style={[styles.rule, { backgroundColor: theme.border }]} />

              <TextInput
                value={body}
                onChangeText={setBody}
                placeholder={`本文を自由に執筆できます。\n\n## 見出し\n> 引用\n- 箇条書き\n**太字** や \`コード\` も使えます。`}
                placeholderTextColor={theme.textTertiary}
                style={[styles.bodyInput, { color: theme.text }]}
                multiline
                textAlignVertical="top"
              />

              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
                  トピックタグ（最大5個 · タイムライン推薦に利用）
                </Text>
                <View style={styles.tagsWrap}>
                  {QUICK_TAGS.map((tag) => {
                    const key = tag.toLowerCase();
                    const active = selectedTags.includes(key);
                    return (
                      <Pressable
                        key={tag}
                        onPress={() => toggleTag(tag)}
                        style={[
                          styles.tagChip,
                          {
                            backgroundColor: active ? theme.accent : theme.backgroundElement,
                            borderColor: active ? theme.accent : theme.border,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.tagChipText,
                            { color: active ? '#FFFFFF' : theme.textSecondary },
                          ]}>
                          #{tag}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {existing?.status !== 'published' && (
                <View
                  style={[
                    styles.shareToggleRow,
                    { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                  ]}>
                  <View style={styles.shareToggleText}>
                    <Text style={[styles.shareTitle, { color: theme.text }]}>
                      公開時にタイムラインへシェア
                    </Text>
                    <Text style={[styles.shareHint, { color: theme.textSecondary }]}>
                      X Articles のように記事カード付きのポストを自動投稿します
                    </Text>
                  </View>
                  <Switch
                    value={shareToTimeline}
                    onValueChange={setShareToTimeline}
                    trackColor={{ false: theme.borderStrong, true: theme.accent }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              )}
            </ScrollView>
          ) : (
            <ScrollView
              contentContainerStyle={styles.previewBody}
              showsVerticalScrollIndicator={false}>
              <View style={[styles.previewCover, { backgroundColor: coverColors[0] }]}>
                <View style={[styles.coverGlow, { backgroundColor: coverColors[1] }]} />
                <View style={styles.coverMetaPill}>
                  <AppIcon name="book" size={12} color="#FFFFFF" />
                  <Text style={styles.coverMetaText}>約 {readingMinutes} 分で読了</Text>
                </View>
                <Text style={styles.previewTitle}>{title.trim() || '（タイトル未入力）'}</Text>
                {subtitle.trim().length > 0 && (
                  <Text style={styles.previewSubtitle}>{subtitle.trim()}</Text>
                )}
              </View>
              <View style={styles.previewContent}>
                <ArticleBody body={body} />
              </View>
            </ScrollView>
          )}

          {mode === 'write' && (
            <View
              style={[
                styles.toolbar,
                { borderTopColor: theme.border, backgroundColor: theme.background },
              ]}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.toolbarRow}>
                {FORMAT_SNIPPETS.map((item) => (
                  <Pressable
                    key={item.id}
                    onPress={() => handleInsert(item.insert)}
                    style={({ pressed }) => [
                      styles.toolBtn,
                      {
                        backgroundColor: theme.backgroundElement,
                        borderColor: theme.border,
                        opacity: pressed ? 0.7 : 1,
                      },
                    ]}>
                    <AppIcon name={item.icon} size={15} color={theme.text} />
                    <Text style={[styles.toolLabel, { color: theme.text }]}>{item.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '500',
  },
  modeSwitch: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  modePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  modeLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  draftBtn: {
    paddingVertical: 6,
  },
  draftBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  publishBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  publishBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  editorBody: {
    paddingBottom: 32,
  },
  coverPreview: {
    margin: 16,
    padding: 16,
    borderRadius: 16,
    gap: 14,
    overflow: 'hidden',
  },
  coverGlow: {
    position: 'absolute',
    right: -45,
    top: -45,
    width: 180,
    height: 180,
    borderRadius: 90,
    opacity: 0.42,
  },
  coverPreviewMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  coverMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  coverMetaText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  coverReadText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  swatchRow: {
    gap: 10,
    alignItems: 'center',
  },
  swatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleInput: {
    paddingHorizontal: 18,
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 33,
  },
  subtitleInput: {
    paddingHorizontal: 18,
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 18,
    marginVertical: 14,
  },
  bodyInput: {
    paddingHorizontal: 18,
    minHeight: 220,
    fontSize: 16,
    lineHeight: 27,
  },
  section: {
    paddingHorizontal: 18,
    marginTop: 18,
    gap: 8,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tagChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  shareToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 18,
    marginTop: 18,
    padding: 14,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  shareToggleText: {
    flex: 1,
    gap: 2,
  },
  shareTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  shareHint: {
    fontSize: 12,
  },
  previewBody: {
    paddingBottom: 40,
  },
  previewCover: {
    paddingHorizontal: 20,
    paddingVertical: 26,
    gap: 12,
    overflow: 'hidden',
  },
  previewTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 33,
  },
  previewSubtitle: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 15,
    lineHeight: 23,
  },
  previewContent: {
    padding: 20,
  },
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
