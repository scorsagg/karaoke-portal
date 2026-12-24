# Karaoke Portal Web Enablement and Systematic Implementation Roadmap

## 1. Purpose

This document defines a recommended approach for turning the existing Karaoke Portal into an accessible, all-device karaoke web application, using:

- **Next.js as a development and verification environment** for responsive UI and offline/local testing.
- **Firebase as the production and sharing platform** for hosting, authentication, storage, database, and server-side processing.
- A staged feature rollout that delivers usable KaraokeApp capabilities **one feature at a time**.

No implementation changes are prescribed or made by this document.

## 2. Context and constraints

The existing portal already has a Next.js frontend, Firebase client integration, Firebase Hosting configuration, Firebase Functions, media upload, URL conversion prototypes, and desktop/mobile navigation. However, it currently mixes:

- Static-export Firebase Hosting.
- Next.js API/server functionality.
- Firebase Functions.
- Local filesystem/process execution.
- Firebase client and admin SDK usage.
- Prototype and duplicate pages.

This mix is likely the source of the current entanglement. The target should be one clear frontend delivery model and one clear processing model.

The desktop KaraokeApp should remain the source of truth for advanced desktop-only features initially. Web browser/PWA versions should not be assumed to run desktop VLC/libVLC DLLs or the full desktop FFmpeg/yt-dlp/Demucs toolchain unchanged.

## 3. Firebase-only deployment question

There are two meanings of "remove Next.js":

1. **Remove Next.js runtime/API/server code and use a different static frontend (for example React/Vite) deployed to Firebase Hosting.** This can simplify Firebase Hosting and static PWA deployment.
2. **Remove Next.js only from production while keeping Next.js for local/offline verification; build/export Next.js to static files and deploy those files to Firebase Hosting.** This keeps the existing codebase and can be simpler for a staged migration.

### Recommendation

For the first production web release, prefer **option 2**, unless Firebase deployment and Next.js export prove unnecessarily difficult:

- Keep Next.js for the existing UI and responsive verification.
- Remove Next.js API routes and server-only process execution from the production web path.
- Build a static/exportable frontend.
- Deploy the exported frontend to Firebase Hosting.
- Use Firebase Auth, Firestore, Storage, and, when needed, Firebase Functions or Cloud Run for controlled backend work.
- Use Next.js local mode for offline UI/media verification, with Firebase adapters disabled or replaced by local stubs.

If deployment becomes simpler and lower-risk with a pure static framework, migrate to React/Vite or equivalent later; this should be decided by a small Firebase Hosting/PWA proof rather than as an initial rewrite.

The short answer is: **Firebase Hosting can deploy the Next.js static/PWA output; Next.js APIs should not be mixed with static Firebase Hosting unless specifically supported.** "Firebase-only" should mean one Firebase-based system, not necessarily no frontend build tool.

## 4. Recommended target architecture

### 4.1 Offline/local verification environment

- Next.js UI running locally.
- Local mock/auth configuration or bypassed auth for designated test routes.
- Local or test media files.
- No requirement to connect to Firebase for layout, navigation, and basic player tests.
- Clearly labeled mock data and no production credentials.

### 4.2 Production Firebase environment

- Firebase Hosting for the web/PWA frontend.
- Firebase Authentication for identity.
- Firestore for users, roles, media metadata, playlists, queues, jobs, and history.
- Firebase Storage or a controlled object-storage solution for media.
- Firebase Storage Security Rules and Firestore Security Rules for access control.
- Firebase Functions or Cloud Run for authenticated, resource-intensive processing.
- A job/status model instead of synchronous HTTP conversion requests.

### 4.3 Processing boundary

The browser should not directly execute FFmpeg, VLC/libVLC, yt-dlp, or Demucs binaries. The browser should:

- Upload or submit media.
- Create processing jobs.
- Observe progress/status.
- Download/open completed outputs.

The backend should own:

- URL validation and downloading.
- Format/media probing.
- FFmpeg/FFprobe conversion.
- Optional Demucs or other processing.
- Temporary-file lifecycle.
- Cleanup and retries.
- Authorization and abuse/rate controls.

Desktop integration can be added later through an explicit local companion/service API rather than attempting to expose desktop process binaries to browsers.

## 5. Consistency and cleanup direction

Before adding features, establish one authoritative implementation:

1. Inventory pages and identify one canonical route/page for Dashboard, Media, Songs, Player, Tools, Events/History, and Admin.
2. Archive or remove duplicate dashboard/page variants.
3. Choose the frontend deployment model.
4. Remove Next.js API routes or Firebase Functions that do not belong to the selected backend model.
5. Replace hardcoded Firebase Function/hosting URLs with environment configuration.
6. Centralize Firebase initialization and environment validation.
7. Define minimum Firestore/Storage schemas and security rules.
8. Replace client-trusted `uid`/email with verified Firebase ID tokens and server-derived identity.
9. Replace 2050 signed URLs with an intentional URL/download lifecycle.
10. Define PWA manifest, icons, startup behavior, and offline caching policy.

## 6. Offline and production separation

The project should use explicit modes rather than scattered environment checks:

- **Local/offline development:** Next.js or static frontend, mock auth, mock repositories/services, local/test media.
- **Firebase emulator/development:** Firebase Auth/Firestore/Storage emulators and development project configuration.
- **Firebase production:** production project configuration, real auth, rules, storage, and backend services.

Recommended boundaries:

- UI components should depend on repository/service interfaces.
- Firebase implementations should satisfy those interfaces in production.
- Mock/local implementations should satisfy the same interfaces for offline development.
- Environment configuration should determine which implementation is selected.
- Secrets and service-account credentials must never be committed or exposed to the browser.

## 7. Systematic feature rollout

Features should be implemented vertically, with UI, data, security, tests, and deployment acceptance criteria. Each phase should end in a usable, demonstrable increment.

### Phase 0: Baseline and deployment proof

Deliverables:

- One canonical frontend route/page set.
- Static build/PWA shell.
- Firebase Hosting deployment of a hello/app shell.
- Local/offline mock mode.
- Firebase emulator setup.
- Environment configuration.
- Basic CI/build validation.
- Documentation of the authoritative run/deploy commands.

Acceptance:

- The app loads locally without Firebase.
- The same frontend builds and deploys successfully to Firebase Hosting.
- Login gates do not break static export.
- Core navigation works on desktop and mobile.
- Duplicates/prototype routes are removed or clearly archived.

### Phase 1: Authentication and roles

Deliverables:

- Sign-in/sign-out.
- Session persistence.
- Loading/no-session states.
- User profile creation.
- Member/admin roles.
- Protected routes.
- Production security-rule alignment.

Acceptance:

- Offline mock mode can simulate authenticated and unauthenticated states.
- Firebase Emulator and production Firebase auth work.
- Unauthorized users cannot access protected data or admin routes.
- Role changes are enforced server-side/rules-side, not only in UI.

### Phase 2: Song/media catalog

Deliverables:

- Search/list songs.
- Metadata model.
- Responsive media/song cards.
- Default sample/local catalog.
- Firestore-backed catalog.
- Basic create/edit/delete for authorized roles.

Acceptance:

- Catalog works with mock/local data and Firebase data.
- Search/filter works on mobile.
- Firestore reads/writes obey rules.
- Media metadata has stable identifiers and known states.

### Phase 3: Media upload

Deliverables:

- Upload UI with file type/size validation.
- Resumable upload.
- Progress, cancel/retry states.
- Storage path convention.
- Firestore metadata record.
- Member/user ownership.
- Admin/shared-media policy.

Acceptance:

- Upload succeeds on desktop and mobile browsers.
- Interrupted/retried uploads do not create inconsistent records.
- Users cannot overwrite/read media outside allowed rules.
- Temporary/failed uploads can be identified and cleaned.

### Phase 4: HTML5 playback MVP

Deliverables:

