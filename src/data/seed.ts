import type { Friendship, User } from '@/data/types';
import { friendshipId } from '@/utils/location';

/** The fixed id used for the local "you" user across the prototype. */
export const ME_ID = 'me';

/** Where "you" sit on the globe — origin of every network arc. (San Francisco.) */
export const DEFAULT_HOME = { lat: 37.7749, lng: -122.4194 };

const day = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d);

/**
 * Seeded people you've "met". These exist so the globe has pins on first run.
 * In a real build these would come from Firestore.
 */
export const SEED_USERS: User[] = [
  {
    id: 'u_yuki',
    displayName: 'Yuki Tanaka',
    avatarEmoji: '🌸',
    bio: 'Coffee, film photography, and very long walks.',
    socialLinks: { instagram: 'yuki.frames', website: 'https://yuki.example' },
    locationSharingEnabled: true,
    currentLocation: { country: 'Japan', region: 'Osaka', updatedAt: day(2026, 5, 30) },
    friendCode: 'YK3BN9RT',
    createdAt: day(2026, 2, 1),
  },
  {
    id: 'u_liam',
    displayName: 'Liam Walsh',
    avatarEmoji: '🎸',
    bio: 'Plays in a band you haven’t heard of (yet).',
    socialLinks: { instagram: 'liam.walsh', x: 'liamw' },
    locationSharingEnabled: false,
    friendCode: 'LM7QP2XK',
    createdAt: day(2026, 1, 12),
  },
  {
    id: 'u_sofia',
    displayName: 'Sofia Reyes',
    avatarEmoji: '🎨',
    bio: 'Muralist. Will paint your wall if you feed me.',
    socialLinks: { instagram: 'sofia.paints', tiktok: 'sofiapaints' },
    locationSharingEnabled: true,
    currentLocation: { country: 'Spain', region: 'Catalonia', updatedAt: day(2026, 6, 5) },
    friendCode: 'SF9KMR4P',
    createdAt: day(2025, 11, 3),
  },
  {
    id: 'u_mateo',
    displayName: 'Mateo Cruz',
    avatarEmoji: '⚽️',
    bio: 'Street food connoisseur and amateur cartographer.',
    socialLinks: { instagram: 'mateo.eats' },
    locationSharingEnabled: false,
    friendCode: 'MT2HX8QN',
    createdAt: day(2026, 3, 18),
  },
  {
    id: 'u_aisha',
    displayName: 'Aisha Mwangi',
    avatarEmoji: '📚',
    bio: 'Writer. Currently working on a novel about the sea.',
    socialLinks: { x: 'aisha_writes', website: 'https://aisha.example' },
    locationSharingEnabled: true,
    currentLocation: { country: 'Kenya', region: 'Nairobi County', updatedAt: day(2026, 6, 1) },
    friendCode: 'AI4PQN7K',
    createdAt: day(2026, 4, 2),
  },
  {
    id: 'u_chloe',
    displayName: 'Chloe Bennett',
    avatarEmoji: '🏄‍♀️',
    bio: 'Surf, code, repeat.',
    socialLinks: { instagram: 'chloe.surfs', tiktok: 'chloecodes' },
    locationSharingEnabled: false,
    friendCode: 'CH8RK3MP',
    createdAt: day(2025, 12, 20),
  },
  // Two friends met in the same place (Tokyo) — pins land almost on top of
  // each other, to test overlapping tap cards / long-press panels.
  {
    id: 'u_kenji',
    displayName: 'Kenji Sato',
    avatarEmoji: '🍜',
    bio: 'Ramen cartographer. Knows every counter in the city.',
    socialLinks: { instagram: 'kenji.eats' },
    locationSharingEnabled: false,
    friendCode: 'KN6JT4MP',
    createdAt: day(2026, 5, 2),
  },
  {
    id: 'u_hana',
    displayName: 'Hana Mori',
    avatarEmoji: '🎐',
    bio: 'Ceramicist. We met at the same izakaya, same night.',
    socialLinks: { instagram: 'hana.clay', website: 'https://hana.example' },
    locationSharingEnabled: true,
    currentLocation: { country: 'Japan', region: 'Tokyo', updatedAt: day(2026, 6, 6) },
    friendCode: 'HN8MK3QT',
    createdAt: day(2026, 5, 2),
  },
];

/**
 * People you have NOT added yet. Enter their friendCode on the Scan tab to send a
 * request (demonstrates the friend-code flow). Not shown on the globe.
 */
export const SEED_STRANGERS: User[] = [
  {
    id: 'u_noah',
    displayName: 'Noah Kim',
    avatarEmoji: '🎧',
    bio: 'Makes lo-fi beats. Met you at that rooftop thing.',
    socialLinks: { instagram: 'noah.beats' },
    locationSharingEnabled: false,
    friendCode: 'NOAH4K2P',
    createdAt: day(2026, 6, 8),
  },
];

