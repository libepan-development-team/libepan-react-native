import { Linking, Pressable, StyleSheet, Text } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { Motion, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { displayProfileLink } from '@/utils/profileLink';

/** Tappable website row shown under a profile bio (link icon + URL). */
export function ProfileWebsiteLink({ linkUrl }: { linkUrl: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const display = displayProfileLink(linkUrl);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={t('profile.openLink', { url: display })}
      onPress={() => {
        if (/^https?:\/\//i.test(linkUrl)) void Linking.openURL(linkUrl);
      }}
      style={({ pressed }) => [styles.row, pressed && { opacity: Motion.pressedOpacity }]}>
      <AppIcon name="link" size={15} color={theme.textSecondary} />
      <Text style={[styles.text, { color: theme.text }]} numberOfLines={1}>
        {display}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    marginTop: Spacing.sm,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  text: {
    ...Typography.subhead,
    fontWeight: '600',
    textDecorationLine: 'underline',
    flexShrink: 1,
  },
});
