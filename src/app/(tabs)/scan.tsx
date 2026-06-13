import { Ionicons } from '@expo/vector-icons';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { AText, Avatar, Card, PrimaryButton } from '@/components/atlas-ui';
import { Atlas } from '@/constants/theme';
import { useApp } from '@/data/AppContext';
import { ME_ID } from '@/data/seed';
import { isCompleteFriendCode, normalizeFriendCode } from '@/utils/friendCode';

const LINK_BASE = 'https://atlas.app/add';

/** ScanScreen — spec §5.2 / §6.1 / §6.2. QR + your code + friend-code entry. */
export default function ScanScreen() {
  const { currentUser, addFriendByCode } = useApp();
  const router = useRouter();
  const tabBarHeight = useBottomTabBarHeight();
  const [code, setCode] = useState('');

  if (!currentUser) return null;
  const universalLink = `${LINK_BASE}/${ME_ID}`;

  const handleShare = () => {
    Share.share({
      message: `Add me on Atlas — my friend code is ${currentUser.friendCode}\n${universalLink}`,
    });
  };

  const handleAdd = () => {
    const normalized = normalizeFriendCode(code);
    const result = addFriendByCode(normalized);
    if (!result.ok) {
      const messages: Record<string, string> = {
        not_found: 'No user found with that code. Check it and try again.',
        self: 'That’s your own code!',
        already_friends: 'You’re already friends with this person.',
      };
      Alert.alert('Hmm', messages[result.reason]);
      return;
    }
    setCode('');
    const name = result.connection.user.displayName;
    Alert.alert(
      result.alreadyExisted ? 'Request already sent' : 'Request sent',
      `${name} will appear on your globe once they accept.`,
      [{ text: 'View friends', onPress: () => router.push('/(tabs)/friends') }, { text: 'OK' }],
    );
  };

  const canAdd = isCompleteFriendCode(code);

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={80}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: tabBarHeight + 24 }]}
          keyboardShouldPersistTaps="handled">
          <AText variant="display" style={styles.title}>
            Add a friend
          </AText>

          {/* Camera viewfinder — real scanning runs on-device; stubbed in prototype */}
          <Card style={styles.viewfinder}>
            <Ionicons name="scan-outline" size={56} color={Atlas.mistGray} />
            <AText variant="caption" style={styles.center}>
              Point the camera at a friend’s Atlas QR code.
            </AText>
            <AText variant="caption" color={Atlas.mistGray} style={styles.center}>
              (Camera scanning activates on a real device. For now, use a friend
              code below — try{' '}
              <AText variant="caption" color={Atlas.warmAmber}>
                NOAH4K2P
              </AText>
              .)
            </AText>
          </Card>

          {/* Your QR + friend code */}
          <Card style={styles.qrCard}>
            <AText variant="caption">YOUR QR CODE</AText>
            <View style={styles.qrBox}>
              <QRCode
                value={universalLink}
                size={170}
                color={Atlas.deepNavy}
                backgroundColor={Atlas.arcticWhite}
              />
            </View>
            <View style={styles.codeRow}>
              <Avatar user={currentUser} size={32} />
              <AText variant="mono">{currentUser.friendCode}</AText>
            </View>
            <Pressable style={styles.shareBtn} onPress={handleShare}>
              <Ionicons name="share-outline" size={18} color={Atlas.signalBlue} />
              <AText variant="heading" color={Atlas.signalBlue}>
                Share
              </AText>
            </Pressable>
          </Card>

          {/* Friend code entry */}
          <Card style={styles.entryCard}>
            <AText variant="heading">Have a friend code?</AText>
            <AText variant="caption">
              For when you met someone who downloaded Atlas later.
            </AText>
            <TextInput
              value={code}
              onChangeText={(t) => setCode(normalizeFriendCode(t))}
              placeholder="8-character code"
              placeholderTextColor={Atlas.mistGray}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={8}
              style={styles.codeInput}
            />
            <PrimaryButton title="Add friend" onPress={handleAdd} disabled={!canAdd} />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: Atlas.deepNavy },
  content: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 40, gap: 16 },
  title: { marginBottom: 4 },
  center: { textAlign: 'center' },
  viewfinder: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 26,
    borderStyle: 'dashed',
    borderColor: Atlas.mistGray,
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  qrCard: { alignItems: 'center', gap: 14 },
  qrBox: { backgroundColor: Atlas.arcticWhite, padding: 14, borderRadius: 14 },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  shareBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 },
  entryCard: { gap: 12 },
  codeInput: {
    backgroundColor: Atlas.navyElevated,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Atlas.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: Atlas.arcticWhite,
    fontSize: 20,
    letterSpacing: 4,
    textAlign: 'center',
  },
});
