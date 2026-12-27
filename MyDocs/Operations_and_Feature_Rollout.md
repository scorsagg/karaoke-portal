# Karaoke Portal Operations and Feature-Rollout Guide

This document describes the repository as currently configured. The authoritative command/run details are in `Firebase_Emulator_and_Production_Runbook.md`; this document explains the overall system, ownership boundaries, and the workflow for running and extending it.

## 1. System overview

The repository is a Next.js 14 React application with a static export for Firebase Hosting. In production, Firebase services are accessed from the browser:

1. Firebase Hosting serves the static frontend.
2. Firebase Authentication identifies users.
3. Firestore stores application metadata and role documents.
4. Firebase Storage stores media objects.
5. Firebase Functions may perform server-side processing.
6. Google Cloud Console and `gcloud` may be used for broader Google Cloud configuration, billing, IAM, APIs, logging, and troubleshooting.

The Firebase CLI is the primary tool for routine project selection, emulator startup, rules deployment, and Hosting deployment. `gcloud` is not normally required for ordinary Firebase Hosting/emulator/rules operations, but it can be required for Google Cloud project configuration and deeper operational troubleshooting.

## 2. Repository components

| Component | Location | Responsibility |
|---|---|---|
| Next.js frontend | `app/`, `components/` | Routes, authentication UI, media UI, and static application output |
| Browser Firebase setup | `lib/firebase.ts` | Firebase web configuration and emulator connections |
| Firestore rules | `firestore.rules` | Firestore authorization |
| Storage rules | `storage.rules` | Storage object authorization |
| Firebase configuration | `firebase.json`, `.firebaserc` | Deploy targets, emulator ports, and project selection |
| Cloud Functions | `functions/` | Server-side processing source and Node.js runtime |
| Utility scripts | `scripts/` | Local Python download/synchronization utilities; not browser runtime components |
| Local documentation | `MyDocs/` | Runbooks and roadmap |

The default Firebase project is `karaoke-portal-79edb`. Cloud Functions declare Node.js 22 in `functions/package.json`.

## 3. External services and project resources

### Firebase Authentication

- Email/password and Google sign-in are used.
- Emulator users and production users are separate.
- Session and protected-route behavior is implemented in the frontend.
- Authentication alone is not an authorization boundary; Firestore and Storage rules must enforce access.

### Firestore

- `users/{uid}/songs/{songId}` is the user-owned song metadata area.
- `users/{uid}.role` is expected to contain `member` or `admin`.
- `songs/{songId}` is an optional global catalog.
- Unmatched documents are denied by the catch-all rule.
- Collections used by application code must be represented in rules and the data model.

### Storage

- `users/{uid}/...` is the owner-controlled upload namespace in the rules.
- Authenticated users can read paths covered by the current Storage rules.
- Uploading an object does not automatically create a Firestore metadata document.

### Firebase Hosting

- `next.config.js` enables static export.
- The build writes to `out/`, which is deployed to Hosting.
- Next.js API routes and local process execution should not be assumed to work in Firebase Hosting's static deployment.

### Cloud Functions

- `functions/src/index.ts` contains a video-processing HTTP Function prototype.
- It uses `@distube/ytdl-core`, Firebase Admin, Storage, and Firestore.
- It is not the browser/static Hosting runtime and must be deployed, secured, monitored, and quota/billing managed separately.

### Google Cloud/gcloud

Use `gcloud` or Google Cloud Console when needed for:

- APIs and enabled services.
- Billing/quota checks.
- IAM members, roles, service accounts, and audit concerns.
- Cloud Functions logs/runtime details.
- Google Cloud service configuration not exposed through routine Firebase CLI workflows.

Routine local development should not require browser `NEXT_PUBLIC_*` variables to contain secrets or service-account private keys.

## 4. Prerequisites

Verify:

```powershell
node --version
npm --version
firebase --version
java -version
gcloud --version
```

`gcloud` is optional for most basic Firebase workflows. Java 25 or newer is required for the Firestore emulator with the installed Firebase CLI 16.0.1.

Install repository dependencies:

```powershell
cd "D:\Srikanth\Academics\Python\Karaoke Portal - All device compatible"
npm install
npm --prefix .\functions install
```

Authenticate/select the project:

```powershell
firebase login
firebase use karaoke-portal-79edb
```

Create `.env.local` for Firebase web configuration. Do not commit it or place Admin private keys or service-account credentials in `NEXT_PUBLIC_*` variables.

Typical variables:

```text
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
```

## 5. Run modes

### Offline/mock UI

```powershell
$env:NEXT_PUBLIC_APP_MODE="mock"
Remove-Item Env:NEXT_PUBLIC_USE_FIREBASE_EMULATORS -ErrorAction SilentlyContinue
npm run dev
```

Open `http://localhost:3000/login`. This verifies UI/navigation/local mock behavior, not Firebase-backed behavior.

### Firebase emulator mode

Terminal 1:

```powershell
firebase use karaoke-portal-79edb
firebase emulators:start --only auth,firestore,storage
```

Terminal 2:

```powershell
Remove-Item Env:NEXT_PUBLIC_APP_MODE -ErrorAction SilentlyContinue
$env:NEXT_PUBLIC_USE_FIREBASE_EMULATORS="true"
npm run dev
```

Endpoints:

- Emulator UI: `http://localhost:4000`
- Auth: `9099`
- Firestore: `8080`
- Storage: `9199`
- Next.js: `http://localhost:3000`

Create emulator test users and matching `users/{uid}` role documents in the Emulator UI. Emulator state is separate from production.

To preserve emulator data:

```powershell
firebase emulators:start --only auth,firestore,storage --import=./emulator-data --export-on-exit=./emulator-data
```

Do not commit emulator exports containing sensitive data.

### Local production-config smoke test

```powershell
Remove-Item Env:NEXT_PUBLIC_APP_MODE -ErrorAction SilentlyContinue
Remove-Item Env:NEXT_PUBLIC_USE_FIREBASE_EMULATORS -ErrorAction SilentlyContinue
npm run dev
```

Writes and deletes in this mode affect the selected production Firebase project.

## 6. Keeping the application running

### Local development

Keep the required Next.js process and, if using emulator mode, emulator processes running. Restart Next.js after changing environment variables or Firebase emulator-mode settings.

Stop with `Ctrl+C` in the relevant terminal.

### Production

Once deployed, Firebase Hosting serves the static output without a Next.js process. Ongoing availability depends on:

- Firebase/Google Cloud project billing and quotas.
- Required Google Cloud APIs.
- Firebase Hosting, Authentication, Firestore, and Storage configuration.
- Storage capacity/lifecycle.
- Cloud Functions quotas, billing, and runtime health when used.
- DNS/custom-domain configuration, if configured.
- Monitoring and backups/exports.

Routine checks should include Firebase Console usage/errors, Hosting deployments, Authentication failures, Firestore/Storage errors and capacity, Functions invocations/failures/logs, and Google Cloud logs/quota/IAM alerts.

## 7. Build and deployment

Run the smallest relevant checks, then build:

```powershell
npm run lint
npm run build
```

Deploy Hosting:

```powershell
firebase deploy --only hosting
```

Validate rules without deploying:

```powershell
firebase deploy --only firestore:rules,storage --dry-run
```

Deploy rules only intentionally:

```powershell
firebase deploy --only firestore:rules,storage
```

Deploy Functions only intentionally:

```powershell
firebase deploy --only functions
```

Review deploy targets before `firebase deploy`, because that command can update more than Hosting.

The repository's `run-karaoke-portal.ps1` and `deploy-karaoke-portal.ps1` contain stale fixed paths (`C:\Python\karaoke-portal`) and should be updated or made location-independent before relying on them.

## 8. Current architecture cautions

- Static Firebase Hosting cannot be assumed to support Next.js server/API routes or browser-facing local process execution.
- The Cloud Function prototype should not trust `uid`/`email` supplied by the request; derive identity from a verified Firebase ID token.
- The prototype writes to `user_uploads`, while the current Firestore catch-all rules deny unmatched collections. Confirm or update the target data model and rules.
- The prototype generates a signed URL expiring in 2050. This needs a deliberate access/download lifecycle.
- Browser-facing media processing should not expose desktop binaries or execute FFmpeg/VLC/yt-dlp/Demucs in the browser.
- Resource-intensive work should use an authorized backend/job model rather than a synchronous browser call.
- Roles and access must be enforced by rules/backend policy, not only hidden buttons or route guards.
- Admin cross-user delete behavior must match the rules: the current rules are owner-controlled for user metadata and Storage, while global catalog writes require an admin.

## 9. Feature-development workflow

For each feature:

1. Define the user flow and acceptance criteria.
2. Decide whether the feature belongs in:
   - browser/frontend code;
   - Firestore;
   - Storage;
   - Firebase Functions;
   - Cloud Run or another backend;
   - or a local companion/desktop integration.
3. Define stable identifiers and Firestore/Storage schemas.
4. Define ownership and admin/member rules.
5. Add emulator test data and test denied cases.
6. Implement UI states: loading, empty, success, error, retry, cancellation, and insufficient permission.
7. Test offline/mock, emulator, desktop/mobile, refresh/deep links, and production-config behavior.
8. Update the runbook/data model/roadmap.
9. Run lint/build.
10. Deploy backend/rules and frontend separately when possible.
11. Verify the deployed feature in Firebase Hosting and production-configured Firebase services.

## 10. Recommended rollout

The staged roadmap is described in `Karaoke_Portal_Web_Enablement_and_Roadmap.md`. A safe order is:

1. Baseline and static deployment proof.
2. Canonical routes and cleanup of prototype/duplicate pages.
3. Authentication and role enforcement.
4. Song/media catalog.
5. Resumable media upload and metadata consistency.
6. HTML5 playback MVP.
7. Playlists, queue, and history.
8. Authorized processing jobs and status.
9. PWA/offline policy.
10. Desktop companion integration only if required.

Each phase should end with usable behavior, emulator coverage, security-rule coverage, a static build, and deployed verification.