/** Someone who already sent YOU a request — appears in the pending section. */
export const SEED_PENDING_USER: User = {
  id: 'u_priya',
  displayName: 'Priya Nair',
  avatarEmoji: '🪁',
  bio: 'Kite-maker and tea evangelist.',
  socialLinks: { instagram: 'priya.kites' },
  locationSharingEnabled: false,
  friendCode: 'PR5MK8QT',
  createdAt: day(2026, 6, 9),
};

interface SeedMeeting {
  friendId: string;
  metAt: { lat: number; lng: number };
  metCity: string;
  metCountry: string;
  metCountryCode: string;
  metRegion: string;
  metAtTimestamp: number;
  meetingCount: number;
}

const SEED_MEETINGS: SeedMeeting[] = [
  {
    friendId: 'u_yuki',
    metAt: { lat: 34.6937, lng: 135.5023 },
    metCity: 'Osaka',
    metCountry: 'Japan',
    metCountryCode: 'JP',
    metRegion: 'Osaka',
    metAtTimestamp: day(2026, 3, 14),
    meetingCount: 2,
  },
  {
    friendId: 'u_liam',
    metAt: { lat: 51.5074, lng: -0.1278 },
    metCity: 'London',
    metCountry: 'United Kingdom',
    metCountryCode: 'GB',
    metRegion: 'England',
    metAtTimestamp: day(2025, 9, 2),
    meetingCount: 1,
  },
  {
    friendId: 'u_sofia',
    metAt: { lat: 41.3874, lng: 2.1686 },
    metCity: 'Barcelona',
    metCountry: 'Spain',
    metCountryCode: 'ES',
    metRegion: 'Catalonia',
    metAtTimestamp: day(2025, 11, 21),
    meetingCount: 3,
  },
  {
    friendId: 'u_mateo',
    metAt: { lat: 19.4326, lng: -99.1332 },
    metCity: 'Mexico City',
    metCountry: 'Mexico',
    metCountryCode: 'MX',
    metRegion: 'CDMX',
    metAtTimestamp: day(2026, 4, 6),
    meetingCount: 1,
  },
  {
    friendId: 'u_aisha',
    metAt: { lat: -1.2921, lng: 36.8219 },
    metCity: 'Nairobi',
    metCountry: 'Kenya',
    metCountryCode: 'KE',
    metRegion: 'Nairobi County',
    metAtTimestamp: day(2026, 4, 19),
    meetingCount: 1,
  },
  {
    friendId: 'u_chloe',
    metAt: { lat: -33.8688, lng: 151.2093 },
    metCity: 'Sydney',
    metCountry: 'Australia',
    metCountryCode: 'AU',
    metRegion: 'New South Wales',
    metAtTimestamp: day(2026, 1, 8),
    meetingCount: 4,
  },
  // Kenji & Hana — met the same night in Tokyo, ~1 km apart (pins nearly overlap).
  {
    friendId: 'u_kenji',
    metAt: { lat: 35.6762, lng: 139.6503 },
    metCity: 'Tokyo',
    metCountry: 'Japan',
    metCountryCode: 'JP',
    metRegion: 'Tokyo',
    metAtTimestamp: day(2026, 5, 2),
    meetingCount: 1,
  },
  {
    friendId: 'u_hana',
    metAt: { lat: 35.6850, lng: 139.6555 },
    metCity: 'Tokyo',
    metCountry: 'Japan',
    metCountryCode: 'JP',
    metRegion: 'Tokyo',
    metAtTimestamp: day(2026, 5, 2),
    meetingCount: 1,
  },
];

/** Build the seeded accepted friendships between ME_ID and each met friend. */
export function buildSeedFriendships(): Friendship[] {
  const accepted: Friendship[] = SEED_MEETINGS.map((m) => {
    const [userA, userB] = ME_ID < m.friendId ? [ME_ID, m.friendId] : [m.friendId, ME_ID];
    return {
      id: friendshipId(ME_ID, m.friendId),
      userA,
      userB,
      status: 'accepted',
      requestedBy: ME_ID,
      metAt: m.metAt,
      metCity: m.metCity,
      metCountry: m.metCountry,
      metCountryCode: m.metCountryCode,
      metRegion: m.metRegion,
      metAtTimestamp: m.metAtTimestamp,
      meetingCount: m.meetingCount,
      addedVia: 'qr_scan',
      createdAt: m.metAtTimestamp,
      acceptedAt: m.metAtTimestamp,
    };
  });

  // An incoming pending request from Priya (she scanned you in Mumbai).
  const priyaId = SEED_PENDING_USER.id;
  const [pa, pb] = ME_ID < priyaId ? [ME_ID, priyaId] : [priyaId, ME_ID];
  const pending: Friendship = {
    id: friendshipId(ME_ID, priyaId),
    userA: pa,
    userB: pb,
    status: 'pending',
    requestedBy: priyaId, // she initiated -> shows as incoming for you
    metAt: { lat: 19.076, lng: 72.8777 },
    metCity: 'Mumbai',
    metCountry: 'India',
    metCountryCode: 'IN',
    metRegion: 'Maharashtra',
    metAtTimestamp: day(2026, 6, 10),
    meetingCount: 1,
    addedVia: 'qr_scan',
    createdAt: day(2026, 6, 10),
  };

  return [...accepted, pending];
}
