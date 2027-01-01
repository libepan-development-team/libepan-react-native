import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { Hairline, Motion, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuth, type AuthActionResult } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type TranslationKey } from '@/i18n';
import { isPasskeySupported } from '@/services/supabase/client';

/**
 * Sign-in / sign-up / password reset / step-up / first-profile screen.
 *
 * Design: monochrome, generous whitespace, one centered column, no
 * decorative frames. Security details:
 * - Auth failures use generic wording that does not reveal whether an
 *   account exists (login, sign-up and reset all behave the same way).
 * - Passwords live only in component state, are cleared after submit,
 *   and are never logged or persisted by the app.
 */

type Mode = 'login' | 'signup' | 'reset';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HANDLE_PATTERN = /^[A-Za-z0-9_]{1,30}$/;

export function AuthScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const auth = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const [noticeKey, setNoticeKey] = useState<TranslationKey | null>(null);

  const passkeyAvailable = isPasskeySupported();

  const run = async (action: () => Promise<AuthActionResult>) => {
    if (busy) return;
    setBusy(true);
    setErrorKey(null);
    setNoticeKey(null);
    try {
      return await action();
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setPassword('');
    setErrorKey(null);
    setNoticeKey(null);
  };

  const submitCredentials = async () => {
    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setErrorKey('auth.invalidEmail');
      return;
    }
    if (mode === 'reset') {
      // Always report the same outcome so the response cannot be used
      // to probe whether an account exists.
      await run(() => auth.sendPasswordReset(trimmedEmail));
      setNoticeKey('auth.resetSent');
      return;
    }
    if (mode === 'signup' && password.length < 8) {
      setErrorKey('auth.weakPassword');
      return;
    }
    if (!password) {
      setErrorKey('auth.invalidCredentials');
      return;
    }
    const result = await run(() =>
      mode === 'signup'
        ? auth.signUpWithPassword(trimmedEmail, password)
        : auth.signInWithPassword(trimmedEmail, password)
    );
    setPassword('');
    if (!result) return;
    if (result.ok) {
      if (mode === 'signup' && result.needsConfirmation) {
        setNoticeKey('auth.confirmSent');
        setMode('login');
      }
      return;
    }
    if (mode === 'signup') {
      // Do not reveal whether the address is already registered.
      if (result.code === 'weak_password') {
        setErrorKey('auth.weakPassword');
      } else if (result.code === 'validation_failed' || result.code === 'invalid_email') {
        setErrorKey('auth.invalidEmail');
      } else {
        setNoticeKey('auth.confirmSent');
        setMode('login');
      }
      return;
    }
    // Generic on purpose: wrong password, unknown account and
    // unconfirmed email all read the same.
    setErrorKey('auth.invalidCredentials');
  };

  const submitPasskey = async () => {
    const result = await run(() => auth.signInWithPasskey());
    if (result && !result.ok) setErrorKey('auth.genericError');
  };

  const submitNewPassword = async () => {
    if (password.length < 8) {
      setErrorKey('auth.weakPassword');
      return;
    }
    const result = await run(() => auth.updatePassword(password));
    setPassword('');
    if (result && !result.ok) setErrorKey('auth.genericError');
    if (result?.ok) setNoticeKey('auth.passwordUpdated');
  };

  const submitStepUpPasskey = async () => {
    const result = await run(() => auth.verifyStepUpWithPasskey());
    if (result && !result.ok) setErrorKey('auth.genericError');
  };

  const submitStepUpTotp = async () => {
    const result = await run(() => auth.verifyStepUpWithTotp(totpCode));
    setTotpCode('');
    if (result && !result.ok) setErrorKey('auth.genericError');
  };

  const submitOnboarding = async () => {
    if (!displayName.trim()) {
      setErrorKey('profileEdit.nameRequired');
      return;
    }
    if (!HANDLE_PATTERN.test(handle.trim())) {
      setErrorKey('profileEdit.usernameInvalid');
      return;
    }
    const result = await run(() =>
      auth.createFirstProfile({ displayName, handle })
    );
    if (result && !result.ok) {
      setErrorKey(result.code === 'handle_taken' ? 'account.handleTaken' : 'auth.genericError');
    }
  };

  const titleKey: TranslationKey =
    auth.status === 'needsPasswordUpdate'
      ? 'auth.resetTitle'
      : auth.status === 'needsStepUp'
        ? 'auth.stepUpTitle'
        : auth.status === 'needsProfile'
          ? 'account.createProfile'
          : mode === 'signup'
            ? 'auth.signupTitle'
            : mode === 'reset'
              ? 'auth.resetTitle'
              : 'auth.loginTitle';

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.column}>
            <Text style={[styles.brand, { color: theme.text }]}>Libepan</Text>
            <Text style={[styles.title, { color: theme.text }]}>{t(titleKey)}</Text>

            {auth.status === 'loading' ? (
              <ActivityIndicator color={theme.accent} style={styles.spinner} />
            ) : auth.status === 'needsPasswordUpdate' ? (
              <>
                <Field
                  label={t('auth.newPassword')}
                  hint={t('auth.passwordHint')}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoComplete="new-password"
                  onSubmitEditing={() => void submitNewPassword()}
                />
                <PrimaryButton
                  label={t('account.changePassword')}
                  busy={busy}
                  onPress={() => void submitNewPassword()}
                />
              </>
            ) : auth.status === 'needsStepUp' ? (
              <>
                {auth.stepUpMethods.passkey && (
                  <>
                    <Text style={[styles.body, { color: theme.textSecondary }]}>
                      {t('auth.stepUpBody')}
                    </Text>
                    <PrimaryButton
                      label={t('auth.stepUpPasskey')}
                      busy={busy}
                      onPress={() => void submitStepUpPasskey()}
                    />
                  </>
                )}
                {auth.stepUpMethods.totpFactorId && (
                  <>
                    <Text style={[styles.body, { color: theme.textSecondary }]}>
                      {t('auth.totpBody')}
                    </Text>
                    <Field
                      label={t('auth.totpCode')}
                      value={totpCode}
                      onChangeText={setTotpCode}
                      keyboardType="number-pad"
                      autoComplete="one-time-code"
                      maxLength={6}
                      onSubmitEditing={() => void submitStepUpTotp()}
                    />
                    <PrimaryButton
                      label={t('auth.verify')}
                      busy={busy}
                      onPress={() => void submitStepUpTotp()}
                    />
                  </>
                )}
                <TextButton
                  label={t('auth.cancelLogin')}
                  onPress={() => void auth.signOut()}
                />
              </>
            ) : auth.status === 'needsProfile' ? (
              <>
                <Text style={[styles.body, { color: theme.textSecondary }]}>
                  {t('auth.onboardingBody')}
                </Text>
                <Field
                  label={t('profileEdit.displayName')}
                  value={displayName}
                  onChangeText={setDisplayName}
                  autoComplete="name"
                  maxLength={50}
                />
                <Field
                  label={t('profileEdit.username')}
                  hint={t('auth.handleHint')}
                  value={handle}
                  onChangeText={(value) => setHandle(value.replace(/^@/, ''))}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="username"
                  maxLength={30}
                  onSubmitEditing={() => void submitOnboarding()}
                />
                <PrimaryButton
                  label={t('auth.onboardingStart')}
                  busy={busy}
                  onPress={() => void submitOnboarding()}
                />
                <TextButton
                  label={t('settings.logout')}
                  onPress={() => void auth.signOut()}
                />
              </>
            ) : (
              <>
                {mode === 'reset' && (
                  <Text style={[styles.body, { color: theme.textSecondary }]}>
                    {t('auth.resetBody')}
                  </Text>
                )}
                <Field
                  label={t('account.email')}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                />
                {mode !== 'reset' && (
                  <Field
                    label={t('account.password')}
                    hint={mode === 'signup' ? t('auth.passwordHint') : undefined}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    onSubmitEditing={() => void submitCredentials()}
                  />
                )}
                <PrimaryButton
                  label={t(
                    mode === 'signup'
                      ? 'auth.signupAction'
                      : mode === 'reset'
                        ? 'auth.resetSend'
                        : 'auth.loginAction'
                  )}
                  busy={busy}
                  onPress={() => void submitCredentials()}
                />

                {mode === 'login' && passkeyAvailable && (
                  <>
                    <View style={styles.dividerRow}>
                      <View style={[styles.divider, { backgroundColor: theme.border }]} />
                      <Text style={[styles.dividerText, { color: theme.textTertiary }]}>
                        {t('auth.or')}
                      </Text>
                      <View style={[styles.divider, { backgroundColor: theme.border }]} />
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy}
                      onPress={() => void submitPasskey()}
                      style={({ pressed }) => [
                        styles.passkeyButton,
                        { borderColor: theme.borderStrong },
                        pressed && { opacity: Motion.pressedOpacity },
                      ]}>
                      <AppIcon name="lock" size={18} color={theme.text} />
                      <Text style={[styles.passkeyLabel, { color: theme.text }]}>
                        {t('auth.passkeyLogin')}
                      </Text>
                    </Pressable>
                  </>
                )}

                <View style={styles.links}>
                  {mode === 'login' && (
                    <>
                      <TextButton
                        label={t('auth.forgotPassword')}
                        onPress={() => switchMode('reset')}
                      />
                      <TextButton label={t('auth.toSignup')} onPress={() => switchMode('signup')} />
                    </>
                  )}
                  {mode !== 'login' && (
                    <TextButton label={t('auth.toLogin')} onPress={() => switchMode('login')} />
                  )}
                </View>
              </>
            )}

            {errorKey && (
              <Text
                accessibilityLiveRegion="polite"
                style={[styles.message, { color: theme.like }]}>
                {t(errorKey)}
              </Text>
            )}
            {noticeKey && (
              <Text
                accessibilityLiveRegion="polite"
                style={[styles.message, { color: theme.textSecondary }]}>
                {t(noticeKey)}
              </Text>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field(props: {
  label: string;
  hint?: string;
  value: string;
  onChangeText: (value: string) => void;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address' | 'number-pad';
  autoCapitalize?: 'none' | 'sentences';
  autoCorrect?: boolean;
  autoComplete?: string;
  maxLength?: number;
  onSubmitEditing?: () => void;
}) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>{props.label}</Text>
      <TextInput
        accessibilityLabel={props.label}
        value={props.value}
        onChangeText={props.onChangeText}
        secureTextEntry={props.secureTextEntry}
        keyboardType={props.keyboardType ?? 'default'}
        autoCapitalize={props.autoCapitalize ?? 'sentences'}
        autoCorrect={props.autoCorrect ?? true}
        autoComplete={props.autoComplete as never}
        maxLength={props.maxLength}
        returnKeyType="go"
        onSubmitEditing={props.onSubmitEditing}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          styles.input,
          {
            color: theme.text,
            borderColor: focused ? theme.accent : theme.borderStrong,
            backgroundColor: theme.background,
          },
        ]}
      />
      {props.hint ? (
        <Text style={[styles.fieldHint, { color: theme.textTertiary }]}>{props.hint}</Text>
      ) : null}
    </View>
  );
}

