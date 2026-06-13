# Globe Social App — MVP Specification

> **Working title:** Atlas (placeholder — rename anytime)
> **Type:** Personal project
> **Platform:** iOS (Swift/SwiftUI, Xcode, tested on physical iPhone)
> **Version:** MVP v0.2
> **Date:** June 11, 2026

---

## 1. What This App Is

A social app where the only way to add a friend is to meet them in person. No search, no suggestions, no "people you may know." You scan their QR code face-to-face, and the app records where that meeting happened.

The primary interface is a 3D globe. Every friend you've added appears as a pin at the location where you met them. Lines connect you to each friend, forming a personal network that grows as you travel and meet people. The thicker the line, the stronger the connection (more meetings, or more friends in that area).

The globe is a visual autobiography of your social life across the world.

### 1.1 Core Thesis

Existing social apps track who you know. This app tracks *how your world expanded* — every pin is a story, every line is a relationship that started with a real interaction.

### 1.2 What Makes It Different

- **No search.** You cannot find people. You can only add them by scanning their QR code in person.
- **The globe is the home screen.** Not a feed, not a list. A 3D globe with your network on it.
- **"Where you met" is the core data point.** Not where they are now. The meeting location is permanent — it's a shared memory, not surveillance.
- **Optional current location sharing.** Friends can choose to share what country/region they're in. This is a gift, not a default.
- **Network visualization.** Lines between you and your friends. Line thickness encodes connection strength.

---

## 2. Platform & Tech Stack

### 2.1 Why iOS-Only for MVP

The globe interaction (3D rotation, pinch-to-zoom, tapping pins, animated network lines) is the entire product. It must feel native and performant. iOS-first with Swift/SwiftUI gives the best path to a polished 3D experience. Cross-platform (React Native) is a future consideration after concept validation.

### 2.2 Stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| UI framework | SwiftUI | Primary UI layer |
| 3D Globe | MapKit (globe projection) + SceneKit overlay | MapKit's `.globe` map style (iOS 17+) provides the base globe. SceneKit or custom Metal shaders handle the network lines. Evaluate during implementation — see §7 for alternatives. |
| Local storage | SwiftData (or Core Data) | User profile, friend list, meeting records cached locally |
| Backend | Firebase (Auth + Firestore + Storage) | Fastest path to a working backend for a personal project. Auth handles Apple Sign In. Firestore stores user profiles and friend connections. Storage handles profile photos. |
| QR Code | CoreImage (generation) + AVFoundation (scanning) | Native iOS frameworks, no dependencies needed |
| Location | CoreLocation | Capture city/country at time of friend addition |
| Web landing page | Firebase Hosting | Single static page served at the universal link domain. Handles non-app QR scans. |
| Push notifications | Firebase Cloud Messaging (FCM) | Friend request notifications. Not needed for MVP v0.1 — can add later. |

### 2.3 Minimum iOS Version

**iOS 17.0** — Required for MapKit's globe map style (`.mapStyle(.standard(elevation: .realistic))` with globe camera distance).

### 2.4 Dependencies (Keep Minimal)

- `FirebaseAuth`, `FirebaseFirestore`, `FirebaseStorage` (via SPM)
- No other third-party dependencies for MVP. Avoid bloat.

---

## 3. MVP Feature Scope

### 3.1 In Scope (Build This)

