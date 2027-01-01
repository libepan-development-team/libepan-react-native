import { router } from 'expo-router';
import { useEffect } from 'react';

import { AuthScreen } from '@/components/auth/AuthScreen';
import { useAuth } from '@/context/AuthContext';

/**
 * Auth route (also the landing path for password-reset links).
 * The root layout gate renders the same screen while signed out;
 * once ready, this route bounces back to the app. No redirect
 * parameters are honored, so there is no open-redirect surface.
 */
export default function AuthRoute() {
  const { status } = useAuth();
  useEffect(() => {
    if (status === 'ready') {
      router.replace('/');
    }
  }, [status]);
  return <AuthScreen />;
}
