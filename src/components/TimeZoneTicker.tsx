import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { Atlas } from '@/constants/theme';
import { AText } from './atlas-ui';

export interface TickerItem {
  id: string;
  flag: string;
  city: string;
  lng: number;
}

/**
 * Approximate local time from longitude (offset = round(lng / 15) hours). This is a
 * deliberate prototype shortcut — no IANA timezone data, so it ignores DST and odd
 * offsets, but it's accurate enough to feel alive in the ticker.
 */
function localDate(lng: number): Date {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const offsetHours = Math.round(lng / 15);
  return new Date(utcMs + offsetHours * 3600000);
}

/** Approximate local hour (0–23) at a given longitude. */
export function localHour(lng: number): number {
  return localDate(lng).getHours();
}

function localTime(lng: number): string {
  const d = localDate(lng);
  let h = d.getHours();
  const m = d.getMinutes();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${m < 10 ? '0' + m : m} ${ampm}`;
}

/** A horizontally scrolling "world clock" of the places you have friends. */
export function TimeZoneTicker({ items }: { items: TickerItem[] }) {
  const tx = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);
  const [, setTick] = useState(0);

  // Refresh the displayed times periodically.
  useEffect(() => {
    const i = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(i);
  }, []);

  // Seamless marquee: scroll one full copy's width, then loop.
  useEffect(() => {
    if (width <= 0) return;
    tx.setValue(0);
    const anim = Animated.loop(
      Animated.timing(tx, {
        toValue: -width,
        duration: width * 35,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    anim.start();
    return () => anim.stop();
  }, [width, tx]);

  if (items.length === 0) return null;

  const renderRow = (measure: boolean) => (
    <View
      style={styles.row}
      onLayout={measure ? (e) => setWidth(e.nativeEvent.layout.width) : undefined}>
      {items.map((it) => (
        <View key={`${it.id}${measure ? '-a' : '-b'}`} style={styles.item}>
          <AText variant="caption" color={Atlas.arcticWhite}>
            {it.flag} {it.city}
          </AText>
          <AText variant="caption" color={Atlas.warmAmber}>
            {localTime(it.lng)}
          </AText>
          <View style={styles.dot} />
        </View>
      ))}
    </View>
  );

  return (
    <View style={styles.container} pointerEvents="none">
      <Animated.View style={[styles.track, { transform: [{ translateX: tx }] }]}>
        {renderRow(true)}
        {renderRow(false)}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { height: 28, overflow: 'hidden', justifyContent: 'center' },
  track: { flexDirection: 'row' },
  row: { flexDirection: 'row', alignItems: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: Atlas.mistGray,
    marginHorizontal: 14,
  },
});
