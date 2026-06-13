import { Ionicons } from '@expo/vector-icons';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';

import { AText, Avatar, Card, Divider, PrimaryButton } from '@/components/atlas-ui';
import { Atlas } from '@/constants/theme';
import { useApp } from '@/data/AppContext';
import type { SocialLinks } from '@/data/types';
import { formatMonthYear } from '@/utils/format';

const SOCIAL_FIELDS: { key: keyof SocialLinks; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'instagram', label: 'Instagram', icon: 'logo-instagram' },
  { key: 'x', label: 'X', icon: 'logo-twitter' },
  { key: 'tiktok', label: 'TikTok', icon: 'logo-tiktok' },
  { key: 'website', label: 'Website', icon: 'globe-outline' },
];

/** ProfileScreen — spec §5.2. Your profile + social links + settings. */
export default function ProfileScreen() {
  const {
    currentUser,
    stats,
    signOut,
    updateProfile,
    setSocialLinks,
    setLocationSharing,
    updateCurrentLocation,
  } = useApp();
  const router = useRouter();
  const tabBarHeight = useBottomTabBarHeight();

  const [name, setName] = useState(currentUser?.displayName ?? '');
  const [bio, setBio] = useState(currentUser?.bio ?? '');
  const [links, setLinks] = useState<SocialLinks>(currentUser?.socialLinks ?? {});

  if (!currentUser) return null;

  const saveLink = (key: keyof SocialLinks, value: string) => {
    const next = { ...links, [key]: value || undefined };
    setLinks(next);
    setSocialLinks(next);
  };

  const handleUpdateLocation = () => {
    // Mock: a real build reads coarse country/region from CoreLocation (spec §6.5).
    updateCurrentLocation({
      country: 'United States',
      region: 'California',
      updatedAt: Date.now(),
    });
  };

  const handleSignOut = () => {
    signOut();
    router.replace('/');
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabBarHeight + 24 }]}
        keyboardShouldPersistTaps="handled">
        <AText variant="display" style={styles.title}>
          Profile
        </AText>

        {/* Header */}
        <Card style={styles.headerCard}>
          <Avatar user={currentUser} size={72} />
          <View style={styles.headerFields}>
            <TextInput
              value={name}
              onChangeText={setName}
              onEndEditing={() => updateProfile({ displayName: name.trim() || currentUser.displayName })}
              style={styles.nameInput}
              placeholder="Your name"
              placeholderTextColor={Atlas.mistGray}
            />
            <TextInput
              value={bio}
              onChangeText={setBio}
              onEndEditing={() => updateProfile({ bio: bio.trim() })}
              style={styles.bioInput}
              placeholder="Add a bio"
              placeholderTextColor={Atlas.mistGray}
              multiline
            />
          </View>
        </Card>

        {/* Friend code */}
        <Card style={styles.codeCard}>
          <View style={styles.codeLeft}>
            <AText variant="caption">YOUR FRIEND CODE</AText>
            <AText variant="mono">{currentUser.friendCode}</AText>
          </View>
          <Pressable
            hitSlop={8}
            onPress={() =>
              Share.share({ message: `Add me on Atlas — my friend code is ${currentUser.friendCode}` })
            }>
            <Ionicons name="share-outline" size={22} color={Atlas.signalBlue} />
          </Pressable>
        </Card>

        {/* Social links */}
        <View style={styles.section}>
          <AText variant="caption">SOCIAL LINKS</AText>
          <Card style={styles.linksCard}>
            {SOCIAL_FIELDS.map((f, i) => (
              <View key={f.key}>
                {i > 0 && <Divider />}
                <View style={styles.linkRow}>
                  <Ionicons name={f.icon} size={20} color={Atlas.mistGray} />
                  <TextInput
                    value={links[f.key] ?? ''}
                    onChangeText={(t) => setLinks((p) => ({ ...p, [f.key]: t }))}
                    onEndEditing={() => saveLink(f.key, links[f.key] ?? '')}
                    placeholder={`${f.label} handle or URL`}
                    placeholderTextColor={Atlas.mistGray}
                    style={styles.linkInput}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              </View>
            ))}
          </Card>
        </View>

        {/* Settings */}
        <View style={styles.section}>
          <AText variant="caption">SETTINGS</AText>
          <Card style={styles.settingsCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingText}>
                <AText variant="body">Share my current location</AText>
                <AText variant="caption">
                  When on, friends can see which country and region you’re in.
                </AText>
              </View>
              <Switch
                value={currentUser.locationSharingEnabled}
                onValueChange={setLocationSharing}
                trackColor={{ true: Atlas.signalBlue, false: Atlas.navyElevated }}
                thumbColor={Atlas.arcticWhite}
              />
            </View>

            {currentUser.locationSharingEnabled && (
              <>
                <Divider />
                <Pressable style={styles.settingButton} onPress={handleUpdateLocation}>
                  <Ionicons name="location-outline" size={20} color={Atlas.signalBlue} />
                  <View style={styles.settingText}>
                    <AText variant="body" color={Atlas.signalBlue}>
                      Update current location
                    </AText>
                    {currentUser.currentLocation && (
                      <AText variant="caption">
                        Currently: {currentUser.currentLocation.region},{' '}
                        {currentUser.currentLocation.country}
                      </AText>
                    )}
                  </View>
                </Pressable>
              </>
            )}
          </Card>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <StatBox value={String(stats.totalFriends)} label="Friends" />
          <StatBox value={String(stats.countries)} label="Countries" />
          <StatBox
            value={stats.firstFriendDate ? formatMonthYear(stats.firstFriendDate) : '—'}
            label="First friend"
          />
        </View>

        <PrimaryButton title="Sign out" variant="secondary" onPress={handleSignOut} />
      </ScrollView>
    </View>
  );
}

function StatBox({ value, label }: { value: string; label: string }) {
  return (
    <Card style={styles.statBox}>
      <AText variant="heading" numberOfLines={1}>
        {value}
      </AText>
      <AText variant="caption">{label}</AText>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Atlas.deepNavy },
  content: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 40, gap: 16 },
  title: { marginBottom: 4 },
  headerCard: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  headerFields: { flex: 1, gap: 4 },
  nameInput: { color: Atlas.arcticWhite, fontSize: 20, fontWeight: '600' },
  bioInput: { color: Atlas.mistGray, fontSize: 14 },
  codeCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  codeLeft: { gap: 4 },
  section: { gap: 8 },
  linksCard: { padding: 0 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  linkInput: { flex: 1, color: Atlas.arcticWhite, fontSize: 15 },
  settingsCard: { gap: 4 },
  settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  settingText: { flex: 1, gap: 2 },
  settingButton: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  statsRow: { flexDirection: 'row', gap: 10 },
  statBox: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 16 },
});
