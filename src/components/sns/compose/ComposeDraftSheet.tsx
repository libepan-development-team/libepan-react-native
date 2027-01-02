import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import type { ComposeDraft } from '@/components/sns/compose/composeDraft';
import { Elevation, IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatRelativeTime } from '@/utils/format';

interface ComposeDraftSheetProps {
  visible: boolean;
  /** All saved drafts, newest first. */
  drafts: ComposeDraft[];
  /** Draft currently open in the composer, if any. */
  activeDraftId: string | null;
  onRestore: (draft: ComposeDraft) => void;
  onDelete: (draft: ComposeDraft) => void;
  onCancel: () => void;
}

/**
 * Bottom sheet behind the header "Drafts" link: every saved draft as a
 * row (preview, kind, age, photo/poll markers). Tapping a row opens that
 * draft; the trash button deletes just that one.
 */
export function ComposeDraftSheet({
  visible,
  drafts,
  activeDraftId,
  onRestore,
  onDelete,
  onCancel,
}: ComposeDraftSheetProps) {
  const theme = useTheme();
  const { t, locale } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable
        style={[styles.scrim, { backgroundColor: theme.overlay }]}
        onPress={onCancel}
        accessibilityRole="button"
        accessibilityLabel={t('common.cancel')}>
        <Pressable
          style={[styles.sheet, { backgroundColor: theme.background }]}
          onPress={() => undefined}>
          <View style={[styles.handle, { backgroundColor: theme.borderStrong }]} />
          <Text style={[styles.title, { color: theme.text }]}>{t('compose.drafts')}</Text>

          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {drafts.map((draft, index) => {
              const preview =
                draft.content.trim() ||
                draft.pollOptions?.filter((option) => option.trim()).join(' / ') ||
                (draft.media?.length
                  ? t('compose.draftPhotos', { count: draft.media.length })
                  : t('compose.drafts'));
              const kind = draft.replyToPostId
                ? t('compose.titleReply')
                : draft.quoteOfPostId
                  ? t('compose.titleQuote')
                  : t('compose.titleNew');
              const age =
                draft.savedAt > 0
                  ? formatRelativeTime(new Date(draft.savedAt).toISOString(), undefined, locale)
                  : '';
              const isActive = draft.id === activeDraftId;
              return (
                <View
                  key={draft.id}
                  style={[
                    styles.row,
                    index > 0 && {
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderTopColor: theme.border,
                    },
                  ]}>
                  <Pressable
                    onPress={() => onRestore(draft)}
                    accessibilityRole="button"
                    accessibilityLabel={`${t('compose.draftRestore')}: ${preview}`}
                    accessibilityState={{ selected: isActive }}
                    style={({ pressed }) => [
                      styles.rowMain,
                      { opacity: pressed ? Motion.pressedOpacity : 1 },
                    ]}>
                    <Text
                      style={[styles.preview, { color: theme.text }]}
                      numberOfLines={2}>
                      {preview}
                    </Text>
                    <View style={styles.metaRow}>
                      <Text style={[styles.meta, { color: theme.textSecondary }]}>
                        {age ? `${kind} · ${age}` : kind}
                      </Text>
                      {draft.media?.length ? (
                        <AppIcon name="image" size={IconSize.small} color={theme.textSecondary} />
                      ) : null}
                      {draft.pollOptions ? (
                        <AppIcon name="poll" size={IconSize.small} color={theme.textSecondary} />
                      ) : null}
                      {isActive ? (
                        <AppIcon name="check" size={IconSize.small} color={theme.accent} />
                      ) : null}
                    </View>
                  </Pressable>
                  <Pressable
                    onPress={() => onDelete(draft)}
                    accessibilityRole="button"
                    accessibilityLabel={`${t('common.delete')}: ${preview}`}
                    hitSlop={4}
                    style={({ pressed }) => [
                      styles.deleteButton,
                      {
                        backgroundColor: pressed ? theme.backgroundSelected : 'transparent',
                        opacity: pressed ? Motion.pressedOpacity : 1,
                      },
                    ]}>
                    <AppIcon name="trash" size={IconSize.medium} color={theme.textSecondary} />
                  </Pressable>
                </View>
              );
            })}
          </ScrollView>

          <Pressable
            onPress={onCancel}
            accessibilityRole="button"
            style={({ pressed }) => [styles.keepButton, { opacity: pressed ? Motion.pressedOpacity : 1 }]}>
            <Text style={[styles.keepButtonText, { color: theme.text }]}>
              {t('common.cancel')}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    ...Elevation.sheet,
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.sm,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: Radius.pill,
    marginBottom: Spacing.sm,
  },
  title: {
    ...Typography.headline,
  },
  list: {
    maxHeight: 420,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  rowMain: {
    flex: 1,
    minWidth: 0,
    minHeight: TouchTarget,
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    gap: Spacing.xs,
  },
  preview: {
    ...Typography.subhead,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  meta: {
    ...Typography.caption,
  },
  deleteButton: {
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keepButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TouchTarget,
  },
  keepButtonText: {
    ...Typography.callout,
    fontWeight: '600',
  },
});
