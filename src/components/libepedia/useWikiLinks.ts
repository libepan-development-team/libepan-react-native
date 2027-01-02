import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';

import type { WikiLinkOptions } from '@/components/sns/ArticleBody';
import { getRepositories } from '@/services/repositories';
import { extractWikiLinkTitles } from '@/utils/libepedia';

/**
 * Resolve [[wiki links]] in a body: existing pages render as normal
 * links, missing ones as red links into page creation. Existence is
 * checked against the repository whenever the body changes; until the
 * check returns, links render as red (creation is one tap either way,
 * and the create screen links back if the page already exists).
 */
const EMPTY_TITLES: ReadonlySet<string> = new Set();

export function useWikiLinks(body: string): WikiLinkOptions {
  const [resolved, setResolved] = useState<{
    key: string;
    titles: ReadonlySet<string>;
  }>({ key: '', titles: new Set() });
  const titlesKey = useMemo(
    () => extractWikiLinkTitles(body).join('\u0000'),
    [body]
  );

  useEffect(() => {
    const titles = titlesKey ? titlesKey.split('\u0000') : [];
    if (titles.length === 0) return;
    let cancelled = false;
    getRepositories()
      .libepedia.checkTitlesExist(titles)
      .then((existing) => {
        if (!cancelled) setResolved({ key: titlesKey, titles: new Set(existing) });
      })
      .catch(() => {
        // Keep red links on failure; creation screen handles duplicates.
      });
    return () => {
      cancelled = true;
    };
  }, [titlesKey]);

  const existingTitles =
    resolved.key === titlesKey ? resolved.titles : EMPTY_TITLES;
  return useMemo<WikiLinkOptions>(
    () => ({
      existingTitles,
      onOpenPage: (title) =>
        router.push({ pathname: '/libepedia/[title]', params: { title } }),
      onCreatePage: (title) =>
        router.push({ pathname: '/libepedia/new', params: { title } }),
    }),
    [existingTitles]
  );
}
