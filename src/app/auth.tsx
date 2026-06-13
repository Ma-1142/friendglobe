import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AText, Screen } from '@/components/atlas-ui';
import { Atlas } from '@/constants/theme';
import { useApp } from '@/data/AppContext';

/** AuthScreen — spec §5.2. Mock "Sign in with Apple" (real Apple auth needs a dev build). */
export default function AuthScreen() {
  const { signIn } = useApp();
  const router = useRouter();

  const handleSignIn = () => {
    signIn();
    router.replace('/');
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.container}>
        <View style={styles.hero}>
          <View style={styles.logo}>
            <Ionicons name="globe-outline" size={64} color={Atlas.signalBlue} />
          </View>
          <AText variant="display" style={styles.title}>
            Atlas
          </AText>
          <AText variant="body" color={Atlas.mistGray} style={styles.tagline}>
            A map of everyone you’ve met,{'\n'}pinned where you met them.
          </AText>
        </View>

        <View style={styles.footer}>
          <Pressable
            onPress={handleSignIn}
            style={({ pressed }) => [styles.appleButton, pressed && { opacity: 0.85 }]}>
            <Ionicons name="logo-apple" size={20} color="#000" />
            <AText variant="heading" color="#000">
              Sign in with Apple
            </AText>
          </Pressable>
          <AText variant="caption" style={styles.note}>
            Prototype build — this is a mock sign-in. No account required.
          </AText>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'space-between', paddingVertical: 24 },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 },
  logo: {
    width: 112,
    height: 112,
    borderRadius: 28,
    backgroundColor: Atlas.navyElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Atlas.cardBorder,
  },
  title: { fontSize: 40 },
  tagline: { textAlign: 'center', lineHeight: 22 },
  footer: { gap: 14 },
  appleButton: {
    height: 52,
    borderRadius: 14,
    backgroundColor: Atlas.arcticWhite,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  note: { textAlign: 'center' },
});
