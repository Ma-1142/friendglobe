import { Ionicons } from '@expo/vector-icons';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { AText, Avatar, Card, Divider } from '@/components/atlas-ui';
import { Atlas } from '@/constants/theme';
import { useApp } from '@/data/AppContext';
import type { FriendConnection } from '@/data/types';
import { formatDayMonthYear } from '@/utils/format';
import { countryCodeToFlag } from '@/utils/location';

type SortMode = 'recent' | 'country';

/** FriendsListScreen — spec §5.2. List alternative to the globe. */
export default function FriendsScreen() {
  const { friends, incomingRequests, acceptRequest, declineRequest } = useApp();
  const router = useRouter();
  const tabBarHeight = useBottomTabBarHeight();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortMode>('recent');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? friends.filter(
          (c) =>
            c.user.displayName.toLowerCase().includes(q) ||
            c.friendship.metCity.toLowerCase().includes(q) ||
            c.friendship.metCountry.toLowerCase().includes(q),
        )
      : friends;
    if (sort === 'country') {
      return [...list].sort((a, b) =>
        a.friendship.metCountry.localeCompare(b.friendship.metCountry),
      );
    }
    return list; // already sorted newest-first by the store
  }, [friends, query, sort]);

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabBarHeight + 24 }]}
        keyboardShouldPersistTaps="handled">
        <AText variant="display" style={styles.title}>
          Friends
        </AText>

        {/* Search your existing friends only — NOT a user search (spec §5.2) */}
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={Atlas.mistGray} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search your friends"
            placeholderTextColor={Atlas.mistGray}
            style={styles.searchInput}
            autoCapitalize="none"
          />
        </View>

        {/* Pending requests */}
        {incomingRequests.length > 0 && (
          <View style={styles.section}>
            <AText variant="caption">PENDING REQUESTS</AText>
            {incomingRequests.map((c) => (
              <Card key={c.friendship.id} style={styles.pendingCard}>
                <Avatar user={c.user} size={44} />
                <View style={styles.pendingBody}>
                  <AText variant="heading" numberOfLines={1}>
                    {c.user.displayName}
                  </AText>
                  <AText variant="caption" numberOfLines={1}>
                    {countryCodeToFlag(c.friendship.metCountryCode)} Met in {c.friendship.metCity}
                  </AText>
                </View>
                <Pressable
                  style={styles.acceptBtn}
                  onPress={() => acceptRequest(c.friendship.id)}>
                  <Ionicons name="checkmark" size={20} color={Atlas.deepNavy} />
                </Pressable>
                <Pressable
                  style={styles.declineBtn}
                  onPress={() => declineRequest(c.friendship.id)}>
                  <Ionicons name="close" size={20} color={Atlas.mistGray} />
                </Pressable>
              </Card>
            ))}
          </View>
        )}

        {/* Sort toggle */}
        <View style={styles.sortRow}>
          <SortPill label="Recent" active={sort === 'recent'} onPress={() => setSort('recent')} />
          <SortPill
            label="By country"
            active={sort === 'country'}
            onPress={() => setSort('country')}
          />
        </View>

        {/* Friend rows */}
        {filtered.length === 0 ? (
          <AText variant="caption" style={styles.emptyText}>
            {friends.length === 0
              ? 'No friends yet. Meet someone and scan their code.'
              : 'No matches.'}
          </AText>
        ) : (
          <Card style={styles.listCard}>
            {filtered.map((c, i) => (
              <View key={c.friendship.id}>
                {i > 0 && <Divider />}
                <FriendRow connection={c} onPress={() => router.push(`/friend/${c.friendship.id}`)} />
              </View>
            ))}
          </Card>
        )}
      </ScrollView>
    </View>
  );
}

function SortPill({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.pill, active && styles.pillActive]}>
      <AText variant="caption" color={active ? Atlas.deepNavy : Atlas.mistGray}>
        {label}
      </AText>
    </Pressable>
  );
}

function FriendRow({
  connection,
  onPress,
}: {
  connection: FriendConnection;
  onPress: () => void;
}) {
  const { user, friendship } = connection;
  return (
    <Pressable style={styles.row} onPress={onPress}>
      <Avatar user={user} size={46} />
      <View style={styles.rowBody}>
        <AText variant="heading" numberOfLines={1}>
          {user.displayName}
        </AText>
        <AText variant="caption" numberOfLines={1}>
          {countryCodeToFlag(friendship.metCountryCode)} {friendship.metCity}, {friendship.metCountry}
        </AText>
      </View>
      <AText variant="caption">{formatDayMonthYear(friendship.metAtTimestamp)}</AText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Atlas.deepNavy },
  content: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 40, gap: 16 },
  title: { marginBottom: 4 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Atlas.softBlack,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Atlas.cardBorder,
  },
  searchInput: { flex: 1, color: Atlas.arcticWhite, fontSize: 15 },
  section: { gap: 10 },
  pendingCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pendingBody: { flex: 1, gap: 3 },
  acceptBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Atlas.signalBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Atlas.navyElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sortRow: { flexDirection: 'row', gap: 8 },
  pill: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: Atlas.softBlack,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Atlas.cardBorder,
  },
  pillActive: { backgroundColor: Atlas.arcticWhite, borderColor: Atlas.arcticWhite },
  listCard: { padding: 0, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  rowBody: { flex: 1, gap: 3 },
  emptyText: { textAlign: 'center', paddingVertical: 40 },
});