- Browser-compatible video/audio player.
- Play/pause, seek, volume, mute, fullscreen where supported.
- Current-song metadata.
- Loading/error states.
- Player route/deep link.
- Responsive controls.

Acceptance:

- Supported formats play across target browsers.
- Mobile browser audio unlock limitations are handled.
- Missing/inaccessible media is shown gracefully.
- Playback state and errors are testable.

This is the baseline web replacement for desktop VLC playback; platform-specific advanced controls come later.

### Phase 5: Playlist, queue, and history

Deliverables:

- Queue add/remove/reorder.
- Play-next behavior.
- Playlist create/edit/delete.
- Recently played history.
- Shared playlist/event concept if in scope.

Acceptance:

- Queue survives navigation and refresh according to the chosen persistence model.
- Concurrent/shared data behavior is defined.
- Invalid/deleted media is handled.
- Authorized users can only modify permitted playlists.

### Phase 6: Async URL import/convert jobs

Deliverables:

- URL submit UI.
- Backend URL validation.
- Job creation and Firestore job status.
- Processing queue/workers.
- Progress/result/error states.
- Retry/cancel policy.
- Output media metadata and cleanup.

Acceptance:

- UI request creates an authenticated job and does not wait synchronously.
- No client-controlled identity is trusted.
- Unsupported/private/blocked URLs return clear errors.
- Temporary files are cleaned.
- Failed jobs have retry-safe and observable states.
- Processing abuse/rate controls are in place.

This phase should be implemented only after the Firebase/static deployment architecture and processing boundary are stable.

### Phase 7: Format probing and conversion

Deliverables:

- FFprobe metadata.
- Supported input/output format policy.
- FFmpeg conversion jobs.
- Resolution, audio/video codec, and output policy.
- Download/open result flows.

Acceptance:

- Known conversions are repeatable.
- Invalid/corrupt media fails safely.
- Output is added to Storage and catalog metadata consistently.
- Long jobs survive browser disconnection.

### Phase 8: PWA/offline shell

Deliverables:

- Installable manifest and icons.
- PWA metadata.
- Offline app-shell caching.
- Network/offline status.
- Offline behavior for supported local/cache data.
- Explicit limits for uncached media and Firebase data.

Acceptance:

- App can be installed on supported devices.
- Shell loads offline according to documented caching policy.
- Offline data is not silently claimed as fully available.
- Firebase-dependent actions show clear offline states.

Do not promise full offline media or heavy processing until Storage/PWA caching and licensing/storage constraints are explicitly designed.

### Phase 9: Lyrics and synchronized lyrics

Deliverables:

- Lyrics text metadata.
- Timestamped lyric model.
- Playback synchronization.
- Karaoke-style active-line/highlight.
- Lyrics upload/edit for authorized roles.
- Language/fallback handling.

Acceptance:

- Timestamped lyrics stay synchronized within tested tolerance.
- Non-timestamped lyrics can be displayed as fallback.
- Long lines/screens fit mobile and desktop.
- Lyrics content and rights are appropriately managed.

### Phase 10: Pitch/realtime audio

Deliverables:

- Microphone permission flow.
- Browser-compatible capture/analyzer.
- Pitch detection strategy.
- Display of microphone status and errors.
- Optional input/output device selection.
- Desktop local processing parity assessment.

Acceptance:

- Permission denial and unsupported-browser states are clear.
- No audio data is uploaded unless explicitly stated.
- Frame/render performance is acceptable on target devices.
- Desktop-only differences are documented.

Browser pitch is not guaranteed to match the desktop implementation; it may require Web Audio/WASM/native backend alternatives.

### Phase 11: Vocal separation/audio studio

Deliverables:

- Audio/video source selection.
- Separation job type.
- Backend Demucs or supported alternative.
- Instrumental/vocal output products.
- Status/results/download flows.

Acceptance:

- GPU/CPU/runtime limits are documented.
- Jobs have quotas/timeouts/retries.
- Outputs are associated with source and version.
- Large files are handled within backend and storage limits.

