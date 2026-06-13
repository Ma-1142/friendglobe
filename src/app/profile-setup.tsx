import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { AText, Avatar, Card, PrimaryButton, Screen } from '@/components/atlas-ui';
import { Atlas } from '@/constants/theme';
import { useApp } from '@/data/AppContext';

const EMOJI_CHOICES = ['🧭', '🌍', '🪐', '✈️', '🏔️', '🌊', '☕️', '📷', '🎒', '🎈'];

/** ProfileSetupScreen — spec §5.2 / §11.1. Shown once after first sign-in. */
export default function ProfileSetupScreen() {
  const { completeProfileSetup, currentUser } = useApp();
  const router = useRouter();

  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [emoji, setEmoji] = useState(EMOJI_CHOICES[0]);
  const [done, setDone] = useState(false);

  const canContinue = displayName.trim().length >= 2;

  const handleContinue = () => {
    completeProfileSetup({ displayName, bio, avatarEmoji: emoji });
    setDone(true);
  };

  // Step 2 — show the generated friend code, then enter the app.
  if (done && currentUser) {
    return (
      <Screen edges={['top', 'bottom']}>
        <View style={styles.doneContainer}>
          <View style={styles.doneHero}>
            <Avatar user={currentUser} size={96} />
            <AText variant="title">You’re on the map, {currentUser.displayName.split(' ')[0]}.</AText>
            <AText variant="body" color={Atlas.mistGray} style={styles.center}>
              This is your friend code. Share it with people you meet who don’t have Atlas yet.
            </AText>
            <Card style={styles.codeCard}>
              <AText variant="caption">YOUR FRIEND CODE</AText>
              <AText variant="mono" style={styles.codeText}>
                {currentUser.friendCode}
              </AText>
            </Card>
          </View>
          <PrimaryButton title="Enter Atlas" onPress={() => router.replace('/(tabs)/globe')} />
        </View>
      </Screen>
    );
  }

  // Step 1 — profile form.
  return (
    <Screen edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <AText variant="display">Set up your profile</AText>
          <AText variant="body" color={Atlas.mistGray}>
            Just the basics. You can add social links later.
          </AText>
        </View>

        <View style={styles.avatarRow}>
          <Avatar user={{ avatarEmoji: emoji, displayName: displayName || '?' }} size={72} />
          <View style={styles.emojiGrid}>
            {EMOJI_CHOICES.map((e) => (
              <Pressable
                key={e}
                onPress={() => setEmoji(e)}
                style={[styles.emojiChip, emoji === e && styles.emojiChipActive]}>
                <AText variant="heading">{e}</AText>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.field}>
          <AText variant="caption">DISPLAY NAME</AText>
          <TextInput
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="Your name"
            placeholderTextColor={Atlas.mistGray}
            style={styles.input}
            returnKeyType="next"
            autoCapitalize="words"
          />
        </View>

        <View style={styles.field}>
          <AText variant="caption">BIO (OPTIONAL)</AText>
          <TextInput
            value={bio}
            onChangeText={setBio}
            placeholder="A line about you"
            placeholderTextColor={Atlas.mistGray}
            style={[styles.input, styles.inputMultiline]}
            multiline
          />
        </View>

        <View style={styles.flex} />
        <PrimaryButton title="Continue" onPress={handleContinue} disabled={!canContinue} />
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { gap: 8, paddingTop: 16, paddingBottom: 24 },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 24 },
  emojiGrid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  emojiChip: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Atlas.navyElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Atlas.cardBorder,
  },
  emojiChipActive: { borderColor: Atlas.signalBlue, borderWidth: 2 },
  field: { gap: 8, marginBottom: 18 },
  input: {
    backgroundColor: Atlas.softBlack,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Atlas.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: Atlas.arcticWhite,
    fontSize: 16,
  },
  inputMultiline: { minHeight: 72, textAlignVertical: 'top' },
  doneContainer: { flex: 1, justifyContent: 'space-between', paddingVertical: 24 },
  doneHero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  center: { textAlign: 'center' },
  codeCard: { alignItems: 'center', gap: 8, paddingVertical: 20, paddingHorizontal: 32, marginTop: 8 },
  codeText: { fontSize: 26, letterSpacing: 4 },
});
