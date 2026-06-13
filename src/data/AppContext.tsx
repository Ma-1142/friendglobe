import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';

import { generateUniqueFriendCode } from '@/utils/friendCode';
import { friendshipId, orderedPair } from '@/utils/location';
import {
  buildSeedFriendships,
  DEFAULT_HOME,
  ME_ID,
  SEED_PENDING_USER,
  SEED_STRANGERS,
  SEED_USERS,
} from './seed';
import type {
  CurrentLocation,
  FriendConnection,
  Friendship,
  SocialLinks,
  User,
} from './types';

/**
 * In a real build this Context would be backed by Firebase (Auth + Firestore).
 * For the prototype everything lives in memory and resets on reload. The action
 * surface below is intentionally the same shape a `DataStore` interface would have,
 * so swapping in Firebase later is a drop-in.
 */

export type AuthState = 'unauthenticated' | 'no-profile' | 'authenticated';

export interface MeetingInput {
  metAt: { lat: number; lng: number };
  metCity: string;
  metCountry: string;
  metCountryCode: string;
  metRegion: string;
}

/** Default meeting location used for friend-code adds until device location is wired. */
const DEFAULT_MEETING: MeetingInput = {
  metAt: DEFAULT_HOME,
  metCity: 'San Francisco',
  metCountry: 'United States',
  metCountryCode: 'US',
  metRegion: 'California',
};

export type AddFriendResult =
  | { ok: true; connection: FriendConnection; alreadyExisted: boolean }
  | { ok: false; reason: 'not_found' | 'self' | 'already_friends' };

export interface ProfileSetupInput {
  displayName: string;
  bio?: string;
  avatarEmoji?: string;
}

interface AppContextValue {
  authState: AuthState;
  currentUser: User | null;
  friends: FriendConnection[];
  incomingRequests: FriendConnection[];
  outgoingRequests: FriendConnection[];
  stats: { totalFriends: number; countries: number; firstFriendDate?: number };
  // actions
  signIn: () => void;
  completeProfileSetup: (input: ProfileSetupInput) => void;
  signOut: () => void;
  addFriendByCode: (code: string, meeting?: MeetingInput) => AddFriendResult;
  acceptRequest: (id: string) => void;
  declineRequest: (id: string) => void;
  setLocationSharing: (enabled: boolean) => void;
  updateCurrentLocation: (loc: CurrentLocation) => void;
  clearCurrentLocation: () => void;
  updateProfile: (patch: Partial<Pick<User, 'displayName' | 'bio' | 'avatarEmoji'>>) => void;
  setSocialLinks: (links: SocialLinks) => void;
  getConnectionById: (id: string) => FriendConnection | undefined;
  getUser: (userId: string) => User | undefined;
}

const AppContext = createContext<AppContextValue | null>(null);

function seedUsers(): Record<string, User> {
  const map: Record<string, User> = {};
  for (const u of [...SEED_USERS, ...SEED_STRANGERS, SEED_PENDING_USER]) {
    map[u.id] = u;
  }
  return map;
}

