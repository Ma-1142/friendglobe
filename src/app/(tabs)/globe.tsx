import { Ionicons } from '@expo/vector-icons';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line } from 'react-native-svg';

import { AText, Avatar, Divider } from '@/components/atlas-ui';
import { GlobeView, type GlobeData, type GlobeStyle } from '@/components/GlobeView';
import { localHour, TimeZoneTicker, type TickerItem } from '@/components/TimeZoneTicker';
import { Atlas } from '@/constants/theme';
import { useApp } from '@/data/AppContext';
import { DEFAULT_HOME } from '@/data/seed';
import { formatDayMonthYear, formatThousands } from '@/utils/format';
import { clusterConnections, connectionThickness, countryCodeToFlag, haversineKm } from '@/utils/location';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Friends met within this distance collapse into one stacked pin. */
const CLUSTER_KM = 200;

/** GlobeScreen (home) — spec §5.2 / §7. The globe IS the screen. */
export default function GlobeScreen() {
  const { friends, currentUser } = useApp();
  const router = useRouter();
  const tabBarHeight = useBottomTabBarHeight();
  const insets = useSafeAreaInsets();
  // Long-press people list: which cluster, where the pin landed, and the panel's box.
  const [infoId, setInfoId] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<{ id: string; x: number; y: number } | null>(null);
  const [panelRect, setPanelRect] = useState<Rect | null>(null);
  const [resetToken, setResetToken] = useState(0);
  const [globeStyle, setGlobeStyle] = useState<GlobeStyle>('earth');

  const home = currentUser?.homeCoordinate ?? DEFAULT_HOME;

  const dismissInfo = () => {
    setInfoId(null);
    setAnchor(null);
    setPanelRect(null);
  };

  // Explicit close (X / open a friend): also zoom the globe back out to the overview.
  const closeInfo = () => {
    dismissInfo();
    setResetToken((t) => t + 1);
  };

  const clusters = useMemo(() => clusterConnections(friends, CLUSTER_KM), [friends]);

  const globeData: GlobeData = useMemo(() => {
    const points = [
      {
        id: 'home',
        lat: home.lat,
        lng: home.lng,
        label: 'You',
        emoji: currentUser?.avatarEmoji ?? '🧭',
        isHome: true,
      },
      ...clusters.map((cl) => ({
        id: cl.id,
        lat: cl.lat,
        lng: cl.lng,
        label: cl.members.length > 1 ? `${cl.members.length} friends` : cl.members[0].user.displayName,
        emoji: cl.members[0].user.avatarEmoji ?? '📍',
        count: cl.members.length,
        sharingLocation: cl.members.some((m) => m.user.locationSharingEnabled && !!m.user.currentLocation),
      })),
    ];

    const arcs = clusters.map((cl) => ({
      startLat: home.lat,
      startLng: home.lng,
      endLat: cl.lat,
      endLng: cl.lng,
      thickness: Math.max(...cl.members.map((m) => connectionThickness(m.friendship))) * 0.6,
    }));

    // Auto-center on the friend cluster, else home (spec §7.3).
    const focus = friends.length
      ? {
          lat: friends.reduce((s, c) => s + c.friendship.metAt.lat, 0) / friends.length,
          lng: friends.reduce((s, c) => s + c.friendship.metAt.lng, 0) / friends.length,
        }
      : home;

    return { points, arcs, focus };
  }, [clusters, friends, home, currentUser?.avatarEmoji]);

  const infoCluster = useMemo(
    () => clusters.find((cl) => cl.id === infoId) ?? null,
    [clusters, infoId],
  );

  const tickerItems: TickerItem[] = useMemo(
    () =>
      friends.map((c) => ({
        id: c.friendship.id,
        flag: countryCodeToFlag(c.friendship.metCountryCode),
        city: c.friendship.metCity,
        lng: c.friendship.metAt.lng,
      })),
    [friends],
  );

  const firstName = currentUser?.displayName?.split(' ')[0] ?? 'there';
  const greeting = useMemo(() => {
    const h = new Date().getHours();
    return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  }, []);
  const daylightCount = useMemo(
    () => friends.filter((c) => localHour(c.friendship.metAt.lng) >= 6 && localHour(c.friendship.metAt.lng) < 18).length,
    [friends],
  );

  // Endpoint of the connector line: from the panel's bottom edge to the pin.
  const showConnector = infoCluster && panelRect && anchor?.id === infoId;
  const lineStart = panelRect
    ? { x: panelRect.x + panelRect.w / 2, y: panelRect.y + panelRect.h }
    : null;

  const openFriend = (friendshipId: string) => {
    closeInfo();
    router.push(`/friend/${friendshipId}`);
  };

  return (
    <View style={styles.container}>
      <GlobeView
        data={globeData}
        resetToken={resetToken}
        globeStyle={globeStyle}
        onPinLongPress={(id) => {
          setAnchor(null);
          setPanelRect(null);
          setInfoId(id);
        }}
        onPinAnchor={(id, x, y) => setAnchor({ id, x, y })}
        onGlobeInteract={dismissInfo}
      />

      {/* Long-press connector line: panel -> pin (spec-style tether) */}
      {showConnector && lineStart && anchor && (
        <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
          <Line
            x1={lineStart.x}
            y1={lineStart.y}
            x2={anchor.x}
            y2={anchor.y}
            stroke={Atlas.signalBlue}
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
          <Circle cx={anchor.x} cy={anchor.y} r={5} fill={Atlas.signalBlue} opacity={0.9} />
          <Circle cx={anchor.x} cy={anchor.y} r={11} stroke={Atlas.signalBlue} strokeWidth={1} fill="none" opacity={0.5} />
        </Svg>
      )}

      {/* Long-press people list — who you met here; tap a person for more */}
      {infoCluster && (
        <View
          style={[styles.infoPanel, { top: insets.top + 96 }]}
          onLayout={(e: LayoutChangeEvent) => {
            const { x, y, width, height } = e.nativeEvent.layout;
            setPanelRect({ x, y, w: width, h: height });
          }}>
          <View style={styles.infoCard}>
            <View style={styles.infoHeader}>
              <AText variant="caption" numberOfLines={1} style={styles.flex}>
                {countryCodeToFlag(infoCluster.members[0].friendship.metCountryCode)}{' '}
                {infoCluster.members[0].friendship.metCity}
                {infoCluster.members.length > 1 ? ` · ${infoCluster.members.length} friends` : ''}
              </AText>
              <Pressable hitSlop={10} onPress={closeInfo}>
                <Ionicons name="close-circle" size={22} color={Atlas.mistGray} />
              </Pressable>
            </View>

            {infoCluster.members.map((m, i) => (
              <View key={m.friendship.id}>
                {i > 0 && <Divider />}
                <Pressable style={styles.memberRow} onPress={() => openFriend(m.friendship.id)}>
                  <Avatar user={m.user} size={40} />
                  <View style={styles.memberBody}>
                    <AText variant="heading" numberOfLines={1}>
                      {m.user.displayName}
                    </AText>
                    <AText variant="caption" numberOfLines={1}>
                      Met {formatDayMonthYear(m.friendship.metAtTimestamp)} ·{' '}
                      {formatThousands(haversineKm(home, m.friendship.metAt))} km
                    </AText>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={Atlas.mistGray} />
                </Pressable>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Ambient greeting + world clock + globe-style toggle */}
      <View style={[styles.topArea, { top: insets.top + 4 }]} pointerEvents="box-none">
        <View style={styles.greetingRow}>
          <View style={styles.greetingTextWrap}>
            <AText variant="heading" numberOfLines={1} style={styles.greetingText}>
              {greeting}, {firstName}
            </AText>
            {friends.length > 0 && (
              <AText variant="caption" color={Atlas.warmAmber}>
                ☀️ {daylightCount} in daylight
              </AText>
            )}
          </View>
          <Pressable
            style={styles.styleToggle}
            onPress={() => setGlobeStyle((s) => (s === 'earth' ? 'lowpoly' : 'earth'))}>
            <Ionicons
              name={globeStyle === 'earth' ? 'triangle-outline' : 'planet-outline'}
              size={16}
              color={Atlas.arcticWhite}
            />
            <AText variant="caption" color={Atlas.arcticWhite}>
              {globeStyle === 'earth' ? 'Poly' : 'Earth'}
            </AText>
          </Pressable>
        </View>
        <TimeZoneTicker items={tickerItems} />
      </View>

      {/* Empty state — spec §7.2 */}
      {friends.length === 0 && (
        <View pointerEvents="none" style={styles.emptyOverlay}>
          <View style={styles.emptyCard}>
            <AText variant="heading" style={styles.center}>
              Your world starts here
            </AText>
            <AText variant="caption" style={styles.center}>
              Scan someone’s QR code to add your first connection.
            </AText>
          </View>
        </View>
      )}

      {/* Bottom overlay: friend count + quick scan — spec §5.2 */}
      <View style={[styles.bottomBar, { bottom: tabBarHeight + 12 }]} pointerEvents="box-none">
        <View style={styles.countBadge}>
          <Ionicons name="people" size={15} color={Atlas.arcticWhite} />
          <AText variant="caption" color={Atlas.arcticWhite}>
            {friends.length} {friends.length === 1 ? 'friend' : 'friends'}
          </AText>
        </View>
        <Pressable style={styles.scanButton} onPress={() => router.push('/(tabs)/scan')}>
          <Ionicons name="qr-code" size={20} color={Atlas.deepNavy} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Atlas.deepNavy },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  topArea: { position: 'absolute', left: 0, right: 0, gap: 6 },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    gap: 12,
  },
  greetingTextWrap: { flexShrink: 1, gap: 2 },
  greetingText: { flexShrink: 1 },
  styleToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Atlas.cardBorder,
  },
  infoPanel: { position: 'absolute', left: 16, right: 16 },
  infoCard: {
    backgroundColor: 'rgba(30, 41, 59, 0.97)',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: Atlas.signalBlue,
    gap: 4,
  },
  infoHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 2 },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  memberBody: { flex: 1, gap: 2 },
  emptyOverlay: { position: 'absolute', top: 80, left: 0, right: 0, alignItems: 'center' },
  emptyCard: {
    backgroundColor: 'rgba(30, 41, 59, 0.85)',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 22,
    gap: 6,
    maxWidth: 300,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Atlas.cardBorder,
  },
  bottomBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Atlas.cardBorder,
  },
  scanButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Atlas.warmAmber,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
