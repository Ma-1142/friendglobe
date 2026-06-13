/**
 * Atlas data model. Mirrors the Firestore schema in spec §4 closely enough that a
 * Firebase-backed DataStore can later replace the in-memory one with no UI changes.
 */

export interface Coordinate {
  lat: number;
  lng: number;
}

export interface SocialLinks {
  instagram?: string;
  x?: string;
  tiktok?: string;
  website?: string;
  other?: string;
}

export interface CurrentLocation {
  country: string;
  region: string; // state / prefecture level — never city or coordinates
  updatedAt: number; // epoch ms
}

export interface User {
  id: string;
  displayName: string;
  bio?: string;
  /** Remote URL or local require()'d image is resolved in the UI; here it's an optional URL. */
  profilePhotoURL?: string;
  /** Single emoji used as an avatar fallback in the prototype (stands in for a photo). */
  avatarEmoji?: string;
  socialLinks?: SocialLinks;
  currentLocation?: CurrentLocation;
  locationSharingEnabled: boolean;
  friendCode: string; // unique 8-char code, spec §6.2
  /** Where "you" sit on the globe — origin of every network arc (spec open question §14.3). */
  homeCoordinate?: Coordinate;
  createdAt: number;
}

export type FriendshipStatus = 'pending' | 'accepted' | 'declined';
export type AddedVia = 'qr_scan' | 'friend_code';

export interface Friendship {
  id: string; // deterministic `${smallerId}_${largerId}` — spec §4.4
  userA: string; // lexicographically smaller userId
  userB: string; // lexicographically larger userId
  status: FriendshipStatus;
  requestedBy: string;
  metAt: Coordinate; // precise meeting coords — rendering data only, never shown
  metCity: string;
  metCountry: string;
  metCountryCode: string; // ISO 3166-1 alpha-2 (drives the flag emoji)
  metRegion: string;
  metAtTimestamp: number;
  meetingCount: number;
  addedVia: AddedVia;
  createdAt: number;
  acceptedAt?: number;
}

/** A friendship joined with the *other* person's profile — the shape screens consume. */
export interface FriendConnection {
  friendship: Friendship;
  user: User; // the friend (not the current user)
}