1. **Apple Sign In** — Single-tap authentication
2. **User profile** — Name, optional bio, optional links to other social accounts (Instagram, X, etc.)
3. **QR code generation** — Each user gets a unique QR code encoding a universal link
4. **QR code scanning** — Scan another user's QR code to send a friend request
5. **Meeting location capture** — When scanning a QR code, automatically capture the current city/country via CoreLocation + reverse geocoding
6. **Friend request flow** — Scan → request sent → other person accepts/declines
7. **Friend code system** — Short alphanumeric code per user, enterable manually in-app (for when the other person doesn't have the app yet and downloads it later)
8. **Web landing page** — When a non-user scans the QR code with their phone camera, they see a lightweight web page with the user's name, a friend code, and an App Store download link
9. **3D globe** — Home screen showing pins where you met friends, with network lines connecting you to them
10. **Friend list** — Scrollable list view as an alternative to the globe (for quick access)
11. **Friend profile view** — See when/where you met, their bio, their social links
12. **Optional current location sharing** — A toggle in settings; if on, friends can see your current country/region (coarse, not precise)

### 3.2 Out of Scope (Post-MVP)

- Android version
- Chat/messaging (use their linked social accounts to communicate)
- Stories / photo posts (other apps do this better — the app is about the globe, not content)
- Friend-of-friend discovery or suggestions
- Notifications when a friend is nearby (proximity alerts)
- Multiple meeting records per friend (MVP tracks the first meeting only; future versions could track re-meetings)
- Dark mode fine-tuning (SwiftUI provides basic dark mode; custom polish is future)
- Onboarding tutorial / walkthrough
- App Store deployment / review (build and test on device via Xcode first)
- Analytics / telemetry
- Account deletion flow (required before App Store submission, not needed for personal testing)
- Localization (English only for MVP)
- App Clips (lightweight instant-app experience for non-users scanning QR — powerful but adds significant scope)

---

## 4. Data Model

### 4.1 Firestore Collections

```
users/
  {userId}/
    displayName: String
    bio: String (optional)
    profilePhotoURL: String (optional)
    socialLinks: Map (optional)
      instagram: String
      x: String
      tiktok: String
      website: String
      other: String
    currentLocation: Map (optional, only if sharing enabled)
      country: String
      region: String (state/prefecture level)
      updatedAt: Timestamp
    locationSharingEnabled: Bool (default: false)
    friendCode: String (unique, 8 chars, e.g., "MASA7X2K" — generated on profile creation)
    createdAt: Timestamp

friendships/
  {friendshipId}/
    userA: String (userId, lexicographically smaller)
    userB: String (userId, lexicographically larger)
    status: String ("pending" | "accepted" | "declined")
    requestedBy: String (userId of who initiated — scanner or code enterer)
    metAt: GeoPoint (lat/lng of meeting)
    metCity: String
    metCountry: String
    metCountryCode: String (ISO 3166-1 alpha-2)
    metRegion: String (state/prefecture)
    metAt_timestamp: Timestamp
    meetingCount: Int (default: 1, future: increment on re-meetings)
    addedVia: String ("qr_scan" | "friend_code")
    createdAt: Timestamp
    acceptedAt: Timestamp (optional)
```

### 4.2 Firestore Indexes

- `friendships` composite index: `userA` + `status` (for querying accepted friends)
- `friendships` composite index: `userB` + `status` (same, other direction)
- `users` index on `friendCode` (for friend code lookups — must be unique)

### 4.3 Storage Structure

```
profile-photos/{userId}/photo.jpg
```

### 4.4 Key Design Decisions

**Friendship document ID:** Use a deterministic ID combining both user IDs (e.g., `{smallerUserId}_{largerUserId}`) so lookups and duplicate prevention are trivial. Always store the lexicographically smaller userId in `userA`.

**Meeting location precision:** Store full lat/lng in `metAt` GeoPoint for accurate globe pin placement, but display only city/country to the user. The precise coordinates are never exposed in the UI — they're rendering data only.

**Current location precision:** Country + region only. Never store or share city-level or coordinate-level current location. This is a deliberate privacy constraint, not a technical limitation.

**Friend code format:** 8 uppercase alphanumeric characters (no ambiguous chars: no 0/O, no 1/I/L). Generated server-side on profile creation. Checked for uniqueness before writing. Example: `MASA7X2K`, `TYK3BN9R`. Short enough to remember or screenshot, long enough to avoid collisions.

**`addedVia` field:** Tracks whether the friendship was initiated by QR scan (both had the app, in person) or friend code (one person downloaded later). Useful for future analytics and for determining meeting location accuracy — QR scans have GPS-verified locations, friend codes may use the code-enterer's location as an approximation.

---

## 5. Screen Flow & Navigation

### 5.1 Navigation Structure

```
App Launch
├── [Not authenticated] → AuthScreen (Apple Sign In)
├── [Authenticated, no profile] → ProfileSetupScreen
└── [Authenticated, has profile] → MainTabView
    ├── Tab 1: GlobeScreen (home — the 3D globe)
    ├── Tab 2: FriendsListScreen (list view of all friends)
    ├── Tab 3: ScanScreen (QR scanner + your QR code + friend code entry)
    └── Tab 4: ProfileScreen (your profile + settings)
```

### 5.2 Screen Descriptions

#### AuthScreen
- Apple Sign In button (centered, clean, minimal)
- App logo and one-line tagline above the button
- No other auth methods for MVP

#### ProfileSetupScreen
- Shown once after first sign-in
- Fields: display name (required), bio (optional), profile photo (optional)
- Friend code auto-generated and displayed (not editable): "Your friend code: MASA7X2K"
- "Continue" button → navigates to MainTabView
- Social links can be added later from ProfileScreen

#### GlobeScreen (Home)
- Full-screen 3D globe. No header bar — the globe IS the screen.
- The globe shows:
  - Pins at locations where the user met friends
  - Lines connecting the user's current location (or home base) to each friend pin
  - Line thickness varies based on `meetingCount` (and in the future, number of friends in that area)
- Interaction:
  - Rotate globe by dragging
  - Pinch to zoom
  - Tap a pin → shows a small card with friend name, photo, city/country, and "met on [date]"
  - Tap the card → navigates to FriendDetailScreen
- Bottom overlay: small floating button row
  - Current friend count badge
  - Quick-scan button (shortcut to ScanScreen)
- If the user has zero friends: show the globe with a gentle prompt — "Scan your first friend's QR code to start building your world"

#### FriendsListScreen
- Scrollable list of all accepted friends
- Each row: profile photo (or initial), name, where you met (city, country), flag emoji
- Sort options: by date met (newest first), by location (grouped by country)
- Tap a friend → FriendDetailScreen
- Search bar at top (searches your existing friend list only — NOT a user search)
- Pending friend requests shown at the top as a collapsible section

#### ScanScreen
- Three-part screen:
  - **Top section:** Camera viewfinder for QR scanning (AVFoundation)
  - **Middle section:** Your own QR code (rendered from your universal link via CoreImage) + your friend code displayed prominently below it
  - **Bottom section:** "Have a friend code?" — text input field + "Add" button for entering someone else's friend code manually
- When a QR is scanned (in-app):
  1. Validate it's a valid app QR code (parse the universal link)
  2. Extract userId from the URL
  3. Look up the user in Firestore
  4. Capture current location via CoreLocation (request permission if needed)
  5. Reverse geocode to get city/country
  6. Show confirmation: "[Name]'s profile photo and name. Met in [City, Country]. Send friend request?"
  7. On confirm → create friendship document with status "pending", addedVia: "qr_scan"
- When a friend code is entered:
  1. Query Firestore `users` where `friendCode == entered_code`
  2. If found → show the user's profile preview + current location for meeting location
  3. Confirmation: "Add [Name]? Met in [Your current city, Country]"
  4. On confirm → create friendship document with status "pending", addedVia: "friend_code"
  5. If not found → "No user found with that code. Check the code and try again."
- Your QR code section:
  - Large, clear QR code
  - Friend code displayed below: "Or share your code: MASA7X2K"
  - "Share" button that exports both the QR image and friend code as a shareable image/text

#### FriendDetailScreen
- Friend's profile photo, name, bio
- "Met in [City, Country] on [Date]" — prominent, this is the core data
- Map snippet showing the meeting location (small embedded MapKit view, not the full globe)
- Social links (Instagram, X, etc.) — tappable, opens in browser/app
- If they share their current location: "Currently in [Country, Region]"
- Future: "Times met: X" (for re-meeting tracking)

#### ProfileScreen
- Your profile photo, name, bio (editable)
- Your friend code (displayed, copyable, not editable)
- Social links section (add/edit links to Instagram, X, TikTok, website, other)
- Settings section:
  - **Share my current location** — toggle (off by default). Explanatory text: "When on, friends can see which country and region you're in."
  - **Update current location** — button (manual trigger, not automatic GPS tracking). Tapping this uses CoreLocation to get current country/region and writes to Firestore.
  - Sign out
- Stats: total friends, countries where you've met people, first friend added date

---

## 6. Core Feature Details

### 6.1 QR Code System

**Generation:**
- Each user's QR code encodes a universal link: `https://{your-domain}/add/{userId}`
- When scanned by the in-app camera → the app intercepts the universal link and handles the friend request flow directly
- When scanned by a phone camera (user doesn't have the app) → opens the web landing page (see §6.6)
- QR generated via `CoreImage.CIFilter.qrCodeGenerator()`
- Style the QR with the app's brand color (overlay a small app icon in the center if readable)

**Universal link setup:**
- Requires a domain (e.g., `atlas-app.web.app` via Firebase Hosting, or a custom domain)
- Apple App Site Association (AASA) file hosted at `https://{domain}/.well-known/apple-app-site-association`
- The AASA file tells iOS to open the app for `/add/*` paths
- If the app isn't installed, the URL falls through to the web page

**Scanning (in-app):**
- `AVCaptureSession` with `AVCaptureMetadataOutput` for `.qr` type
- Parse the scanned URL → extract userId from the path
- Validate: does this user exist in Firestore? Is it yourself? Are you already friends?
- Edge cases:
  - Scanning yourself → show a friendly message, don't create a request
  - Already friends → show "You're already friends with [Name]! You met in [City]."
  - Pending request exists → show "Friend request already sent" or let them accept if they're the recipient
  - Non-app QR code → ignore or show "This isn't an Atlas QR code"

### 6.2 Friend Code System

The friend code solves the biggest friction point: **the other person doesn't have the app yet.**

**The scenario:**
1. You meet someone. You show them your QR code.
2. They scan it with their phone camera (not the app — they don't have it).
3. A web page opens showing your name and friend code.
4. They download the app, sign up, and enter your friend code.
5. The friendship is created.

**Code format:**
- 8 uppercase alphanumeric characters
- Excluded characters: `0` (zero), `O`, `1`, `I`, `L` — to avoid visual ambiguity
- Character set: `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (30 chars, 30^8 ≈ 656 billion combinations)
- Generated on profile creation, stored in `users/{userId}.friendCode`
- Must be unique — check Firestore before writing, regenerate on collision

**Code entry flow (in-app):**
1. User opens ScanScreen → scrolls to "Have a friend code?" section
2. Types in the 8-character code (auto-uppercased, auto-formatted)
3. App queries Firestore for matching `friendCode`
4. If found → shows the other user's profile (name, photo)
5. Meeting location captured from the code-enterer's current location
6. Confirmation → friendship created with `addedVia: "friend_code"`

**Location accuracy for friend-code connections:**
- When both users scan QR codes in person, the GPS location is accurate — they're in the same place.
- When a friend code is entered later (possibly hours/days after meeting), the enterer's current location is used as an approximation. This may not be where they actually met.
- The `addedVia: "friend_code"` flag distinguishes these. Future enhancement: let the user manually set/correct the meeting location for friend-code connections.

### 6.3 Meeting Location Capture

**When:** At the moment the QR code is scanned or the friend code is entered, and the user confirms the friend request.

**How:**
1. `CLLocationManager.requestWhenInUseAuthorization()` (request on first scan, not on app launch)
2. Get current coordinates via `CLLocationManager`
3. Reverse geocode via `CLGeocoder.reverseGeocodeLocation()` to get:
   - City name (`locality`)
   - State/region (`administrativeArea`)
   - Country (`country`)
   - Country code (`isoCountryCode`)
4. Store coordinates in `friendships.metAt` (GeoPoint) for globe pin placement
5. Store human-readable city/country strings for display

**Fallback:** If location services are denied, prompt the user to manually enter a city/country. Don't block the friend request — the social connection is more important than the location data. Store a flag `locationManual: true` so the app knows this wasn't GPS-verified.

### 6.4 Friend Request Flow

```
Path A: In-app QR scan (both have the app)
  User A scans User B's QR code
    → App shows User B's profile preview + meeting location
    → User A taps "Send Request"
    → Firestore: create friendship doc (status: "pending", addedVia: "qr_scan")
    → User B sees the request in FriendsListScreen (pending section)
    → User B taps Accept or Decline
    → If accepted: status → "accepted", acceptedAt → now
    → Both users see each other on their globes

Path B: Friend code (one person downloads later)
  User A shows QR to User B (who doesn't have the app)
    → User B scans with phone camera → web landing page opens
    → User B sees User A's name + friend code + App Store link
    → User B downloads app, signs up
    → User B enters User A's friend code on ScanScreen
    → App shows User A's profile + User B's current location
    → User B taps "Send Request"
    → Firestore: create friendship doc (status: "pending", addedVia: "friend_code")
    → User A sees the request → accepts
    → Both users see each other on their globes
```

**Notifications:** For MVP, pending requests are discovered by polling (the FriendsListScreen queries for pending requests on load). Push notifications via FCM are a post-MVP enhancement.

### 6.5 Optional Current Location Sharing

- **Default: OFF.** The toggle is in ProfileScreen settings.
- When turned on, the user manually taps "Update current location" to share where they are.
- This is NOT automatic background tracking. The user consciously decides when to update.
- Precision: country + region only. Never city-level or coordinates.
- When a friend views someone who shares their location, they see: "Currently in [Country], [Region]" with a subtle indicator on the globe (a soft glow or ring around their "met here" pin, visually distinct from the permanent pin).
- When turned off, the `currentLocation` field is deleted from Firestore (not just hidden).

### 6.6 Web Landing Page (for Non-Users)

When someone without the app scans a user's QR code with their phone camera, the universal link opens a web page. This page is the bridge between "I just met you" and "I'll download the app."

**Hosted on:** Firebase Hosting (same Firebase project as the backend).

**URL pattern:** `https://{domain}/add/{userId}`

**Page content:**
- App logo + name at the top
- The user's profile photo (fetched from Firestore/Storage) and display name
- "Met [Name]? Connect with them on Atlas."
- **Friend code displayed prominently:** "After downloading, enter this code: **MASA7X2K**"
- App Store download button (links to App Store listing)
- Brief one-liner explaining the app concept: "Atlas is where you keep track of the people you meet around the world."
- No sign-up on the web page — keep it dead simple. The only goal is: show the code, get them to download.

**Technical implementation:**
- Single HTML page with dynamic content
- Option A (simpler): Firebase Hosting serves a static page template. A small client-side JS snippet reads the `{userId}` from the URL, fetches the user's public profile from Firestore (displayName, profilePhotoURL, friendCode), and renders it.
- Option B (even simpler for MVP): Firebase Cloud Function renders the page server-side with the user's info embedded. This avoids exposing Firestore reads to the public web.
- For MVP: Option A is fine. The page only reads public profile data (name, photo, friend code).

**Firestore security for web reads:**
- The web page needs to read the user's displayName, profilePhotoURL, and friendCode.
- These are already in the `users/{userId}` document which allows reads for authenticated users.
- For the web page (unauthenticated), either:
  - Create a separate `public_profiles/{userId}` collection with only the public fields (name, photo URL, friend code), readable by anyone
  - Or use a Cloud Function endpoint that returns the public data
- **Recommended for MVP:** Add a `public_profiles` collection that mirrors just the 3 public fields. Update it via a Firestore trigger (Cloud Function) whenever the user profile changes. This keeps security clean.

**Additional Firestore collection for public profiles:**

```
public_profiles/
  {userId}/
    displayName: String
    profilePhotoURL: String (optional)
    friendCode: String
```

**Firestore rule for public profiles:**
```javascript
match /public_profiles/{userId} {
  allow read: if true;  // Public — anyone can read (web landing page needs this)
  allow write: if false; // Only written by Cloud Function trigger
}
```

### 6.7 Social Links

Users can add links to their other social profiles:
- Instagram
- X (Twitter)
- TikTok
- Website / blog
- Other (free-text URL with custom label)

These are displayed on FriendDetailScreen as tappable icons/buttons. Tapping opens the URL in Safari or the relevant app (via universal links).

This is a key value prop: "I met this person in Kyoto. Let me check their Instagram." The app is the bridge, not the destination for all social interaction.

---

## 7. Globe Visualization — Technical Specification

This is the most critical section. The globe IS the app.

### 7.1 Implementation Approach

**Primary approach: MapKit with `.globe` camera + custom overlays**

iOS 17+ MapKit supports a globe projection when the camera distance is set far enough. This gives a real, rotatable 3D globe with satellite/standard imagery, and supports annotations (pins).

```swift
Map(position: $cameraPosition) {
    // Friend pins as annotations
    ForEach(friends) { friend in
        Annotation(friend.name, coordinate: friend.metCoordinate) {
            FriendPinView(friend: friend)
        }
    }
}
.mapStyle(.standard(elevation: .realistic))
```

**Network lines challenge:** MapKit supports `MapPolyline` for drawing lines on the map surface, but these follow the map surface (geodesic lines). For the network visualization, this might actually work well — great circle lines between the user and each friend, rendered on the globe surface.

```swift
MapPolyline(coordinates: [userLocation, friendMetLocation])
    .stroke(lineWidth: friend.connectionThickness)
```

**If MapKit's annotation/overlay system proves too limited for the visual design goals** (custom pin styles, animated lines, glow effects), the fallback is:

**Fallback approach: SceneKit globe**

Build a custom 3D globe using SceneKit:
- Sphere geometry with an Earth texture mapped onto it
- Custom pin nodes placed at lat/lng coordinates (converted to 3D coordinates on the sphere surface)
- Line nodes (SCNCylinder or custom geometry) connecting pins
- Full control over materials, animations, glow effects
- More work, but unlimited visual flexibility

**Recommendation for Claude Code:** Start with the MapKit approach. It's faster to get working and covers 80% of the vision. If the visual limitations become blocking (can't get the line thickness, glow, or pin styling right), pivot to SceneKit. Structure the code so the globe rendering is behind a protocol/abstraction, making the swap feasible.

### 7.2 Globe Visual Design

**Pins:**
- Small circular pin at each meeting location
- Shows the friend's profile photo (tiny circle) or their initial if no photo
- If multiple friends were met in the same city, cluster into a single larger pin with a count badge

**Network lines:**
- Lines connect the user's "home" position (center of the network) to each friend pin
- Line style: slightly curved great-circle arc, not straight
- Line color: subtle, semi-transparent (e.g., white at 40% opacity on dark globe, or a brand accent color)
- Line thickness: base 1pt, increases with `meetingCount` and number of friends in that geographic area
  - 1 meeting: 1pt (thin)
  - 2-3 meetings: 1.5pt
  - 4+ meetings: 2pt
  - Region with 3+ friends: all lines to that region get +0.5pt bonus
- Lines should feel like threads on a web, not highways

**Globe appearance:**
- Clean, slightly desaturated earth tones
- The network lines and pins should be the visual focus, not the map detail
- Consider a dark/muted globe style so pins and lines pop (MapKit has `.standard`, `.hybrid`, `.imagery` — test which background makes the network most visible)
- Subtle ambient rotation when the globe is idle (very slow auto-rotate, stops on touch)

**Empty state:**
- Globe is still shown, full and beautiful
- A single pin at the user's current location with a subtle "You are here" label
- Text overlay: "Scan someone's QR code to add your first connection"
- The empty globe should still feel like something worth looking at

### 7.3 Globe Interaction

- **Rotate:** Single-finger drag rotates the globe
- **Zoom:** Pinch to zoom in/out. Zooming in transitions from globe view to regional map view (MapKit handles this natively)
- **Tap pin:** Shows a floating card above the pin with friend info
- **Tap card:** Navigates to FriendDetailScreen
- **Double-tap:** Zoom into that region
- **Auto-center:** On app launch, the globe rotates to show the region with the most friends, or the user's current location if no friends yet

### 7.4 Performance Considerations

- For MVP, expect < 100 friends. Performance is not a concern at this scale.
- Pin clustering becomes important at 500+ friends in the same region (future).
- Network lines: render only visible lines (frustum culling). MapKit handles this if using MapPolyline.
- Profile photo textures on pins: load lazily, use thumbnails (50x50px), cache aggressively.

---

## 8. Authentication

### 8.1 Apple Sign In

Use `AuthenticationServices` framework + Firebase Auth with Apple provider.

```swift
// High-level flow:
1. User taps "Sign in with Apple"
2. ASAuthorizationAppleIDProvider handles the native Apple Sign In sheet
3. On success, get the Apple ID credential (identityToken, authorizationCode)
4. Pass to Firebase: Auth.auth().signIn(with: OAuthProvider.credential(...))
5. Firebase creates/returns user record
6. Check if user has a profile in Firestore users/ collection
7. If no profile → navigate to ProfileSetupScreen
8. If profile exists → navigate to MainTabView
```

### 8.2 Session Persistence

Firebase Auth persists the session automatically. On app launch, check `Auth.auth().currentUser`:
- If non-nil → user is signed in, go to MainTabView
- If nil → show AuthScreen

---

## 9. Visual Design Direction

### 9.1 Personality

The app should feel like a **personal journal meets a flight tracker**. It's intimate (these are YOUR friends, YOUR memories) but also expansive (the whole world is your canvas). It should not feel like a social media app — no infinite feeds, no engagement metrics, no follower counts.

### 9.2 Color Palette

| Name | Hex | Usage |
|------|-----|-------|
| Deep Navy | `#0B1A2E` | Primary background, globe tint |
| Arctic White | `#F0F4F8` | Text on dark, card backgrounds |
| Signal Blue | `#3B82F6` | Network lines, interactive elements, CTAs |
| Warm Amber | `#F59E0B` | Pin accents, friend code highlight, active states |
| Mist Gray | `#94A3B8` | Secondary text, subtle borders |
| Soft Black | `#1E293B` | Card backgrounds on light mode |

### 9.3 Typography

- **Display:** SF Pro Rounded — Medium/Semibold. Used for friend names on the globe, screen titles. The rounded variant feels friendlier than standard SF Pro.
- **Body:** SF Pro Text — Regular. Used for descriptions, bios, settings labels.
- **Caption:** SF Pro Text — Light. Used for timestamps, secondary info ("Met in Osaka, March 2026").

Use system fonts only — no custom font loading for MVP. SF Pro is excellent and native.

### 9.4 Design Principles

- **The globe dominates.** Other screens are functional and minimal. Don't compete with the globe for attention.
- **Restraint over decoration.** No gradients, no drop shadows on cards, no elaborate transitions. Let the content (the globe, the meeting locations, the network lines) speak.
- **Privacy as a visible feature.** Make it obvious when location sharing is on/off. Use clear, calm language — never manipulate users into sharing more.

---

## 10. Firestore Security Rules (MVP)

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Users: read by any authenticated user, write only by the user themselves
    match /users/{userId} {
      allow read: if request.auth != null;
      allow write: if request.auth.uid == userId;
    }

    // Public profiles: readable by anyone (used by web landing page),
    // writable only by Cloud Function (no client writes)
    match /public_profiles/{userId} {
      allow read: if true;
      allow write: if false;
    }

    // Friendships: read if you're one of the two users, create if authenticated,
    // update only by the two involved users
    match /friendships/{friendshipId} {
      allow read: if request.auth != null &&
        (request.auth.uid == resource.data.userA ||
         request.auth.uid == resource.data.userB);
      allow create: if request.auth != null;
      allow update: if request.auth != null &&
        (request.auth.uid == resource.data.userA ||
         request.auth.uid == resource.data.userB);
      allow delete: if false; // No deletion for MVP
    }
  }
}
```

**Note:** These rules are permissive for MVP speed. Before any public release, tighten the friendship create rules to validate the request structure, and consider rate limiting friend code lookups to prevent brute-force scanning.

---

## 11. Key User Flows (Step by Step)

### 11.1 First Launch

```
1. App opens → AuthScreen
2. User taps "Sign in with Apple" → Apple auth sheet
3. Auth succeeds → check Firestore for user profile
4. No profile → ProfileSetupScreen
5. User enters name, optionally adds photo and bio
6. Friend code auto-generated (e.g., "MASA7X2K") and displayed
7. Taps "Continue" → Firestore user doc + public_profiles doc created
8. → MainTabView (GlobeScreen)
9. Globe shows with single pin at user's location
10. Empty state prompt: "Scan your first friend's code"
```

### 11.2 Adding a Friend (Both Have the App)

```
1. User A and User B are physically together
2. User B opens ScanScreen → shows their QR code
3. User A opens ScanScreen → camera scans User B's QR
4. App intercepts universal link, extracts userId
5. App resolves User B's profile from Firestore
6. App captures current location (CoreLocation + reverse geocoding)
7. Confirmation screen: "Add [User B name]? Met in [City, Country]"
8. User A taps "Send Request"
9. Friendship document created: status "pending", addedVia: "qr_scan"
10. User B opens FriendsListScreen → sees pending request
11. User B taps Accept
12. Friendship status → "accepted"
13. Both users see each other's pin on their globe
```

### 11.3 Adding a Friend (Other Person Doesn't Have the App)

```
1. User A and User B are physically together
2. User A opens ScanScreen → shows their QR code
3. User B scans QR with their phone camera (not the app)
4. Safari opens: https://{domain}/add/{userA_id}
5. Web page shows: User A's photo, name, friend code "MASA7X2K"
6. Web page shows: "Download Atlas to connect" + App Store link
7. User B screenshots the friend code (or remembers it)
8. User B downloads Atlas from App Store, signs up
9. User B opens ScanScreen → scrolls to "Have a friend code?"
10. User B enters "MASA7X2K"
11. App looks up User A → shows profile preview
12. Meeting location captured from User B's current location
13. User B taps "Send Request"
14. Friendship created: status "pending", addedVia: "friend_code"
15. User A sees the request → accepts
16. Both users see each other on their globes
```

### 11.4 Viewing a Friend on the Globe

```
1. User opens GlobeScreen (default tab)
2. Globe shows all friend pins with network lines
3. User rotates globe to find a pin in Japan
4. Taps the pin → floating card appears: "Yuki — Met in Osaka, March 2026"
5. Card shows Yuki's photo
6. User taps the card → FriendDetailScreen
7. Sees full profile, social links, meeting details
8. Taps Instagram link → opens Instagram app
```

---

## 12. Project Structure (Xcode)

```
Atlas/
├── AtlasApp.swift                  # App entry point, Firebase setup, universal link handling
├── Models/
│   ├── User.swift                   # User model
│   └── Friendship.swift             # Friendship model
├── Services/
│   ├── AuthService.swift            # Firebase Auth wrapper
│   ├── UserService.swift            # Firestore user operations + friend code generation
│   ├── FriendshipService.swift      # Firestore friendship operations
│   └── LocationService.swift        # CoreLocation + geocoding wrapper
├── Views/
│   ├── Auth/
│   │   └── AuthScreen.swift
│   ├── Profile/
│   │   ├── ProfileSetupScreen.swift
│   │   └── ProfileScreen.swift
│   ├── Globe/
│   │   ├── GlobeScreen.swift               # Main globe view
│   │   ├── GlobeMapView.swift              # MapKit globe wrapper
│   │   ├── FriendPinView.swift             # Custom pin annotation
│   │   └── FriendCardOverlay.swift         # Floating card on pin tap
│   ├── Friends/
│   │   ├── FriendsListScreen.swift
│   │   └── FriendDetailScreen.swift
│   └── Scan/
│       ├── ScanScreen.swift                # QR scanner + your QR + friend code entry
│       ├── QRScannerView.swift             # AVFoundation camera view
│       ├── QRCodeView.swift                # CoreImage QR generator
│       ├── FriendCodeEntryView.swift       # Friend code text input + lookup
│       └── FriendRequestConfirmSheet.swift  # Confirmation sheet for both QR and code
├── Components/
│   ├── AvatarView.swift             # Reusable profile photo component
│   ├── SocialLinkButton.swift       # Tappable social link
│   └── EmptyStateView.swift         # Reusable empty state
├── Utilities/
│   ├── FriendCodeGenerator.swift    # Generate unique 8-char friend codes
│   ├── LocationUtils.swift          # Coordinate ↔ city/country helpers
│   ├── DateFormatters.swift         # Reusable date formatting
│   └── Constants.swift              # App-wide constants
├── Resources/
│   ├── Assets.xcassets              # App icon, colors, images
│   └── GoogleService-Info.plist     # Firebase config (gitignored)
└── Atlas.entitlements               # Sign in with Apple + associated domains capabilities

WebLandingPage/                      # Deployed to Firebase Hosting (separate from Xcode project)
├── public/
│   ├── index.html                   # Landing page template
│   ├── style.css                    # Minimal styling
│   └── app.js                       # Fetches user profile from Firestore, renders page
├── .well-known/
│   └── apple-app-site-association   # AASA file for universal links
└── firebase.json                    # Hosting config with rewrites for /add/{userId}
```

---

## 13. Build Order (Recommended)

Build in this order to have a testable, expanding app at each stage:

### Phase 1: Foundation (get something running)
1. Create Xcode project, add Firebase via SPM
2. Set up Firebase project (Auth, Firestore, Storage, Hosting)
3. Implement AuthScreen with Apple Sign In
4. Implement ProfileSetupScreen + Firestore user creation + friend code generation
5. Implement basic MainTabView with placeholder tabs
6. **Testable:** Can sign in, create a profile, see a generated friend code

### Phase 2: QR + Friends (core social mechanic)
7. Implement QR code generation with universal link URL (QRCodeView)
8. Implement QR scanner (QRScannerView)
9. Implement LocationService (CoreLocation + geocoding)
10. Implement FriendRequestConfirmSheet
11. Implement FriendshipService (create, accept, query)
12. Implement FriendsListScreen with pending requests
13. Implement FriendCodeEntryView (text input + Firestore lookup)
14. **Testable:** Can scan a friend's QR, enter a friend code, send request, accept it, see friend list

### Phase 3: The Globe (the magic)
15. Implement GlobeScreen with MapKit globe view
16. Add friend pins at meeting locations
17. Implement pin tap → FriendCardOverlay
18. Add network lines (MapPolyline) between user and friends
19. Implement line thickness logic
20. Implement FriendDetailScreen
21. **Testable:** Full core experience — add friend via QR or code, see them on globe

### Phase 4: Web Landing Page + Polish
22. Set up Firebase Hosting with AASA file for universal links
23. Build the web landing page (HTML/CSS/JS — fetches user profile, shows friend code)
24. Configure universal link handling in the iOS app (AtlasApp.swift)
25. Implement ProfileScreen with settings, social links, current location toggle
26. Polish globe empty state
27. Polish transitions and loading states
28. **Testable:** Complete MVP — full flow including non-user → web page → download → friend code

---

## 14. Open Questions

These don't block MVP development but should be decided as the project progresses:

1. **App name:** "Atlas" is a working title. Other directions: something that evokes connection + geography without being too literal. Avoid names already taken in the App Store.

2. **Re-meetings:** When you meet the same friend again in a new city, should it create a second pin? Or update the existing friendship with a new meeting record? The data model supports `meetingCount` but not multiple meeting locations yet. Consider adding a `meetings` subcollection under each friendship for v2.

3. **Home base / user location on globe:** The network lines connect "you" to each friend. Where is "you" on the globe? Options:
   - Your current location (if sharing is on)
   - Your "home" location (set once in profile)
   - The center of your friend cluster
   - For MVP: use the user's current location from CoreLocation, updated on app launch. If unavailable, use their last known location.

4. **Offline behavior:** What happens if there's no internet when scanning a QR? Options: queue the friend request locally and sync when online, or require connectivity. For MVP: require connectivity (show an error).

5. **Friend code meeting location accuracy:** When a friend is added via code (days after meeting), the location captured is the code-enterer's current location, which may not be where they actually met. Options: accept the approximation for MVP, or add a "Where did you meet?" location picker. For MVP: accept the approximation and let users mentally note the discrepancy.

6. **Web landing page domain:** Firebase Hosting gives you a free `{project}.web.app` domain. Custom domains (e.g., `atlas.app`) add polish but require purchase and DNS setup. For MVP: use the Firebase default domain.

---

## 15. Success Criteria for MVP

The MVP is "done" when:

- [ ] A user can sign in with Apple and create a profile
- [ ] A unique friend code is generated for each user
- [ ] A user can view and share their QR code (universal link)
- [ ] A user can scan another user's QR code and send a friend request
- [ ] A user can enter a friend code to send a friend request
- [ ] The meeting location is captured and stored
- [ ] Friend requests can be accepted
- [ ] The 3D globe shows pins where friends were met
- [ ] Network lines connect the user to each friend on the globe
- [ ] Tapping a pin shows friend info
- [ ] A friend's detail page shows meeting location, date, and social links
- [ ] Current location sharing can be toggled on/off
- [ ] The web landing page shows the user's name and friend code when a non-user scans the QR
- [ ] The app runs on a physical iPhone without crashes

---

*This document is the single source of truth for the MVP. All implementation decisions that aren't covered here should be made pragmatically — choose the simplest option that keeps the core experience intact. The globe and the "met in person" constraint are sacred. Everything else can be simplified.*
