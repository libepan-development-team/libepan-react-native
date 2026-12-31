import { Link, router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { Motion } from '@/constants/theme';
import { useTranslation } from '@/i18n';

function profileHref(id: string) {
  return { pathname: '/profile/[id]' as const, params: { id } };
}

export function openProfile(id: string) {
  router.push(profileHref(id));
}

export function ProfileLink({ userId, name, style, children }: {
  userId: string;
  name: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Link href={profileHref(userId)} push asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={t('post.profileOf', { name })}
        style={({ pressed }) => [style, pressed && { opacity: Motion.pressedOpacity }]}>
        {children}
      </Pressable>
    </Link>
  );
}