function PrimaryButton({
  label,
  busy,
  onPress,
}: {
  label: string;
  busy: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryButton,
        { backgroundColor: theme.accent },
        pressed && !busy && { opacity: Motion.pressedOpacity },
        busy && { opacity: 0.6 },
      ]}>
      {busy ? (
        <ActivityIndicator color={theme.inverseText} />
      ) : (
        <Text style={[styles.primaryLabel, { color: theme.inverseText }]}>{label}</Text>
      )}
    </Pressable>
  );
}

function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.textButton, pressed && { opacity: Motion.pressedOpacity }]}>
      <Text style={[styles.textButtonLabel, { color: theme.textSecondary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xxl,
    paddingVertical: Spacing.xxxl,
  },
  column: {
    width: '100%',
    maxWidth: 400,
    gap: Spacing.lg,
  },
  brand: {
    ...Typography.largeTitle,
    textAlign: 'center',
  },
  title: {
    ...Typography.title,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  body: {
    ...Typography.callout,
    textAlign: 'center',
  },
  spinner: { marginTop: Spacing.xl },
  field: { gap: Spacing.xs },
  fieldLabel: { ...Typography.footnote, fontWeight: '600' },
  fieldHint: { ...Typography.caption },
  input: {
    height: 52,
    borderWidth: Hairline > 1 ? 1 : Hairline,
    borderRadius: Radius.medium,
    paddingHorizontal: Spacing.lg,
    ...Typography.body,
  },
  primaryButton: {
    height: 52,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xs,
  },
  primaryLabel: { ...Typography.headline },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  divider: { flex: 1, height: Hairline },
  dividerText: { ...Typography.footnote },
  passkeyButton: {
    height: 52,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  passkeyLabel: { ...Typography.headline },
  links: {
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  textButton: { paddingVertical: Spacing.xs, paddingHorizontal: Spacing.md },
  textButtonLabel: { ...Typography.callout },
  message: {
    ...Typography.callout,
    textAlign: 'center',
  },
});
