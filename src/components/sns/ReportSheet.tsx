import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Hairline, IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type TranslationKey } from '@/i18n';
import type { ReportReason, ReportTargetType } from '@/types/sns';
import { REPORT_REASONS } from '@/utils/moderation';

import { AppIcon } from './AppIcon';

const REASON_LABEL_KEYS: Record<ReportReason, TranslationKey> = {
  spam: 'safety.reasonSpam',
  harassment: 'safety.reasonHarassment',
  hate: 'safety.reasonHate',
  violence: 'safety.reasonViolence',
  sexual: 'safety.reasonSexual',
  misinformation: 'safety.reasonMisinformation',
  impersonation: 'safety.reasonImpersonation',
  other: 'safety.reasonOther',
};

export interface ReportSheetProps {
  visible: boolean;
  targetType: ReportTargetType;
  /** Post id for 'post', profile id for 'user', page id for 'libepedia'. */
  targetId: string;
  /** Handle of the reported author/profile, for the user-report title. */
  targetHandle?: string;
  onClose: () => void;
}

/**
 * Bottom sheet to report a post, a profile, or a LibePedia page:
 * pick a reason, optionally add detail, send, then a thanks state.
 */
export function ReportSheet({ visible, targetType, targetId, targetHandle, onClose }: ReportSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { reportPost, reportUser, reportLibepediaPage } = useFeed();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [detail, setDetail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  // Fresh form each time the sheet opens for a (possibly new) target:
  // adjust state during render when the open target changes.
  const openKey = visible ? `${targetType}:${targetId}` : null;
  const [lastOpenKey, setLastOpenKey] = useState<string | null>(null);
  if (openKey !== lastOpenKey) {
    setLastOpenKey(openKey);
    if (openKey) {
      setReason(null);
      setDetail('');
      setSubmitting(false);
      setSent(false);
    }
  }

  const submit = async () => {
    if (!reason || submitting) return;
    setSubmitting(true);
    try {
      if (targetType === 'post') {
        await reportPost(targetId, reason, detail);
      } else if (targetType === 'libepedia') {
        await reportLibepediaPage(targetId, reason, detail);
      } else {
        await reportUser(targetId, reason, detail);
      }
      setSent(true);
    } catch {
      // Keep the form open so the user can retry.
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    targetType === 'post'
      ? t('safety.reportPostTitle')
      : targetType === 'libepedia'
        ? t('safety.reportLibepediaTitle')
        : t('safety.reportUserTitle', { handle: targetHandle ?? '' });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable
          style={[styles.scrim, { backgroundColor: theme.overlay }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}>
          <Pressable
            style={[styles.sheet, { backgroundColor: theme.background }]}
            onPress={() => undefined}>
            <View style={[styles.grabber, { backgroundColor: theme.borderStrong }]} />
            {sent ? (
              <View style={styles.thanks}>
                <View style={[styles.thanksIcon, { backgroundColor: theme.accentSoft }]}>
                  <AppIcon name="check" size={IconSize.large} color={theme.accent} />
                </View>
                <Text style={[styles.title, styles.thanksTitle, { color: theme.text }]}>
                  {t('safety.reportThanksTitle')}
                </Text>
                <Text style={[styles.thanksBody, { color: theme.textSecondary }]}>
                  {t('safety.reportThanksBody')}
                </Text>
                <Pressable
                  onPress={onClose}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.primaryButton,
                    { backgroundColor: theme.accent, opacity: pressed ? Motion.pressedOpacity : 1 },
                  ]}>
                  <Text style={[styles.primaryButtonText, { color: theme.inverseText }]}>
                    {t('common.close')}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <>
                <View style={styles.header}>
                  <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
                    {title}
                  </Text>
                  <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                    {t('safety.reportReason')}
                  </Text>
                </View>
                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                  {REPORT_REASONS.map((candidate) => {
                    const selected = reason === candidate;
                    return (
                      <Pressable
                        key={candidate}
                        onPress={() => setReason(candidate)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        style={({ pressed }) => [
                          styles.reasonRow,
                          { borderBottomColor: theme.border },
                          pressed && { backgroundColor: theme.backgroundElement },
                        ]}>
                        <Text style={[styles.reasonLabel, { color: theme.text }]}>
                          {t(REASON_LABEL_KEYS[candidate])}
                        </Text>
                        <View
                          style={[
                            styles.radio,
                            {
                              borderColor: selected ? theme.accent : theme.borderStrong,
                              backgroundColor: selected ? theme.accent : 'transparent',
                            },
                          ]}>
                          {selected && (
                            <AppIcon name="check" size={12} color={theme.inverseText} />
                          )}
                        </View>
                      </Pressable>
                    );
                  })}
                  <Text style={[styles.detailLabel, { color: theme.textSecondary }]}>
                    {t('safety.reportDetail')}
                  </Text>
                  <TextInput
                    value={detail}
                    onChangeText={setDetail}
                    placeholder={t('safety.reportDetailPlaceholder')}
                    placeholderTextColor={theme.textTertiary}
                    multiline
                    maxLength={500}
                    style={[
                      styles.detailInput,
                      {
                        color: theme.text,
                        borderColor: theme.borderStrong,
                        backgroundColor: theme.backgroundElement,
                      },
                    ]}
                  />
                  <Pressable
                    onPress={() => void submit()}
                    disabled={!reason || submitting}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: !reason || submitting, busy: submitting }}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      {
                        backgroundColor: theme.accent,
                        opacity: !reason || submitting ? 0.4 : pressed ? Motion.pressedOpacity : 1,
                      },
                    ]}>
                    <Text style={[styles.primaryButtonText, { color: theme.inverseText }]}>
                      {t('safety.reportSubmit')}
                    </Text>
                  </Pressable>
                </ScrollView>
              </>
            )}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
  header: {
    gap: Spacing.xxs,
    paddingHorizontal: Spacing.xs,
    paddingBottom: Spacing.sm,
  },
  title: {
    ...Typography.title,
  },
  subtitle: {
    ...Typography.footnote,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: TouchTarget + Spacing.xs,
    paddingHorizontal: Spacing.xs,
    borderBottomWidth: Hairline,
  },
  reasonLabel: {
    ...Typography.callout,
    flexShrink: 1,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailLabel: {
    ...Typography.footnote,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  detailInput: {
    minHeight: 84,
    borderWidth: Hairline,
    borderRadius: Radius.medium,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    textAlignVertical: 'top',
    ...Typography.callout,
  },
  primaryButton: {
    minHeight: TouchTarget + Spacing.xs,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.xl,
  },
  primaryButtonText: {
    ...Typography.bodyStrong,
  },
  thanks: {
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xl,
    gap: Spacing.md,
  },
  thanksIcon: {
    width: 64,
    height: 64,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thanksTitle: {
    textAlign: 'center',
  },
  thanksBody: {
    ...Typography.subhead,
    textAlign: 'center',
    maxWidth: 320,
  },
});
