import { useCallback, useEffect, useRef, useState } from 'react';

import { useFeed } from '@/context/FeedContext';
import type { Article } from '@/types/sns';
import { isCoverUploadError } from '@/utils/coverImage';

const AUTOSAVE_DELAY_MS = 2500;

export interface ArticleDraftFields {
  title: string;
  subtitle: string;
  body: string;
  coverColors: [string, string];
  coverImageUrl: string | null;
  tags: string[];
}

export type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

interface UseArticleDraftParams {
  /** Id of the article being edited, if it already exists. */
  initialArticleId: string | undefined;
  /** Field values as last persisted; the baseline for the dirty check. */
  initialSavedFields: ArticleDraftFields;
  fields: ArticleDraftFields;
  isPublished: boolean;
}

/**
 * Draft persistence for the article editor: dirty tracking, debounced
 * autosave, and publishing. Published articles are never autosaved (that
 * would silently unpublish or live-edit them).
 */
export function useArticleDraft({
  initialArticleId,
  initialSavedFields,
  fields,
  isPublished,
}: UseArticleDraftParams) {
  const { saveArticle } = useFeed();
  const { title, subtitle, body, coverColors, coverImageUrl, tags } = fields;

  const [publishing, setPublishing] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [saveError, setSaveError] = useState<'coverUpload' | 'generic' | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  const articleIdRef = useRef<string | undefined>(initialArticleId);
  const savingRef = useRef(false);

  const snapshotOf = useCallback(
    (snapshotFields: ArticleDraftFields) => JSON.stringify(snapshotFields),
    []
  );

  const [savedSnapshot, setSavedSnapshot] = useState(() => snapshotOf(initialSavedFields));
  const savedSnapshotRef = useRef(savedSnapshot);

  const currentSnapshot = snapshotOf(fields);
  const dirty = currentSnapshot !== savedSnapshot;
  const hasContent = title.trim().length > 0 || body.trim().length > 0;

  const fieldsRef = useRef(fields);
  useEffect(() => {
    fieldsRef.current = { title, subtitle, body, coverColors, coverImageUrl, tags };
  }, [title, subtitle, body, coverColors, coverImageUrl, tags]);

  /** Save as draft. Returns true when the current content is persisted. */
  const saveDraft = useCallback(async (): Promise<boolean> => {
    if (isPublished) return false;
    if (savingRef.current) return false;
    const currentFields = fieldsRef.current;
    if (!currentFields.title.trim() && !currentFields.body.trim()) return false;
    const snapshot = snapshotOf(currentFields);
    if (snapshot === savedSnapshotRef.current) return true;

    savingRef.current = true;
    setSaveState('saving');
    setSaveError(null);
    try {
      const saved = await saveArticle({
        id: articleIdRef.current,
        title: currentFields.title,
        subtitle: currentFields.subtitle,
        body: currentFields.body,
        coverColors: currentFields.coverColors,
        coverImageUrl: currentFields.coverImageUrl,
        tags: currentFields.tags,
        status: 'draft',
        shareToTimeline: false,
      });
      if (!saved) {
        setSaveState('error');
        setSaveError('generic');
        return false;
      }
      articleIdRef.current = saved.id;
      savedSnapshotRef.current = snapshot;
      setSavedSnapshot(snapshot);
      setSavedAt(new Date());
      const stillDirty = snapshotOf(fieldsRef.current) !== snapshot;
      setSaveState(stillDirty ? 'dirty' : 'saved');
      return !stillDirty;
    } catch (error) {
      setSaveState('error');
      setSaveError(isCoverUploadError(error) ? 'coverUpload' : 'generic');
      return false;
    } finally {
      savingRef.current = false;
    }
  }, [isPublished, saveArticle, snapshotOf]);

  // Autosave drafts a few seconds after typing stops.
  useEffect(() => {
    if (isPublished || !dirty || !hasContent) return;
    const timer = setTimeout(() => {
      void saveDraft();
    }, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [currentSnapshot, dirty, hasContent, isPublished, saveDraft]);

  /** Publish (or update) the article. Returns the saved article, if any. */
  const publish = async (shareToTimeline: boolean): Promise<Article | null> => {
    setPublishing(true);
    try {
      const saved = await saveArticle({
        id: articleIdRef.current,
        title,
        subtitle,
        body,
        coverColors,
        coverImageUrl,
        tags,
        status: 'published',
        shareToTimeline: isPublished ? false : shareToTimeline,
      });
      if (saved) {
        savedSnapshotRef.current = currentSnapshot;
        setSavedSnapshot(currentSnapshot);
      }
      return saved;
    } finally {
      setPublishing(false);
    }
  };

  /** Whether the latest field values match the last persisted snapshot. */
  const isCurrentSaved = () => snapshotOf(fieldsRef.current) === savedSnapshotRef.current;

  return {
    dirty,
    hasContent,
    publishing,
    saveState,
    saveError,
    savedAt,
    saveDraft,
    publish,
    isCurrentSaved,
  };
}
