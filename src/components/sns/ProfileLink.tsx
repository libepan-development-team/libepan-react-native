import { Link, router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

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
  return (
    <Link href={profileHref(userId)} push asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={`${name}のプロフィール`}
        style={({ pressed }) => [style, pressed && { opacity: 0.65 }]}>
        {children}
      </Pressable>
    </Link>
  );
}
