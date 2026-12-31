import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type ElementRef,
  type SetStateAction,
} from 'react';
import { Platform, type TextInput, type TextInputSelectionChangeEvent } from 'react-native';

import { useTranslation } from '@/i18n';

import {
  buildEditorTools,
  insertLink,
  wrapInline,
  type EditResult,
  type TextSelection,
} from './markdownFormat';

interface UseMarkdownEditorParams {
  body: string;
  setBody: Dispatch<SetStateAction<string>>;
  mode: 'write' | 'preview';
  /** Cmd/Ctrl+S handler (draft save). */
  onSaveShortcut: () => Promise<boolean>;
}

/**
 * Body text editing state for the article editor: selection tracking,
 * applying Markdown format operations from the toolbar, and the web
 * keyboard shortcuts (Cmd/Ctrl+B/I/K while editing, Cmd/Ctrl+S to save).
 */
export function useMarkdownEditor({ body, setBody, mode, onSaveShortcut }: UseMarkdownEditorParams) {
  const { t } = useTranslation();

  const tools = buildEditorTools(t);

  const bodyInputRef = useRef<ElementRef<typeof TextInput>>(null);
  const selectionRef = useRef<TextSelection>({ start: body.length, end: body.length });
  const [forcedSelection, setForcedSelection] = useState<TextSelection | null>(null);
  const [bodyFocused, setBodyFocused] = useState(false);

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

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 's') {
        event.preventDefault();
        void onSaveShortcut();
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
  }, [applyEdit, bodyFocused, mode, onSaveShortcut, t]);

  return {
    tools,
    bodyInputRef,
    forcedSelection,
    applyEdit,
    handleSelectionChange,
    onBodyFocus: () => setBodyFocused(true),
    onBodyBlur: () => setBodyFocused(false),
  };
}
