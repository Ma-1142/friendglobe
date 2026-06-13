import { Redirect } from 'expo-router';

import { useApp } from '@/data/AppContext';

/** Auth gate — spec §5.1. Routes to sign-in, profile setup, or the globe. */
export default function Index() {
  const { authState } = useApp();

  if (authState === 'unauthenticated') return <Redirect href="/auth" />;
  if (authState === 'no-profile') return <Redirect href="/profile-setup" />;
  return <Redirect href="/(tabs)/globe" />;
}
