import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';

import { Motion, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Post } from '@/types/sns';
import { formatFullDate } from '@/utils/format';

interface Version {
  content: string;
  createdAt: string;
  current: boolean;
}

/**
 * Bottom sheet listing every version of an edited post, newest first
 * (X-style edit history): the current text on top, prior versions below
 * on a timeline rail so what changed stays auditable after an edit.
 */
export function EditHistorySheet({
  post,
  visible,
  onClose,
}: {
  post: Post;
  visible: boolean;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { locale, t } = useTranslation();

  const versions: Version[] = [
    { content: post.content, createdAt: post.editedAt ?? post.createdAt, current: true },
    ...[...(post.editHistory ?? [])]
      .reverse()
      .map((version) => ({ ...version, current: false })),
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={[styles.scrim, { backgroundColor: theme.overlay }]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('common.close')}>
        <Pressable
          style={[styles.sheet, { backgroundColor: theme.background }]}
          onPress={() => undefined}
          accessibilityViewIsModal>
          <View style={[styles.grabber, { backgroundColor: theme.borderStrong }]} />
          <Text style={[styles.title, { color: theme.text }]}>{t('post.editHistory')}</Text>
          <ScrollView showsVerticalScrollIndicator={false}>
            {versions.map((version, index) => {
              const isLast = index === versions.length - 1;
              return (
                <View key={`${version.createdAt}-${index}`} style={styles.versionRow}>
                  <View style={styles.rail}>
                    <View
                      style={[
                        styles.dot,
                        version.current
                          ? { backgroundColor: theme.accent }
                          : {
                              backgroundColor: theme.background,
                              borderColor: theme.borderStrong,
                            },
                      ]}
                    />
                    {!isLast && (
                      <View style={[styles.line, { backgroundColor: theme.border }]} />
                    )}
                  </View>
                  <View style={[styles.versionBody, !isLast && styles.versionBodySpaced]}>
                    <View style={styles.versionMeta}>
                      <Text style={[styles.versionTime, { color: theme.textSecondary }]}>
                        {formatFullDate(version.createdAt, locale)}
                      </Text>
                      {version.current && (
                        <View style={[styles.badge, { backgroundColor: theme.accentSoft }]}>
                          <Text style={[styles.badgeText, { color: theme.text }]}>
                            {t('post.currentVersion')}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text
                      selectable
                      style={[
                        styles.versionText,
                        { color: version.current ? theme.text : theme.textSecondary },
                      ]}>
                      {version.content}
                    </Text>
                  </View>
                </View>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/**
 * The "· Edited" label shown next to a post's time. Tapping it opens the
 * edit history when prior versions are known; without history (e.g. a
 * backend that only stamps editedAt) it stays a plain label.
 */
export function EditedLabel({ post, style }: { post: Post; style?: StyleProp<TextStyle> }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [historyVisible, setHistoryVisible] = useState(false);

  if (!post.editedAt) return null;
  if (!post.editHistory?.length) {
    return <Text style={style}>· {t('common.edited')}</Text>;
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('post.viewEditHistory')}
        hitSlop={{ top: 10, bottom: 10, left: Spacing.xs, right: Spacing.xs }}
        onPress={() => setHistoryVisible(true)}
        style={({ pressed }) => pressed && { opacity: Motion.pressedOpacity }}>
        <Text style={[style, styles.editedLink, { color: theme.textSecondary }]}>
          · {t('common.edited')}
        </Text>
      </Pressable>
      <EditHistorySheet
        post={post}
        visible={historyVisible}
        onClose={() => setHistoryVisible(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
    maxHeight: '88%',
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: Radius.pill,
    marginBottom: Spacing.md,
  },
  title: {
    ...Typography.title,
    paddingHorizontal: Spacing.xs,
    paddingBottom: Spacing.lg,
  },
  versionRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xs,
  },
  rail: {
    alignItems: 'center',
    width: 12,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: Radius.pill,
    borderWidth: 2,
    borderColor: 'transparent',
    marginTop: 5,
  },
  line: {
    flex: 1,
    width: 2,
    borderRadius: Radius.pill,
    marginTop: Spacing.xs,
  },
  versionBody: {
    flex: 1,
    minWidth: 0,
  },
  versionBodySpaced: {
    paddingBottom: Spacing.xl,
  },
  versionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  versionTime: {
    ...Typography.footnote,
  },
  badge: {
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xxs,
  },
  badgeText: {
    ...Typography.captionStrong,
  },
  versionText: {
    ...Typography.body,
  },
  editedLink: {
    textDecorationLine: 'underline',
    textDecorationStyle: 'dotted',
  },
});
