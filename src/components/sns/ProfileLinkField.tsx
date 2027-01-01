import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

/** "リンク" input shared by profile edit and profile creation. */
export function ProfileLinkField({
  value,
  onChangeText,
  error,
}: {
  value: string;
  onChangeText: (value: string) => void;
  error: string | null;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.textSecondary }]}>
        {t('profileEdit.link')}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={t('profileEdit.linkPlaceholder')}
        placeholderTextColor={theme.textSecondary}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        inputMode="url"
        maxLength={2048}
        accessibilityLabel={t('profileEdit.link')}
        style={[
          styles.input,
          {
            color: theme.text,
            borderColor: error ? theme.like : theme.borderStrong,
            backgroundColor: theme.backgroundElement,
          },
        ]}
      />
      {error ? <Text style={[styles.errorText, { color: theme.like }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontSize: 13, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderRadius: Radius.medium,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  errorText: { fontSize: 12, fontWeight: '600' },
});
