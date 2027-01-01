import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Hairline, Motion, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import {
  deletePasskey,
  enrollTotp,
  getRequirePasskey,
  isPasskeySupported,
  listPasskeys,
  listTotpFactors,
  registerPasskey,
  setRequirePasskey,
  unenrollTotp,
  verifyTotp,
  type PasskeyInfo,
  type TotpEnrollment,
  type TotpFactorInfo,
} from '@/services/supabase/security';

import { AppIcon } from './AppIcon';
import { SettingsNote, SettingsRow, SettingsToggleRow } from './SettingsUI';

/**
 * Settings > Security: passkey registration, the "require passkey
 * after password log in" toggle, and TOTP two-factor setup.
 * Mock mode shows an explanatory note only.
 */
export function SecuritySettings() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { mode, user } = useAuth();
  const [loading, setLoading] = useState(mode === 'supabase');
  const [passkeys, setPasskeys] = useState<PasskeyInfo[]>([]);
  const [requirePasskey, setRequirePasskeyState] = useState(false);
  const [totpFactors, setTotpFactors] = useState<TotpFactorInfo[]>([]);
  const [enrollment, setEnrollment] = useState<TotpEnrollment | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchSecurityState = useCallback(async () => {
    if (mode !== 'supabase' || !user) return null;
    const [passkeyList, required, factors] = await Promise.all([
      listPasskeys(),
      getRequirePasskey(user.id),
      listTotpFactors(),
    ]);
    return { passkeyList, required, factors };
  }, [mode, user]);

  const refresh = useCallback(async () => {
    const state = await fetchSecurityState();
    if (!state) return;
    setPasskeys(state.passkeyList);
    setRequirePasskeyState(state.required);
    setTotpFactors(state.factors);
    setLoading(false);
  }, [fetchSecurityState]);

  useEffect(() => {
    let active = true;
    fetchSecurityState().then((state) => {
      if (!active || !state) return;
      setPasskeys(state.passkeyList);
      setRequirePasskeyState(state.required);
      setTotpFactors(state.factors);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [fetchSecurityState]);

  if (mode !== 'supabase') {
    return <SettingsNote>{t('security.mockNote')}</SettingsNote>;
  }
  if (loading) {
    return <ActivityIndicator color={theme.accent} style={styles.spinner} />;
  }

  const verifiedTotp = totpFactors.find((factor) => factor.verified);
  const passkeySupported = isPasskeySupported();

  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await action();
    } catch {
      setError(t('auth.genericError'));
    } finally {
      setBusy(false);
    }
  };

  const addPasskey = () =>
    run(async () => {
      const result = await registerPasskey();
      if (!result.ok) {
        setError(
          result.code === 'passkey_unsupported'
            ? t('security.passkeyUnsupported')
            : t('auth.genericError')
        );
        return;
      }
      setMessage(t('security.passkeyAdded'));
      await refresh();
    });

  const removePasskey = (passkey: PasskeyInfo) =>
    run(async () => {
      const result = await deletePasskey(passkey.id);
      if (!result.ok) {
        setError(t('auth.genericError'));
        return;
      }
      // The step-up toggle is meaningless without a passkey.
      if (passkeys.length <= 1 && user) {
        await setRequirePasskey(user.id, false);
      }
      await refresh();
    });

  const toggleRequirePasskey = (value: boolean) =>
    run(async () => {
      if (!user) return;
      await setRequirePasskey(user.id, value);
      setRequirePasskeyState(value);
    });

  const startTotpEnrollment = () =>
    run(async () => {
      const result = await enrollTotp();
      if (!result.ok) {
        setError(t('auth.genericError'));
        return;
      }
      setEnrollment(result.enrollment);
    });

  const confirmTotpEnrollment = () =>
    run(async () => {
      if (!enrollment) return;
      const result = await verifyTotp(enrollment.factorId, totpCode);
      setTotpCode('');
      if (!result.ok) {
        setError(t('auth.genericError'));
        return;
      }
      setEnrollment(null);
      await refresh();
    });

  const disableTotp = () =>
    run(async () => {
      if (!verifiedTotp) return;
      const result = await unenrollTotp(verifiedTotp.id);
      if (!result.ok) {
        setError(t('auth.genericError'));
        return;
      }
      await refresh();
    });

  return (
    <>
      <View style={styles.block}>
        <Text style={[styles.blockLabel, { color: theme.text }]}>{t('security.passkey')}</Text>
        <Text style={[styles.blockDescription, { color: theme.textSecondary }]}>
          {t('security.passkeyHint')}
        </Text>
      </View>
      {passkeys.length === 0 ? (
        <SettingsNote>{t('security.notRegistered')}</SettingsNote>
      ) : (
        passkeys.map((passkey) => (
          <View key={passkey.id} style={styles.passkeyRow}>
            <AppIcon name="lock" size={20} color={theme.text} />
            <View style={styles.passkeyText}>
              <Text style={[styles.passkeyName, { color: theme.text }]} numberOfLines={1}>
                {passkey.friendlyName || t('security.passkey')}
              </Text>
              <Text style={[styles.passkeyMeta, { color: theme.textSecondary }]}>
                {t('security.registered')}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.delete')}
              disabled={busy}
              onPress={() => void removePasskey(passkey)}
              hitSlop={8}
              style={({ pressed }) => [pressed && { opacity: Motion.pressedOpacity }]}>
              <Text style={[styles.deleteLabel, { color: theme.like }]}>
                {t('common.delete')}
              </Text>
            </Pressable>
          </View>
        ))
      )}
      {passkeySupported ? (
        <SettingsRow
          icon="lock"
          label={t('security.passkeyAdd')}
          disabled={busy}
          onPress={() => void addPasskey()}
        />
      ) : (
        <SettingsNote>{t('security.passkeyUnsupported')}</SettingsNote>
      )}
      <SettingsToggleRow
        label={t('security.requirePasskey')}
        description={t('security.requirePasskeyHint')}
        value={requirePasskey && passkeys.length > 0}
        onValueChange={(value) => {
          if (passkeys.length === 0) return;
          void toggleRequirePasskey(value);
        }}
      />

      <View style={styles.block}>
        <Text style={[styles.blockLabel, { color: theme.text }]}>{t('security.totp')}</Text>
        <Text style={[styles.blockDescription, { color: theme.textSecondary }]}>
          {t('security.totpHint')}
        </Text>
      </View>
      {verifiedTotp ? (
        <>
          <SettingsNote>{t('security.registered')}</SettingsNote>
          <SettingsRow
            icon="shield"
            label={t('security.totpDisable')}
            destructive
            disabled={busy}
            onPress={() => void disableTotp()}
          />
        </>
      ) : enrollment ? (
        <View style={styles.enrollBlock}>
          <Text style={[styles.blockDescription, { color: theme.textSecondary }]}>
            {t('security.totpSetupBody')}
          </Text>
          <Text
            selectable
            style={[styles.secret, { color: theme.text, backgroundColor: theme.backgroundElement }]}>
            {enrollment.secret}
          </Text>
          <TextInput
            accessibilityLabel={t('auth.totpCode')}
            value={totpCode}
            onChangeText={setTotpCode}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder={t('auth.totpCode')}
            placeholderTextColor={theme.textTertiary}
            style={[
              styles.codeInput,
              { color: theme.text, borderColor: theme.borderStrong },
            ]}
          />
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void confirmTotpEnrollment()}
            style={({ pressed }) => [
              styles.confirmButton,
              { backgroundColor: theme.accent },
              pressed && !busy && { opacity: Motion.pressedOpacity },
            ]}>
            <Text style={[styles.confirmLabel, { color: theme.inverseText }]}>
              {t('auth.verify')}
            </Text>
          </Pressable>
        </View>
      ) : (
        <SettingsRow
          icon="shield"
          label={t('security.totpAdd')}
          disabled={busy}
          onPress={() => void startTotpEnrollment()}
        />
      )}

      {message && <SettingsNote>{message}</SettingsNote>}
      {error && (
        <Text style={[styles.error, { color: theme.like }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  spinner: { marginTop: Spacing.xl },
  block: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.sm,
    gap: Spacing.xxs,
  },
  blockLabel: { ...Typography.headline, fontWeight: '500' },
  blockDescription: { ...Typography.footnote },
  passkeyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 56,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  passkeyText: { flex: 1, minWidth: 0, gap: Spacing.xxs },
  passkeyName: { ...Typography.headline, fontWeight: '500' },
  passkeyMeta: { ...Typography.footnote },
  deleteLabel: { ...Typography.callout, fontWeight: '600' },
  enrollBlock: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: Spacing.md,
  },
  secret: {
    ...Typography.callout,
    fontVariant: ['tabular-nums'],
    letterSpacing: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderRadius: Radius.small,
    overflow: 'hidden',
  },
  codeInput: {
    height: 52,
    borderWidth: Hairline > 1 ? 1 : Hairline,
    borderRadius: Radius.medium,
    paddingHorizontal: Spacing.lg,
    ...Typography.body,
  },
  confirmButton: {
    height: 48,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmLabel: { ...Typography.headline },
  error: {
    ...Typography.callout,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
});