export function AppProvider({ children }: PropsWithChildren) {
  const [usersById, setUsersById] = useState<Record<string, User>>(seedUsers);
  const [friendships, setFriendships] = useState<Friendship[]>(buildSeedFriendships);
  const [authState, setAuthState] = useState<AuthState>('unauthenticated');

  const currentUser = usersById[ME_ID] ?? null;

  const allCodes = useMemo(
    () => new Set(Object.values(usersById).map((u) => u.friendCode)),
    [usersById],
  );

  /** Join a friendship with the *other* participant's profile. */
  const toConnection = useCallback(
    (f: Friendship): FriendConnection | null => {
      const otherId = f.userA === ME_ID ? f.userB : f.userA;
      const user = usersById[otherId];
      if (!user) return null;
      return { friendship: f, user };
    },
    [usersById],
  );

  const myFriendships = useMemo(
    () => friendships.filter((f) => f.userA === ME_ID || f.userB === ME_ID),
    [friendships],
  );

  const friends = useMemo(
    () =>
      myFriendships
        .filter((f) => f.status === 'accepted')
        .map(toConnection)
        .filter((c): c is FriendConnection => c !== null)
        .sort((a, b) => b.friendship.metAtTimestamp - a.friendship.metAtTimestamp),
    [myFriendships, toConnection],
  );

  const incomingRequests = useMemo(
    () =>
      myFriendships
        .filter((f) => f.status === 'pending' && f.requestedBy !== ME_ID)
        .map(toConnection)
        .filter((c): c is FriendConnection => c !== null),
    [myFriendships, toConnection],
  );

  const outgoingRequests = useMemo(
    () =>
      myFriendships
        .filter((f) => f.status === 'pending' && f.requestedBy === ME_ID)
        .map(toConnection)
        .filter((c): c is FriendConnection => c !== null),
    [myFriendships, toConnection],
  );

  const stats = useMemo(() => {
    const countries = new Set(friends.map((c) => c.friendship.metCountryCode));
    const firstFriendDate = friends.length
      ? Math.min(...friends.map((c) => c.friendship.metAtTimestamp))
      : undefined;
    return { totalFriends: friends.length, countries: countries.size, firstFriendDate };
  }, [friends]);

  // --- actions -------------------------------------------------------------

  const signIn = useCallback(() => {
    // Mock "Sign in with Apple": if a profile already exists go straight in.
    setAuthState(usersById[ME_ID] ? 'authenticated' : 'no-profile');
  }, [usersById]);

  const completeProfileSetup = useCallback(
    (input: ProfileSetupInput) => {
      const friendCode = generateUniqueFriendCode(allCodes);
      const me: User = {
        id: ME_ID,
        displayName: input.displayName.trim(),
        bio: input.bio?.trim() || undefined,
        avatarEmoji: input.avatarEmoji || '🧭',
        locationSharingEnabled: false,
        friendCode,
        homeCoordinate: DEFAULT_HOME,
        createdAt: Date.now(),
        socialLinks: {},
      };
      setUsersById((prev) => ({ ...prev, [ME_ID]: me }));
      setAuthState('authenticated');
    },
    [allCodes],
  );

  const signOut = useCallback(() => {
    setAuthState('unauthenticated');
  }, []);

  const patchMe = useCallback((patch: Partial<User>) => {
    setUsersById((prev) => {
      const me = prev[ME_ID];
      if (!me) return prev;
      return { ...prev, [ME_ID]: { ...me, ...patch } };
    });
  }, []);

  const addFriendByCode = useCallback(
    (code: string, meeting: MeetingInput = DEFAULT_MEETING): AddFriendResult => {
      const match = Object.values(usersById).find((u) => u.friendCode === code);
      if (!match) return { ok: false, reason: 'not_found' };
      if (match.id === ME_ID) return { ok: false, reason: 'self' };

      const id = friendshipId(ME_ID, match.id);
      const existing = friendships.find((f) => f.id === id);
      if (existing) {
        if (existing.status === 'accepted') return { ok: false, reason: 'already_friends' };
        const conn = toConnection(existing);
        if (conn) return { ok: true, connection: conn, alreadyExisted: true };
      }

      const [userA, userB] = orderedPair(ME_ID, match.id);
      const now = Date.now();
      const friendship: Friendship = {
        id,
        userA,
        userB,
        status: 'pending',
        requestedBy: ME_ID,
        metAt: meeting.metAt,
        metCity: meeting.metCity,
        metCountry: meeting.metCountry,
        metCountryCode: meeting.metCountryCode,
        metRegion: meeting.metRegion,
        metAtTimestamp: now,
        meetingCount: 1,
        addedVia: 'friend_code',
        createdAt: now,
      };
      setFriendships((prev) => [...prev.filter((f) => f.id !== id), friendship]);
      return { ok: true, connection: { friendship, user: match }, alreadyExisted: false };
    },
    [usersById, friendships, toConnection],
  );

  const acceptRequest = useCallback((id: string) => {
    setFriendships((prev) =>
      prev.map((f) =>
        f.id === id ? { ...f, status: 'accepted', acceptedAt: Date.now() } : f,
      ),
    );
  }, []);

  const declineRequest = useCallback((id: string) => {
    setFriendships((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const setLocationSharing = useCallback(
    (enabled: boolean) => {
      patchMe(enabled ? { locationSharingEnabled: true } : { locationSharingEnabled: false, currentLocation: undefined });
    },
    [patchMe],
  );

  const updateCurrentLocation = useCallback(
    (loc: CurrentLocation) => patchMe({ currentLocation: loc, locationSharingEnabled: true }),
    [patchMe],
  );

  const clearCurrentLocation = useCallback(
    () => patchMe({ currentLocation: undefined }),
    [patchMe],
  );

  const updateProfile = useCallback(
    (patch: Partial<Pick<User, 'displayName' | 'bio' | 'avatarEmoji'>>) => patchMe(patch),
    [patchMe],
  );

  const setSocialLinks = useCallback(
    (links: SocialLinks) => patchMe({ socialLinks: links }),
    [patchMe],
  );

  const getConnectionById = useCallback(
    (id: string) => {
      const f = friendships.find((x) => x.id === id);
      return f ? toConnection(f) ?? undefined : undefined;
    },
    [friendships, toConnection],
  );

  const getUser = useCallback((userId: string) => usersById[userId], [usersById]);

  const value: AppContextValue = {
    authState,
    currentUser,
    friends,
    incomingRequests,
    outgoingRequests,
    stats,
    signIn,
    completeProfileSetup,
    signOut,
    addFriendByCode,
    acceptRequest,
    declineRequest,
    setLocationSharing,
    updateCurrentLocation,
    clearCurrentLocation,
    updateProfile,
    setSocialLinks,
    getConnectionById,
    getUser,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within an AppProvider');
  return ctx;
}
