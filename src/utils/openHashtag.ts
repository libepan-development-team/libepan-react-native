import { router } from 'expo-router';

/** Navigate to the hashtag page for a tag name (with or without `#`). */
export function openHashtag(tag: string) {
  const name = tag.trim().replace(/^[#\uFF03]/, '');
  if (!name) return;
  router.push({ pathname: '/hashtag/[tag]', params: { tag: name } });
}

export function hashtagHref(tag: string) {
  const name = tag.trim().replace(/^[#\uFF03]/, '');
  return { pathname: '/hashtag/[tag]' as const, params: { tag: name } };
}
