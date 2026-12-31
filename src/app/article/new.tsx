import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ElementRef } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputSelectionChangeEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon, type AppIconName } from '@/components/sns/AppIcon';
import { ArticleBody } from '@/components/sns/ArticleBody';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { NativeSegmentedTabs } from '@/components/sns/NativeSegmentedTabs';
import { NativeSwitch } from '@/components/sns/NativeSwitch';
import { useFeed } from '@/context/FeedContext';
import { ARTICLE_COVER_THEMES } from '@/data/mockData';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { estimateReadingMinutes, formatFullDate } from '@/utils/format';
import { isValidHashtagName, normalizeHashtagKey } from '@/utils/hashtag';

const QUICK_TAGS = ['ReactNative', 'Expo', 'algorithm', 'Supabase', 'design', 'TypeScript'];
const MAX_TAGS = 5;
const AUTOSAVE_DELAY_MS = 2500;

interface TextSelection {
  start: number;
  end: number;
}

interface EditResult {
  text: string;
  selection: TextSelection;
}

/** Wrap (or unwrap) the selection with an inline marker like ** or `. */
function wrapInline(body: string, sel: TextSelection, marker: string, placeholder: string): EditResult {
  const selected = body.slice(sel.start, sel.end);
  const before = body.slice(0, sel.start);
  const after = body.slice(sel.end);
  // Toggle off when the selection is already wrapped.
  if (selected && before.endsWith(marker) && after.startsWith(marker)) {
    const text = before.slice(0, -marker.length) + selected + after.slice(marker.length);
    const start = sel.start - marker.length;
    return { text, selection: { start, end: start + selected.length } };
  }
  const inner = selected || placeholder;
  const text = `${before}${marker}${inner}${marker}${after}`;
  const start = sel.start + marker.length;
  return { text, selection: { start, end: start + inner.length } };
}

function insertLink(body: string, sel: TextSelection, linkText: string): EditResult {
  const selected = body.slice(sel.start, sel.end);
  const before = body.slice(0, sel.start);
  const after = body.slice(sel.end);
  if (selected && /^https?:\/\/\S+$/.test(selected)) {
    const label = linkText;
    const text = `${before}[${label}](${selected})${after}`;
    return { text, selection: { start: sel.start + 1, end: sel.start + 1 + label.length } };
  }
  const label = selected || linkText;
  const url = 'https://';
  const text = `${before}[${label}](${url})${after}`;
  const urlStart = sel.start + label.length + 3;
  return { text, selection: { start: urlStart, end: urlStart + url.length } };
}

type LineKind = 'h2' | 'h3' | 'quote' | 'bullet' | 'ordered';

const LINE_PREFIX: Record<LineKind, (index: number) => string> = {
  h2: () => '## ',
  h3: () => '### ',
  quote: () => '> ',
  bullet: () => '- ',
  ordered: (index) => `${index + 1}. `,
};

function stripLinePrefix(line: string): string {
  return line.replace(/^#{1,6}\s+/, '').replace(/^>\s?/, '').replace(/^[-*]\s+/, '').replace(/^\d+[.)]\s+/, '');
}

function hasLinePrefix(line: string, kind: LineKind): boolean {
  switch (kind) {
    case 'h2':
      return /^##\s/.test(line);
    case 'h3':
      return /^###\s/.test(line);
    case 'quote':
      return /^>\s?/.test(line);
    case 'bullet':
      return /^[-*]\s/.test(line);
    case 'ordered':
      return /^\d+[.)]\s/.test(line);
  }
}

