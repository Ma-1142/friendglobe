import type { Coordinate, FriendConnection, Friendship } from '@/data/types';

/** ISO 3166-1 alpha-2 country code -> flag emoji (regional indicator pair). */
export function countryCodeToFlag(code?: string): string {
  if (!code || code.length !== 2) return '🏳️';
  const upper = code.toUpperCase();
  const A = 0x1f1e6; // regional indicator 'A'
  const first = A + (upper.charCodeAt(0) - 65);
  const second = A + (upper.charCodeAt(1) - 65);
  return String.fromCodePoint(first, second);
}

/** Deterministic friendship document id — spec §4.4. */
export function friendshipId(idA: string, idB: string): string {
  return idA < idB ? `${idA}_${idB}` : `${idB}_${idA}`;
}

/** Lexicographically order two user ids into the (userA, userB) pair. */
export function orderedPair(idA: string, idB: string): [string, string] {
  return idA < idB ? [idA, idB] : [idB, idA];
}

/** Great-circle (haversine) distance in km — accurate at global scale. */
export function haversineKm(a: Coordinate, b: Coordinate): number {
  const R = 6371; // earth radius, km
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

export interface FriendCluster {
  id: string; // stable: sorted member friendship ids joined
  lat: number; // centroid
  lng: number;
  members: FriendConnection[];
}

/**
 * Greedily group friends whose meeting locations are within `thresholdKm` of an
 * existing cluster's centroid — so near-overlapping pins collapse into one
 * stacked marker (spec §7.2).
 */
export function clusterConnections(
  items: FriendConnection[],
  thresholdKm: number,
): FriendCluster[] {
  const clusters: { lat: number; lng: number; members: FriendConnection[] }[] = [];
  for (const c of items) {
    const p = c.friendship.metAt;
    const hit = clusters.find((cl) => haversineKm({ lat: cl.lat, lng: cl.lng }, p) <= thresholdKm);
    if (hit) {
      hit.members.push(c);
      hit.lat = hit.members.reduce((s, m) => s + m.friendship.metAt.lat, 0) / hit.members.length;
      hit.lng = hit.members.reduce((s, m) => s + m.friendship.metAt.lng, 0) / hit.members.length;
    } else {
      clusters.push({ lat: p.lat, lng: p.lng, members: [c] });
    }
  }
  return clusters.map((cl) => ({
    id: cl.members.map((m) => m.friendship.id).sort().join('+'),
    lat: cl.lat,
    lng: cl.lng,
    members: cl.members,
  }));
}

/**
 * Network-line thickness from meeting count — spec §7.2.
 * 1 meeting -> 1, 2-3 -> 1.5, 4+ -> 2 (the globe scales these up for visibility).
 */
export function connectionThickness(friendship: Friendship): number {
  const c = friendship.meetingCount;
  if (c >= 4) return 2;
  if (c >= 2) return 1.5;
  return 1;
}
