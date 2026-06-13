import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AText, Avatar, Card, Screen } from '@/components/atlas-ui';
import { Atlas } from '@/constants/theme';
import { useApp } from '@/data/AppContext';
import type { SocialLinks } from '@/data/types';
import { formatDayMonthYear } from '@/utils/format';
import { countryCodeToFlag } from '@/utils/location';

const SOCIALS: { key: keyof SocialLinks; label: string; icon: keyof typeof Ionicons.glyphMap; url: (v: string) => string }[] = [
  { key: 'instagram', label: 'Instagram', icon: 'logo-instagram', url: (v) => `https://instagram.com/${v.replace('@', '')}` },
  { key: 'x', label: 'X', icon: 'logo-twitter', url: (v) => `https://x.com/${v.replace('@', '')}` },
  { key: 'tiktok', label: 'TikTok', icon: 'logo-tiktok', url: (v) => `https://tiktok.com/@${v.replace('@', '')}` },
  { key: 'website', label: 'Website', icon: 'globe-outline', url: (v) => (v.startsWith('http') ? v : `https://${v}`) },
];

/** FriendDetailScreen — spec §5.2. Where/when you met + bio + social links. */
export default function FriendDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getConnectionById } = useApp();
  const router = useRouter();

  const connection = id ? getConnectionById(id) : undefined;

  if (!connection) {
    return (
      <Screen edges={['top']}>
        <BackButton onPress={() => router.back()} />
        <AText variant="body" style={styles.missing}>
          This friend could not be found.
        </AText>
      </Screen>
    );
  }

  const { user, friendship } = connection;
  const links = user.socialLinks ?? {};
  const activeLinks = SOCIALS.filter((s) => links[s.key]);

  return (
    <Screen edges={['top']} padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <BackButton onPress={() => router.back()} />

        <View style={styles.header}>
          <Avatar user={user} size={96} />
          <AText variant="title">{user.displayName}</AText>
          {user.bio ? (
            <AText variant="body" color={Atlas.mistGray} style={styles.center}>
              {user.bio}
            </AText>
          ) : null}
        </View>

        {/* The core data point — where & when you met */}
        <Card style={styles.metCard}>
          <AText variant="caption">WHERE YOU MET</AText>
          <AText variant="title">
            {countryCodeToFlag(friendship.metCountryCode)} {friendship.metCity}
          </AText>
          <AText variant="body" color={Atlas.mistGray}>
            {friendship.metRegion ? `${friendship.metRegion}, ` : ''}
            {friendship.metCountry}
          </AText>
          <View style={styles.metMeta}>
            <Ionicons name="calendar-outline" size={15} color={Atlas.mistGray} />
            <AText variant="caption">Met on {formatDayMonthYear(friendship.metAtTimestamp)}</AText>
          </View>
          {friendship.meetingCount > 1 && (
            <View style={styles.metMeta}>
              <Ionicons name="repeat-outline" size={15} color={Atlas.mistGray} />
              <AText variant="caption">Met {friendship.meetingCount} times</AText>
            </View>
          )}
        </Card>

        {/* Current location, if they share it */}
        {user.locationSharingEnabled && user.currentLocation && (
          <Card style={styles.currentCard}>
            <Ionicons name="navigate-circle" size={22} color={Atlas.warmAmber} />
            <AText variant="body">
              Currently in {user.currentLocation.region}, {user.currentLocation.country}
            </AText>
          </Card>
        )}

        {/* Social links */}
        {activeLinks.length > 0 && (
          <View style={styles.section}>
            <AText variant="caption">FIND THEM ON</AText>
            <View style={styles.socialRow}>
              {activeLinks.map((s) => (
                <Pressable
                  key={s.key}
                  style={styles.socialChip}
                  onPress={() => Linking.openURL(s.url(links[s.key] as string))}>
                  <Ionicons name={s.icon} size={20} color={Atlas.arcticWhite} />
                  <AText variant="body">{s.label}</AText>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable style={styles.back} onPress={onPress} hitSlop={10}>
      <Ionicons name="chevron-back" size={26} color={Atlas.arcticWhite} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 40, gap: 18 },
  back: { paddingVertical: 8, alignSelf: 'flex-start' },
  header: { alignItems: 'center', gap: 10 },
  center: { textAlign: 'center' },
  metCard: { gap: 6 },
  metMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  currentCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  section: { gap: 10 },
  socialRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  socialChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Atlas.softBlack,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Atlas.cardBorder,
  },
  missing: { textAlign: 'center', marginTop: 40 },
});