/** Apply a line-level format to every line touched by the selection. */
function applyLineFormat(
  body: string,
  sel: TextSelection,
  kind: LineKind,
  placeholder: string
): EditResult {
  const lineStart = body.lastIndexOf('\n', Math.max(0, sel.start - 1)) + 1;
  const selEndForLine = sel.end > sel.start && body[sel.end - 1] === '\n' ? sel.end - 1 : sel.end;
  let lineEnd = body.indexOf('\n', selEndForLine);
  if (lineEnd === -1) lineEnd = body.length;

  const block = body.slice(lineStart, lineEnd);
  const lines = block.split('\n');

  // Empty cursor line: insert prefix + placeholder and select the placeholder.
  if (lines.length === 1 && lines[0].trim() === '' && sel.start === sel.end) {
    const prefix = LINE_PREFIX[kind](0);
    const text = body.slice(0, lineStart) + prefix + placeholder + body.slice(lineEnd);
    const start = lineStart + prefix.length;
    return { text, selection: { start, end: start + placeholder.length } };
  }

  const nonEmpty = lines.filter((line) => line.trim() !== '');
  const allFormatted = nonEmpty.length > 0 && nonEmpty.every((line) => hasLinePrefix(line, kind));

  let counter = 0;
  const nextLines = lines.map((line) => {
    if (line.trim() === '') return line;
    const stripped = stripLinePrefix(line);
    if (allFormatted) return stripped;
    const prefix = LINE_PREFIX[kind](counter);
    counter += 1;
    return prefix + stripped;
  });

  const nextBlock = nextLines.join('\n');
  const text = body.slice(0, lineStart) + nextBlock + body.slice(lineEnd);
  return {
    text,
    selection: { start: lineStart, end: lineStart + nextBlock.length },
  };
}

function insertCodeBlock(body: string, sel: TextSelection, codeComment: string): EditResult {
  const selected = body.slice(sel.start, sel.end);
  const inner = selected || codeComment;
  const before = body.slice(0, sel.start);
  const after = body.slice(sel.end);
  const lead = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
  const trail = after === '' || after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n';
  const fence = '```ts\n';
  const text = `${before}${lead}${fence}${inner}\n\`\`\`${trail}${after}`;
  const start = sel.start + lead.length + fence.length;
  return { text, selection: { start, end: start + inner.length } };
}

function insertDivider(body: string, sel: TextSelection): EditResult {
  let lineEnd = body.indexOf('\n', sel.end);
  if (lineEnd === -1) lineEnd = body.length;
  const before = body.slice(0, lineEnd);
  const after = body.slice(lineEnd);
  const insert = `${before.trim() === '' ? '' : '\n\n'}---\n\n`;
  const text = before + insert + after.replace(/^\n+/, '');
  const cursor = before.length + insert.length;
  return { text, selection: { start: cursor, end: cursor } };
}

interface ToolItem {
  id: string;
  label: string;
  icon: AppIconName;
  run: (body: string, sel: TextSelection) => EditResult;
}

type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

