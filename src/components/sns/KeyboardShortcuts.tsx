import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Hairline, Motion, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type TranslationKey } from '@/i18n';

/** Feed-level actions the home timeline handles (selection lives there). */
export type FeedShortcutAction =
  | 'next'
  | 'prev'
  | 'open'
  | 'like'
  | 'reply'
  | 'repost'
  | 'bookmark';

export const FEED_SHORTCUT_EVENT = 'libepan:feed-shortcut';
export const FOCUS_SEARCH_EVENT = 'libepan:focus-search';

// Screens that own the keyboard (their own shortcuts / text entry focus);
// global single-key shortcuts must never fire underneath them.
const MODAL_ROUTES = ['/compose', '/article/new', '/profile/edit', '/profile/new', '/fan-clubs/new'];

// X-style "g then …" navigation sequences.
const GO_TO: Record<string, () => void> = {
  h: () => router.push('/'),
  e: () => router.push('/explore'),
  n: () => router.push('/notifications'),
  m: () => router.push('/messages'),
  p: () => router.push('/profile'),
  b: () => router.push({ pathname: '/profile', params: { tab: 'bookmarks' } }),
  f: () => router.push('/fan-clubs'),
  s: () => router.push('/settings'),
};

const FEED_KEYS: Record<string, FeedShortcutAction> = {
  j: 'next',
  k: 'prev',
  enter: 'open',
  o: 'open',
  l: 'like',
  r: 'reply',
  t: 'repost',
  b: 'bookmark',
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.getAttribute('role') === 'textbox'
  );
}

interface ShortcutRow {
  keys: string;
  labelKey: TranslationKey;
}

const SHORTCUT_ROWS: ShortcutRow[] = [
  { keys: 'j / k', labelKey: 'shortcuts.nextPrevPost' },
  { keys: 'Enter / o', labelKey: 'shortcuts.openPost' },
  { keys: 'l', labelKey: 'post.like' },
  { keys: 'r', labelKey: 'post.reply' },
  { keys: 't', labelKey: 'post.repost' },
  { keys: 'b', labelKey: 'post.bookmark' },
  { keys: 'n', labelKey: 'compose.titleNew' },
  { keys: '/', labelKey: 'nav.search' },
  { keys: 'g → h', labelKey: 'nav.home' },
  { keys: 'g → n', labelKey: 'nav.notifications' },
  { keys: 'g → m', labelKey: 'nav.messages' },
  { keys: 'g → p', labelKey: 'nav.profile' },
  { keys: 'g → b', labelKey: 'nav.bookmarks' },
  { keys: 'g → f', labelKey: 'nav.fanClubs' },
  { keys: 'g → s', labelKey: 'nav.settings' },
  { keys: '?', labelKey: 'shortcuts.showHelp' },
];

/**
 * Web-only keyboard shortcuts, X-style: j/k move through the home feed,
 * l/r/t/b act on the selected post, n composes, / focuses search, and
 * "g then …" jumps between sections. Never fires while typing (including
 * IME composition), with modifier keys, or under modal editor routes.
 * "?" opens the cheat sheet.
 */
export function KeyboardShortcuts() {
  const theme = useTheme();
  const { t } = useTranslation();
  const pathname = usePathname();
  const [helpOpen, setHelpOpen] = useState(false);
  const helpOpenRef = useRef(false);
  const goPendingAtRef = useRef(0);
  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    helpOpenRef.current = helpOpen;
  }, [helpOpen]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
      if (isEditableTarget(event.target)) return;

      const key = event.key.toLowerCase();

      if (helpOpenRef.current) {
        if (key === 'escape' || key === '?') {
          event.preventDefault();
          setHelpOpen(false);
        }
        return;
      }

      const path = pathnameRef.current;
      if (MODAL_ROUTES.some((route) => path.startsWith(route))) return;

      // Second key of a "g then …" sequence (within 900ms).
      if (goPendingAtRef.current && Date.now() - goPendingAtRef.current < 900) {
        goPendingAtRef.current = 0;
        const go = GO_TO[key];
        if (go) {
          event.preventDefault();
          go();
          return;
        }
        // Unknown second key: fall through and treat it as its own shortcut.
      } else {
        goPendingAtRef.current = 0;
      }

      if (key === '?') {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      if (key === 'g') {
        goPendingAtRef.current = Date.now();
        return;
      }
      if (key === 'n') {
        event.preventDefault();
        router.push('/compose');
        return;
      }
      if (key === '/') {
        event.preventDefault();
        if (path.startsWith('/explore')) {
          window.dispatchEvent(new CustomEvent(FOCUS_SEARCH_EVENT));
        } else {
          router.push({ pathname: '/explore', params: { focus: '1' } });
        }
        return;
      }

      // Feed actions only make sense on the home timeline, where the
      // selection state lives.
      if (path === '/') {
        const action = FEED_KEYS[key];
        if (action) {
          event.preventDefault();
          window.dispatchEvent(new CustomEvent(FEED_SHORTCUT_EVENT, { detail: action }));
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (Platform.OS !== 'web') return null;

  return (
    <Modal
      visible={helpOpen}
      transparent
      animationType="fade"
      onRequestClose={() => setHelpOpen(false)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.close')}
        onPress={() => setHelpOpen(false)}
        style={[styles.backdrop, { backgroundColor: theme.overlay }]}>
        <Pressable
          onPress={() => {}}
          style={[styles.sheet, { backgroundColor: theme.background, borderColor: theme.border }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>{t('shortcuts.title')}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              hitSlop={8}
              onPress={() => setHelpOpen(false)}
              style={({ pressed }) => [
                styles.closeButton,
                { backgroundColor: theme.backgroundElement },
                pressed && { opacity: Motion.pressedOpacity },
              ]}>
              <Text style={[styles.closeLabel, { color: theme.text }]}>×</Text>
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            {SHORTCUT_ROWS.map((row) => (
              <View key={`${row.keys}-${row.labelKey}`} style={styles.row}>
                <Text style={[styles.rowLabel, { color: theme.text }]}>{t(row.labelKey)}</Text>
                <View
                  style={[
                    styles.keyCap,
                    { backgroundColor: theme.backgroundElement, borderColor: theme.borderStrong },
                  ]}>
                  <Text style={[styles.keyCapText, { color: theme.textSecondary }]}>
                    {row.keys}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  sheet: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '85%',
    borderRadius: Radius.large,
    borderWidth: Hairline,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  title: {
    ...Typography.title,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeLabel: {
    ...Typography.title,
    lineHeight: 22,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  rowLabel: {
    ...Typography.callout,
    flex: 1,
    minWidth: 0,
  },
  keyCap: {
    borderWidth: Hairline,
    borderBottomWidth: 2,
    borderRadius: Radius.small,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xxs,
  },
  keyCapText: {
    ...Typography.footnote,
    fontWeight: '600',
  },
});
