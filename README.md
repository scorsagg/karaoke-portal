# Karaoke Portal

Next.js static frontend for local/offline verification and Firebase Hosting.

## Local operations console

For a separate, local-only UI for setup, emulator, build, and deployment actions, see [Karaoke-Portal-Manager](Karaoke-Portal-Manager/README.md). It is independent of the Karaoke Portal runtime and can be removed by deleting that folder.

## Local/offline mode

```powershell
$env:NEXT_PUBLIC_APP_MODE="mock"
npm run dev
```

Open `http://localhost:3000/login` and choose **Continue in local mode**. Offline mode is for UI/navigation verification; Firebase-backed data and storage are not available unless configured.

## Firebase mode

Create `.env.local` with `NEXT_PUBLIC_FIREBASE_*` values, omit `NEXT_PUBLIC_APP_MODE` or set it to `firebase`, then run:

```powershell
npm run dev
```

## Static build and Firebase Hosting

```powershell
npm run build
firebase deploy --only hosting
```

The static export is written to `out/`. Browser-facing server routes and local process execution are not part of the static Hosting deployment.

## Firebase rules and emulators

Rules are defined in `firestore.rules` and `storage.rules`.

For separate command-oriented emulator startup, usage, shutdown, production build/deploy, and production verification steps, see [MyDocs/Firebase_Emulator_and_Production_Runbook.md](MyDocs/Firebase_Emulator_and_Production_Runbook.md).

For the system/operations overview, service ownership, maintenance workflow, and feature rollout process, see [MyDocs/Operations_and_Feature_Rollout.md](MyDocs/Operations_and_Feature_Rollout.md).

### Emulator prerequisites

- Firebase CLI: `firebase --version`
- Java 25 or newer for the Firestore emulator: `java -version`
- The Firebase project selected by [.firebaserc](.firebaserc)
- `.env.local` containing the Firebase web configuration

Do not put service-account/private keys in `NEXT_PUBLIC_*` variables or browser code. `.env*` is ignored by Git.

### Run the Auth, Firestore, and Storage emulators

Terminal 1:

```powershell
cd "D:\Srikanth\Academics\Python\Karaoke Portal - All device compatible"
firebase use karaoke-portal-79edb
firebase emulators:start --only auth,firestore,storage
```

Keep this terminal running. Emulator endpoints configured in `firebase.json` are:

- Emulator UI: `http://localhost:4000`
- Auth: `9099`
- Firestore: `8080`
- Storage: `9199`

If emulator components need to be downloaded:

```powershell
firebase setup:emulators:firestore
firebase setup:emulators:storage
```

### Connect Next.js to the emulators

Terminal 2:

```powershell
cd "D:\Srikanth\Academics\Python\Karaoke Portal - All device compatible"
Remove-Item Env:NEXT_PUBLIC_APP_MODE -ErrorAction SilentlyContinue
$env:NEXT_PUBLIC_USE_FIREBASE_EMULATORS="true"
npm run dev
```

Open `http://localhost:3000/login/`. Emulator users and production users are separate.

Do not set `NEXT_PUBLIC_APP_MODE=mock` while testing emulator Firebase behavior.

### Create emulator test users and roles

1. Open `http://localhost:4000/auth`.
2. Add a test user and copy its UID.
3. Open `http://localhost:4000/firestore`.
4. Create `users/<emulator-auth-uid>`.
5. Add `role` as a string with `member` or `admin`.

The application and rules can expect `users/{uid}.role`. Emulator role documents are not copied from production.

For a member test:

```text
users/<uid>
  role: "member"
```

For an admin test:

```text
users/<uid>
  role: "admin"
```

Sign in through the app using the emulator test user's credentials. Test member protected routes and `/admin` separately; UI checks should not be treated as a security boundary.

### Test Storage and Firestore permissions

Use the Emulator UI or app flows to verify:

- Owners can write user song metadata under `users/{uid}/songs/{songId}`.
- Authenticated users can read user song metadata.
- Storage writes under `users/{uid}/...` are owner-only.
- Authenticated users can read Storage objects according to the preserved rules.
- Global `songs` writes require `users/{uid}.role == 'admin'`.
- Unmatched Firestore documents are denied.

The preserved deployed rules deny `/features` and `/user_uploads` through the Firestore catch-all. Emulator tests should not assume those app writes are allowed.

### Preserve emulator state

```powershell
firebase emulators:start --only auth,firestore,storage --import=./emulator-data --export-on-exit=./emulator-data
```

Stop Next.js and the emulators with `Ctrl+C` in their respective terminals. Emulator data is separate from production unless explicitly imported/exported.

### Validate and deploy rules

Validate rules without deploying:

```powershell
firebase deploy --only firestore:rules,storage --dry-run
```

Deploy only when intentional:

```powershell
firebase deploy --only firestore:rules,storage
```

The local rule files mirror the deployed rules: authenticated users can read user song metadata and Storage objects under `users/{uid}`, owners can write user song metadata and Storage objects, global catalog writes require `users/{uid}.role == 'admin'`, and unmatched Firestore documents are denied.

### Admin delete behavior

Delete buttons are shown only when `users/{uid}.role` resolves to `admin`. The preserved deployed rules allow an admin to delete global catalog documents, but Storage and nested user-song metadata remain owner-controlled. Therefore an admin can fully delete their own Media items; deleting another user's Media item will be rejected until the deployed rules/backend authorize admin cross-user deletion.