export default function ArticleEditorScreen() {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const { draftId, initialBody } = useLocalSearchParams<{
    draftId?: string;
    initialBody?: string;
  }>();
  const { currentUser, getArticleById, saveArticle } = useFeed();

  const existing = draftId ? getArticleById(draftId) : null;
  const isPublished = existing?.status === 'published';

  // Toolbar labels and inserted placeholder text follow the UI language,
  // so the tool list is built here rather than at module scope.
  const tools: ToolItem[] = [
    {
      id: 'h2',
      label: t('editor.heading'),
      icon: 'heading',
      run: (b, s) => applyLineFormat(b, s, 'h2', t('editor.heading')),
    },
    {
      id: 'h3',
      label: t('editor.subheading'),
      icon: 'heading',
      run: (b, s) => applyLineFormat(b, s, 'h3', t('editor.subheading')),
    },
    {
      id: 'bold',
      label: t('editor.bold'),
      icon: 'bold',
      run: (b, s) => wrapInline(b, s, '**', t('editor.boldText')),
    },
    {
      id: 'italic',
      label: t('editor.italic'),
      icon: 'italic',
      run: (b, s) => wrapInline(b, s, '*', t('editor.italicText')),
    },
    {
      id: 'code',
      label: t('editor.code'),
      icon: 'code',
      run: (b, s) => wrapInline(b, s, '`', 'code'),
    },
    {
      id: 'link',
      label: t('editor.link'),
      icon: 'link',
      run: (b, s) => insertLink(b, s, t('editor.linkText')),
    },
    {
      id: 'quote',
      label: t('editor.quote'),
      icon: 'quote',
      run: (b, s) => applyLineFormat(b, s, 'quote', t('editor.quoteText')),
    },
    {
      id: 'bullet',
      label: t('editor.bulletList'),
      icon: 'list',
      run: (b, s) => applyLineFormat(b, s, 'bullet', t('editor.listItem')),
    },
    {
      id: 'ordered',
      label: t('editor.numberedList'),
      icon: 'orderedList',
      run: (b, s) => applyLineFormat(b, s, 'ordered', t('editor.listItem')),
    },
    {
      id: 'codeBlock',
      label: t('editor.codeBlock'),
      icon: 'code',
      run: (b, s) => insertCodeBlock(b, s, t('editor.codeComment')),
    },
    { id: 'divider', label: t('editor.divider'), icon: 'divider', run: insertDivider },
  ];

  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [subtitle, setSubtitle] = useState(existing?.subtitle ?? '');
  const [body, setBody] = useState(existing?.body ?? initialBody ?? '');
  const [coverColors, setCoverColors] = useState<[string, string]>(
    existing?.coverColors ?? ARTICLE_COVER_THEMES[0].colors
  );
  const [selectedTags, setSelectedTags] = useState<string[]>(existing?.tags ?? ['reactnative']);
  const [tagInput, setTagInput] = useState('');
  const [shareToTimeline, setShareToTimeline] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  const articleIdRef = useRef<string | undefined>(existing?.id);
  const bodyInputRef = useRef<ElementRef<typeof TextInput>>(null);
  const selectionRef = useRef<TextSelection>({ start: body.length, end: body.length });
  const [forcedSelection, setForcedSelection] = useState<TextSelection | null>(null);
  const [bodyFocused, setBodyFocused] = useState(false);
  const savingRef = useRef(false);

  const snapshotOf = useCallback(
    (fields: {
      title: string;
      subtitle: string;
      body: string;
      coverColors: [string, string];
      tags: string[];
    }) => JSON.stringify(fields),
    []
  );

  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    snapshotOf({
      title: existing?.title ?? '',
      subtitle: existing?.subtitle ?? '',
      body: existing?.body ?? '',
      coverColors: existing?.coverColors ?? ARTICLE_COVER_THEMES[0].colors,
      tags: existing?.tags ?? ['reactnative'],
    })
  );
  const savedSnapshotRef = useRef(savedSnapshot);

  const currentSnapshot = snapshotOf({ title, subtitle, body, coverColors, tags: selectedTags });
  const dirty = currentSnapshot !== savedSnapshot;
  const hasContent = title.trim().length > 0 || body.trim().length > 0;
  const canPublish =
    title.trim().length > 0 && body.trim().length > 0 && !publishing && saveState !== 'saving';

  const charCount = useMemo(
    () => `${title}${subtitle}${body}`.replace(/\s+/g, '').length,
    [title, subtitle, body]
  );
  const readingMinutes = estimateReadingMinutes(`${title} ${subtitle} ${body}`);
  const headingCount = useMemo(
    () => body.split('\n').filter((line) => /^#{1,6}\s/.test(line.trim())).length,
    [body]
  );

  const fieldsRef = useRef({ title, subtitle, body, coverColors, tags: selectedTags });
  useEffect(() => {
    fieldsRef.current = { title, subtitle, body, coverColors, tags: selectedTags };
  }, [title, subtitle, body, coverColors, selectedTags]);

  /** Save as draft. Returns true when the current content is persisted. */
  const saveDraft = useCallback(async (): Promise<boolean> => {
    if (isPublished) return false;
    if (savingRef.current) return false;
    const fields = fieldsRef.current;
    if (!fields.title.trim() && !fields.body.trim()) return false;
    const snapshot = snapshotOf(fields);
    if (snapshot === savedSnapshotRef.current) return true;

    savingRef.current = true;
    setSaveState('saving');
    try {
      const saved = await saveArticle({
        id: articleIdRef.current,
        title: fields.title,
        subtitle: fields.subtitle,
        body: fields.body,
        coverColors: fields.coverColors,
        tags: fields.tags,
        status: 'draft',
        shareToTimeline: false,
      });
      if (!saved) {
        setSaveState('error');
        return false;
      }
      articleIdRef.current = saved.id;
      savedSnapshotRef.current = snapshot;
      setSavedSnapshot(snapshot);
      setSavedAt(new Date());
      const stillDirty = snapshotOf(fieldsRef.current) !== snapshot;
      setSaveState(stillDirty ? 'dirty' : 'saved');
      return !stillDirty;
    } catch {
      setSaveState('error');
      return false;
    } finally {
      savingRef.current = false;
    }
  }, [isPublished, saveArticle, snapshotOf]);

  // Autosave drafts a few seconds after typing stops. Published articles are
  // never autosaved (that would silently unpublish or live-edit them).
  useEffect(() => {
    if (isPublished || !dirty || !hasContent) return;
    const timer = setTimeout(() => {
      void saveDraft();
    }, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [currentSnapshot, dirty, hasContent, isPublished, saveDraft]);

  const handlePublish = async () => {
    if (!canPublish) return;
    setPublishing(true);
    try {
      const saved = await saveArticle({
        id: articleIdRef.current,
        title,
        subtitle,
        body,
        coverColors,
        tags: selectedTags,
        status: 'published',
        shareToTimeline: isPublished ? false : shareToTimeline,
      });
      if (saved) {
        savedSnapshotRef.current = currentSnapshot;
        setSavedSnapshot(currentSnapshot);
        router.replace(`/article/${saved.id}`);
      }
    } finally {
      setPublishing(false);
    }
  };

  const confirmDiscardAndClose = useCallback(() => {
    const message = t('editor.discardConfirm');
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(message)) router.back();
      return;
    }
    Alert.alert(t('editor.discardTitle'), message, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('editor.discardAndClose'), style: 'destructive', onPress: () => router.back() },
    ]);
  }, [t]);

  const handleClose = async () => {
    if (!dirty) {
      router.back();
      return;
    }
    // Drafts: flush the autosave first so closing never loses text.
    if (!isPublished && hasContent) {
      const ok = await saveDraft();
      if (ok || snapshotOf(fieldsRef.current) === savedSnapshotRef.current) {
        router.back();
        return;
      }
    }
    confirmDiscardAndClose();
  };

  const applyEdit = useCallback(
    (run: (body: string, sel: TextSelection) => EditResult) => {
      const sel = {
        start: Math.min(selectionRef.current.start, body.length),
        end: Math.min(selectionRef.current.end, body.length),
      };
      const result = run(body, sel);
      selectionRef.current = result.selection;
      setBody(result.text);
      setForcedSelection(result.selection);
      bodyInputRef.current?.focus();
    },
    [body, setBody, setForcedSelection]
  );

  useEffect(() => {
    if (!forcedSelection) return;
    const timer = setTimeout(() => setForcedSelection(null), 350);
    return () => clearTimeout(timer);
  }, [forcedSelection]);

  const handleSelectionChange = (event: TextInputSelectionChangeEvent) => {
    const { start, end } = event.nativeEvent.selection;
    selectionRef.current = { start, end };
    if (forcedSelection && forcedSelection.start === start && forcedSelection.end === end) {
      setForcedSelection(null);
    }
  };

  // Web keyboard shortcuts: Cmd/Ctrl+B/I/K while editing the body, Cmd/Ctrl+S to save.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 's') {
        event.preventDefault();
        void saveDraft();
        return;
      }
      if (!bodyFocused || mode !== 'write') return;
      if (key === 'b') {
        event.preventDefault();
        applyEdit((b, s) => wrapInline(b, s, '**', t('editor.boldText')));
      } else if (key === 'i') {
        event.preventDefault();
        applyEdit((b, s) => wrapInline(b, s, '*', t('editor.italicText')));
      } else if (key === 'k') {
        event.preventDefault();
        applyEdit((b, s) => insertLink(b, s, t('editor.linkText')));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [applyEdit, bodyFocused, mode, saveDraft, t]);

  const toggleTag = (tag: string) => {
    const key = normalizeHashtagKey(tag);
    setSelectedTags((prev) =>
      prev.some((t) => normalizeHashtagKey(t) === key)
        ? prev.filter((t) => normalizeHashtagKey(t) !== key)
        : [...prev, key].slice(0, MAX_TAGS)
    );
  };

  const addCustomTag = () => {
    // Article tags share hashtag rules so chips link to the hashtag page.
    const name = tagInput.trim().replace(/^[#\uFF03]/, '').replace(/\s+/g, '');
    if (!isValidHashtagName(name)) return;
    const key = normalizeHashtagKey(name);
    setSelectedTags((prev) =>
      prev.some((t) => normalizeHashtagKey(t) === key) || prev.length >= MAX_TAGS
        ? prev
        : [...prev, key]
    );
    setTagInput('');
  };

  const saveStatusText = (() => {
    if (isPublished) return dirty ? t('editor.unsavedChanges') : '';
    if (saveState === 'saving') return t('editor.saving');
    if (saveState === 'error') return t('editor.saveFailed');
    if (dirty) return t('editor.unsavedChanges');
    switch (saveState) {
      case 'saved':
      case 'dirty':
        return savedAt
          ? t('editor.savedAt', {
              time: `${savedAt.getHours().toString().padStart(2, '0')}:${savedAt
                .getMinutes()
                .toString()
                .padStart(2, '0')}`,
            })
          : t('common.saved');
      default:
        return existing ? t('article.draft') : '';
    }
  })();

  const customTags = selectedTags.filter(
    (tag) => !QUICK_TAGS.some((quick) => quick.toLowerCase() === tag)
  );

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Pressable
              onPress={() => void handleClose()}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}>
              <Text style={[styles.cancelText, { color: theme.text }]} numberOfLines={1}>
              {t('common.close')}
            </Text>
            </Pressable>

            <View style={{ minWidth: Platform.OS === 'web' ? undefined : 148 }}>
              <NativeSegmentedTabs
                variant="pill"
                items={[
                  { id: 'write', label: t('editor.write') },
                  { id: 'preview', label: t('editor.preview') },
                ]}
                selectedId={mode}
                onSelect={setMode}
              />
            </View>

            <Pressable
              onPress={() => void handlePublish()}
              disabled={!canPublish}
              accessibilityRole="button"
              accessibilityLabel={isPublished ? t('editor.update') : t('editor.publish')}
              style={({ pressed }) => [
                styles.publishBtn,
                {
                  backgroundColor: theme.accent,
                  opacity: !canPublish ? 0.45 : pressed ? 0.85 : 1,
                },
              ]}>
              <Text style={styles.publishBtnText} numberOfLines={1}>
                {publishing
                  ? t('editor.publishing')
                  : isPublished
                    ? t('editor.update')
                    : t('editor.publish')}
              </Text>
            </Pressable>
          </View>

          <View style={[styles.statusBar, { borderBottomColor: theme.border }]}>
            <Text
              style={[
                styles.statusText,
                { color: saveState === 'error' ? theme.like : theme.textSecondary },
              ]}>
              {saveStatusText}
            </Text>
            <Text
              style={[styles.statusText, { color: theme.textSecondary }]}
              numberOfLines={1}>
              {t('editor.charCount', { count: charCount, minutes: readingMinutes })}
              {headingCount > 0 ? t('editor.headingCount', { count: headingCount }) : ''}
            </Text>
          </View>

          {mode === 'write' ? (
            <ScrollView
              contentContainerStyle={styles.editorBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              <View style={[styles.coverStrip, { backgroundColor: coverColors[0] }]}>
                <View style={[styles.coverGlow, { backgroundColor: coverColors[1] }]} />
                <View style={styles.coverMetaPill}>
                  <AppIcon name="article" size={12} color="#FFFFFF" />
                  <Text style={styles.coverMetaText} numberOfLines={1}>
                    {t('editor.cover')}
                  </Text>
                </View>
                <View style={styles.swatchRow}>
                  {ARTICLE_COVER_THEMES.map((item) => {
                    const active =
                      item.colors[0] === coverColors[0] && item.colors[1] === coverColors[1];
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => setCoverColors(item.colors)}
                        accessibilityRole="button"
                        accessibilityLabel={t('editor.coverColor', { color: item.id })}
                        style={[
                          styles.swatch,
                          {
                            backgroundColor: item.colors[1],
                            borderColor: active ? '#FFFFFF' : 'rgba(255,255,255,0.4)',
                            borderWidth: active ? 2.5 : 1,
                          },
                        ]}>
                        {active && <AppIcon name="check" size={11} color="#FFFFFF" />}
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder={t('editor.titlePlaceholder')}
                placeholderTextColor={theme.textTertiary}
                style={[styles.titleInput, { color: theme.text }]}
                multiline
                maxLength={120}
              />

              <TextInput
                value={subtitle}
                onChangeText={setSubtitle}
                placeholder={t('editor.subtitlePlaceholder')}
                placeholderTextColor={theme.textSecondary}
                style={[styles.subtitleInput, { color: theme.textSecondary }]}
                multiline
                maxLength={200}
              />

              <View style={[styles.rule, { backgroundColor: theme.border }]} />

              <TextInput
                ref={bodyInputRef}
                value={body}
                onChangeText={setBody}
                onSelectionChange={handleSelectionChange}
                onFocus={() => setBodyFocused(true)}
                onBlur={() => setBodyFocused(false)}
                selection={forcedSelection ?? undefined}
                placeholder={t('editor.bodyPlaceholder')}
                placeholderTextColor={theme.textTertiary}
                style={[styles.bodyInput, { color: theme.text }]}
                multiline
                textAlignVertical="top"
              />

              <View
                style={[
                  styles.settingsBox,
                  { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                ]}>
                <Pressable
                  onPress={() => setSettingsOpen((prev) => !prev)}
                  accessibilityRole="button"
                  accessibilityLabel={t('editor.togglePublishSettings')}
                  style={styles.settingsHeader}>
                  <View style={styles.settingsHeaderText}>
                    <Text style={[styles.settingsTitle, { color: theme.text }]} numberOfLines={1}>
                      {t('editor.publishSettings')}
                    </Text>
                    <Text
                      style={[styles.settingsSummary, { color: theme.textSecondary }]}
                      numberOfLines={1}>
                      {selectedTags.length > 0
                        ? selectedTags.map((tag) => `#${tag}`).join(' ')
                        : t('editor.noTags')}
                      {!isPublished && shareToTimeline ? t('editor.shareToTimelineSuffix') : ''}
                    </Text>
                  </View>
                  <AppIcon
                    name="chevronRight"
                    size={16}
                    color={theme.textSecondary}
                  />
                </Pressable>

                {settingsOpen && (
                  <View style={styles.settingsContent}>
                    <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
                      {t('editor.topicTags', { max: MAX_TAGS })}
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
                                backgroundColor: active ? theme.accent : theme.background,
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
                      {customTags.map((tag) => (
                        <Pressable
                          key={tag}
                          onPress={() => toggleTag(tag)}
                          accessibilityLabel={t('editor.removeTag', { tag })}
                          style={[
                            styles.tagChip,
                            { backgroundColor: theme.accent, borderColor: theme.accent },
                          ]}>
                          <Text style={[styles.tagChipText, { color: '#FFFFFF' }]}>
                            #{tag} ×
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    <View style={styles.tagInputRow}>
                      <TextInput
                        value={tagInput}
                        onChangeText={setTagInput}
                        onSubmitEditing={addCustomTag}
                        placeholder={
                          selectedTags.length >= MAX_TAGS
                            ? t('editor.tagLimit', { max: MAX_TAGS })
                            : t('editor.tagPlaceholder')
                        }
                        placeholderTextColor={theme.textTertiary}
                        editable={selectedTags.length < MAX_TAGS}
                        maxLength={24}
                        returnKeyType="done"
                        style={[
                          styles.tagInput,
                          {
                            color: theme.text,
                            backgroundColor: theme.background,
                            borderColor: theme.border,
                          },
                        ]}
                      />
                      <Pressable
                        onPress={addCustomTag}
                        disabled={!tagInput.trim() || selectedTags.length >= MAX_TAGS}
                        style={[
                          styles.tagAddBtn,
                          {
                            backgroundColor: theme.accent,
                            opacity:
                              !tagInput.trim() || selectedTags.length >= MAX_TAGS ? 0.45 : 1,
                          },
                        ]}>
                        <Text style={styles.tagAddBtnText} numberOfLines={1}>
                            {t('common.add')}
                          </Text>
                      </Pressable>
                    </View>

                    {!isPublished && (
                      <View style={styles.shareToggleRow}>
                        <View style={styles.shareToggleText}>
                          <Text style={[styles.shareTitle, { color: theme.text }]}>
                            {t('editor.shareOnPublish')}
                          </Text>
                          <Text style={[styles.shareHint, { color: theme.textSecondary }]}>
                            {t('editor.shareOnPublishHint')}
                          </Text>
                        </View>
                        <NativeSwitch value={shareToTimeline} onValueChange={setShareToTimeline} />
                      </View>
                    )}
                  </View>
                )}
              </View>
            </ScrollView>
          ) : (
            <ScrollView
              contentContainerStyle={styles.previewBody}
              showsVerticalScrollIndicator={false}>
              <View style={[styles.previewCover, { backgroundColor: coverColors[0] }]}>
                <View style={[styles.coverGlow, { backgroundColor: coverColors[1] }]} />
                <View style={styles.coverMetaPill}>
                  <AppIcon name="book" size={12} color="#FFFFFF" />
                  <Text style={styles.coverMetaText} numberOfLines={1}>
                    {t('article.readingTime', { minutes: readingMinutes })}
                  </Text>
                </View>
                <Text style={styles.previewTitle}>{title.trim() || t('article.untitled')}</Text>
                {subtitle.trim().length > 0 && (
                  <Text style={styles.previewSubtitle}>{subtitle.trim()}</Text>
                )}
              </View>
              <View style={styles.previewContent}>
                {currentUser && (
                  <View style={[styles.authorBar, { borderBottomColor: theme.border }]}>
                    <Avatar
                      name={currentUser.displayName}
                      color={currentUser.avatarColor}
                      size={44}
                    />
                    <View style={styles.authorMeta}>
                      <View style={styles.authorNameRow}>
                        <Text
                          style={[styles.authorName, { color: theme.text }]}
                          numberOfLines={1}>
                          {currentUser.displayName}
                        </Text>
                        {currentUser.verified && (
                          <AppIcon name="verified" size={15} color={theme.accent} />
                        )}
                      </View>
                      <Text style={[styles.authorSub, { color: theme.textSecondary }]}>
                        @{currentUser.handle} · {formatFullDate(new Date().toISOString(), locale)}
                      </Text>
                    </View>
                  </View>
                )}
                {selectedTags.length > 0 && (
                  <View style={styles.previewTagsRow}>
                    {selectedTags.map((tag) => (
                      <View
                        key={tag}
                        style={[styles.previewTagChip, { backgroundColor: theme.accentSoft }]}>
                        <Text style={[styles.previewTagText, { color: theme.accent }]}>
                          #{tag}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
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
                keyboardShouldPersistTaps="always"
                contentContainerStyle={styles.toolbarRow}>
                {tools.map((tool) => (
                  <Pressable
                    key={tool.id}
                    onPress={() => applyEdit(tool.run)}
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
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 28,
  },
  statusText: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  editorBody: {
    paddingBottom: 32,
  },
  coverStrip: {
    marginHorizontal: 16,
    marginTop: 14,
    height: 68,
    paddingHorizontal: 14,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  coverGlow: {
    position: 'absolute',
    right: -35,
    top: -45,
    width: 150,
    height: 150,
    borderRadius: 75,
    opacity: 0.42,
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
    flexShrink: 1,
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  swatch: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleInput: {
    paddingHorizontal: 18,
    marginTop: 18,
    fontSize: 26,
    fontWeight: '800',
    lineHeight: 35,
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
    minHeight: 320,
    fontSize: 16,
    lineHeight: 28,
  },
  settingsBox: {
    marginHorizontal: 16,
    marginTop: 20,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  settingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  settingsHeaderText: {
    flex: 1,
    gap: 2,
  },
  settingsTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  settingsSummary: {
    fontSize: 12,
  },
  settingsContent: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 10,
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
  tagInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  tagInput: {
    flex: 1,
    height: 38,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    fontSize: 13,
  },
  tagAddBtn: {
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagAddBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  shareToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 4,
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
    gap: 16,
  },
  authorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  authorMeta: {
    flex: 1,
    gap: 1,
  },
  authorNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  authorName: {
    fontSize: 15,
    fontWeight: '700',
  },
  authorSub: {
    fontSize: 13,
  },
  previewTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  previewTagChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  previewTagText: {
    fontSize: 12,
    fontWeight: '700',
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