Desktop Demucs/offline model behavior should not be assumed to run unchanged in the web deployment.

### Phase 12: Sharing and collaboration

Deliverables:

- Shareable public/private media policy.
- Invite/collaboration model.
- Event/session/room concept if required.
- Shared queues/host-control roles.
- Audit trail.

Acceptance:

- Shared/private media cannot be accessed outside intended rules.
- Links and signed resources expire according to policy.
- Host/member permissions are enforced in rules/backend.

### Phase 13: Desktop bridge/integration

Deliverables:

- Explicit desktop companion/local service contract.
- Web-to-desktop capability discovery.
- Limited command API (open/import/play/export).
- Authentication/localhost binding policy.
- Fallback for no companion.

Acceptance:

- Companion is opt-in and restricted.
- Origin/localhost access is controlled.
- Desktop and web state synchronization are clearly defined.
- No browser-dependent VLC/libVLC binaries or untrusted remote commands.

### Phase 14: Advanced features and hardening

Candidates:

- Analytics and usage reporting.
- Admin moderation.
- Cost and quota controls.
- Notifications.
- Offline cache management.
- Audio device routing.
- Native wrappers if justified.
- Multi-region/media optimization.
- Accessibility and localization.

Only select features after MVP stability and actual usage evidence.

## 8. Cross-cutting work in every phase

- Responsive and accessible UI.
- Loading, empty, error, and retry states.
- Unit/component tests.
- Emulator integration tests.
- Security-rule tests.
- Mobile and desktop browser smoke tests.
- Observability/logging.
- Cost and abuse considerations.
- User-facing help and limitations.
- Versioned data migrations.

## 9. Recommended repository structure

The exact structure should be chosen when implementation starts, but responsibilities should be separated:

- `app/` or frontend route/page source.
- `components/` for reusable UI.
- `features/` or `modules/` for domain features.
- `services/` or `repositories/` for auth/media/catalog/job abstractions.
- `adapters/firebase/` for Firebase implementations.
- `adapters/local/` or mock implementations for offline verification.
- `tests/` for unit/component/emulator tests.
- `rules/` or configuration for Firestore/Storage rules.
- `processing/` for backend worker code if kept in this repository.
- `MyDocs/` for project decisions and implementation plans.

Avoid UI components importing Firebase SDKs directly across the whole application. A repository/service boundary will make offline and Firebase modes much easier.

## 10. Decisions to record before implementation

Before coding each phase, confirm:

1. Static Next.js export and Firebase Hosting versus a future React/Vite migration.
2. PWA scope and offline guarantees.
3. Firebase project/environment strategy.
4. Public/private/shared media policy.
5. Supported media formats and browser codecs.
6. URL import licensing and terms.
7. Processing backend location and runtime.
8. Storage retention and cleanup policy.
9. Cost quotas and abuse controls.
10. Desktop companion integration scope.

## 11. First implementation sequence

When work begins, the lowest-risk sequence is:

1. Stabilize/build one canonical frontend.
2. Add offline/mock mode and basic Firebase Hosting/PWA deployment.
3. Implement authentication and roles.
4. Implement catalog.
5. Implement upload.
6. Implement browser HTML5 playback.
7. Implement queue/history.
8. Add PWA install/offline shell.
9. Introduce async import/processing jobs.
10. Then add conversion, lyrics, pitch, separation, sharing, and desktop bridge.

This delivers a usable karaoke web MVP before high-cost processing features are introduced.

## 12. Exit criteria for web MVP

The web MVP is complete when:

- It is accessible on desktop and mobile browsers.
- It is deployable to Firebase Hosting.
- Authentication and role/access policies work.
- Users can find/select media.
- Users can upload or otherwise add authorized media.
- Browser playback works for supported formats.
- Queue/recent history works.
- PWA shell can be installed on supported platforms.
- Offline/local verification does not require Firebase.
- Processing, where enabled, runs through authenticated asynchronous jobs.
- Security rules and secrets are reviewed.
- Firebase deployment/testing instructions are documented and repeatable.
