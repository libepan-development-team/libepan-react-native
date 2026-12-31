import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Hairline, Motion, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type TranslationKey } from '@/i18n';
import type { FanClub, FanClubCategory } from '@/types/sns';
import { formatCount } from '@/utils/format';

import { AppIcon } from './AppIcon';

export const FAN_CLUB_CATEGORY_KEYS: Record<FanClubCategory, TranslationKey> = {
  music: 'fanClub.categoryMusic',
  creator: 'fanClub.categoryCreator',
  tech: 'fanClub.categoryTech',
  lifestyle: 'fanClub.categoryLifestyle',
  game: 'fanClub.categoryGame',
  other: 'fanClub.categoryOther',
};

/** Cover band with gradient placeholder (solid + glow, like video thumbs). */
export function FanClubCover({
  club,
  height = 96,
}: {
  club: Pick<FanClub, 'coverColors' | 'coverImageUrl' | 'name'>;
  height?: number;
}) {
  if (club.coverImageUrl) {
    return (
      <Image
        source={{ uri: club.coverImageUrl }}
        style={{ height, width: '100%' }}
        contentFit="cover"
        accessibilityLabel={club.name}
      />
    );
  }
  return (
    <View style={[styles.cover, { height, backgroundColor: club.coverColors[0] }]}>
      <View style={[styles.coverGlow, { backgroundColor: club.coverColors[1] }]} />
      <View style={styles.coverGlowSmall} />
    </View>
  );
}

export function FanClubIcon({ club, size = 52 }: { club: FanClub; size?: number }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.iconCircle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: club.iconColor,
          borderColor: theme.background,
        },
      ]}>
      <AppIcon name="fanClub" size={size * 0.58} color="#FFFFFF" />
    </View>
  );
}

export function FanClubCard({ club }: { club: FanClub }) {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const membersLabel = t('fanClub.membersCount', { count: club.memberCount }).replace(
    String(club.memberCount),
    formatCount(club.memberCount, locale)
  );

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={club.name}
      onPress={() => router.push(`/fan-clubs/${club.id}`)}
      style={({ pressed }) => [
        styles.card,
        { borderColor: theme.border, backgroundColor: theme.background },
        pressed && { backgroundColor: theme.backgroundElement, opacity: Motion.pressedOpacity },
      ]}>
      <FanClubCover club={club} height={84} />
      <View style={styles.body}>
        <View style={styles.iconRow}>
          <View style={styles.iconOverlap}>
            <FanClubIcon club={club} />
          </View>
          {club.isMember ? (
            <View style={[styles.joinedBadge, { backgroundColor: theme.accentSoft }]}>
              <AppIcon name="check" size={13} color={theme.accent} />
              <Text style={[styles.joinedText, { color: theme.accent }]}>
                {t('fanClub.joinedBadge')}
              </Text>
            </View>
          ) : (
            <View style={[styles.categoryBadge, { backgroundColor: theme.backgroundElement }]}>
              <Text style={[styles.categoryText, { color: theme.textSecondary }]}>
                {t(FAN_CLUB_CATEGORY_KEYS[club.category])}
              </Text>
            </View>
          )}
        </View>
        <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
          {club.name}
        </Text>
        <Text style={[styles.owner, { color: theme.textSecondary }]} numberOfLines={1}>
          {club.owner.displayName} · @{club.owner.handle}
        </Text>
        <Text style={[styles.description, { color: theme.textSecondary }]} numberOfLines={2}>
          {club.description}
        </Text>
        <View style={styles.metaRow}>
          <AppIcon name="users" size={15} color={theme.textSecondary} />
          <Text style={[styles.metaText, { color: theme.textSecondary }]}>{membersLabel}</Text>
          <AppIcon name="lock" size={14} color={theme.textSecondary} />
          <Text style={[styles.metaText, { color: theme.textSecondary }]}>
            {t('fanClub.postCount', { count: club.postCount })}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderBottomWidth: Hairline,
    overflow: 'hidden',
  },
  cover: {
    width: '100%',
    overflow: 'hidden',
  },
  coverGlow: {
    position: 'absolute',
    right: -40,
    top: -60,
    width: 200,
    height: 200,
    borderRadius: 100,
    opacity: 0.55,
  },
  coverGlowSmall: {
    position: 'absolute',
    left: -24,
    bottom: -70,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  body: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
    gap: Spacing.xs,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  iconOverlap: {
    marginTop: -26,
  },
  iconCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
  },
  joinedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
  joinedText: {
    ...Typography.captionStrong,
  },
  categoryBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
  categoryText: {
    ...Typography.captionStrong,
  },
  name: {
    ...Typography.headline,
    marginTop: Spacing.sm,
  },
  owner: {
    ...Typography.footnote,
  },
  description: {
    ...Typography.subhead,
    marginTop: Spacing.xxs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  metaText: {
    ...Typography.footnote,
    marginRight: Spacing.sm,
  },
});
