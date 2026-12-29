# Firebase Emulator and Production Runbook

## Project

```text
Repository: Karaoke Portal - All device compatible
Firebase project: karaoke-portal-79edb
Next.js static output: out/
```

Run all commands from the repository root:

```powershell
cd "D:\Srikanth\Academics\Python\Karaoke Portal - All device compatible"
```

## 1. Prerequisites

Verify tools:

```powershell
node --version
npm --version
firebase --version
java -version
```

The Firestore emulator requires Java 25 or newer with Firebase CLI 16.0.1. Cloud Functions use Node.js 22 as declared in `functions/package.json`. Login and select the project:

```powershell
firebase login
firebase use karaoke-portal-79edb
```

Keep Firebase web configuration in `.env.local`. Do not put Firebase Admin private keys or other secrets in `NEXT_PUBLIC_*` variables or browser code.

## 2. Start Firebase emulators

Terminal 1:

```powershell
cd "D:\Srikanth\Academics\Python\Karaoke Portal - All device compatible"
firebase use karaoke-portal-79edb
firebase emulators:start --only auth,firestore,storage
```

Emulator endpoints:

| Service | Address |
|---|---|
| Emulator UI | http://localhost:4000 |
| Auth | http://localhost:9099 |
| Firestore | http://localhost:8080 |
| Storage | http://localhost:9199 |

The Emulator UI is the local Firebase Console. It is separate from https://console.firebase.google.com.

If emulator binaries need downloading:

```powershell
firebase setup:emulators:firestore
firebase setup:emulators:storage
```

## 3. Start Next.js against emulators

Terminal 2:

```powershell
cd "D:\Srikanth\Academics\Python\Karaoke Portal - All device compatible"
Remove-Item Env:NEXT_PUBLIC_APP_MODE -ErrorAction SilentlyContinue
$env:NEXT_PUBLIC_USE_FIREBASE_EMULATORS="true"
npm run dev
```

Open:

```text
http://localhost:3000/login/
```

Restart Next.js after changing emulator or app-mode environment variables.

Do not set `NEXT_PUBLIC_APP_MODE=mock` when testing emulator Firebase behavior.

## 4. Use the emulator

### Create test Authentication users

1. Open http://localhost:4000/auth.
2. Add users.
3. Copy or record their emulator UIDs.

Emulator users are separate from production Authentication users.

For a staging copy of production account identities, Firestore documents, and `users/`
Storage objects, first start the Auth, Firestore, and Storage emulators, authenticate
Application Default Credentials to production, and run:

```powershell
$env:STAGING_USER_PASSWORD="<a non-production temporary password>"
npm run sync:prod-to-emulator
Remove-Item Env:STAGING_USER_PASSWORD
```

The sync recreates production user UIDs, email/phone fields, profile fields, disabled state,
and custom claims in emulator Auth. Firebase does not permit exporting production password
credentials through this workflow, so every recreated account uses
`STAGING_USER_PASSWORD`. Production social-provider sign-in cannot be reproduced; account
records are copied, but provider sign-in should be treated separately. Firestore is copied
recursively. Storage objects under `users/` are downloaded from production and uploaded
to the Storage emulator, and emulator Storage objects are cleared before the copy. The
deployed production rule revisions are not copied by this command. Emulator rules continue
to come from `firestore.rules` and `storage.rules`; review/reconcile those files against
production in Firebase Console before using the staging environment as a production replica.

After syncing, reconcile emulator-only media metadata for objects present in emulator
Storage:

```powershell
npm run reconcile:emulator-media
```

This creates missing `users/{uid}/songs/{fileName}` documents and preserves existing
metadata. It does not modify production.

### Create test roles

Open http://localhost:4000/firestore and create:

```text
users/<emulator-auth-uid>
```

For a member:

```text
role: "member"
```

For an admin:

```text
role: "admin"
```

Emulator role documents are separate from production role documents.

### Seed catalog documents

Create the `songs` collection and documents needed by the app. Example fields:

```text
title: "Example Song"
url: "https://..."
size: 123
type: "video/mp4"
```

Uploading a Storage object does not automatically create a Firestore catalog document.

### Test application flows

- Sign in/sign out.
- Refresh protected routes.
- Member and admin navigation.
- `/media` folder viewing and uploads.
- Search and responsive layout.
- Storage upload/download.
- Permission-denied cases.

Admin delete UI appears only when `users/{uid}.role` resolves to `admin`. With the preserved deployed rules, an admin is not allowed to delete another user's Storage/nested metadata because those writes are owner-controlled.

## 5. Preserve emulator state

Create an export directory and start emulators with import/export:

```powershell
New-Item -ItemType Directory -Force .\emulator-data | Out-Null
cd "D:\Srikanth\Academics\Python\Karaoke Portal - All device compatible"
firebase emulators:start --only auth,firestore,storage --import=./emulator-data --export-on-exit=./emulator-data
```

An existing emulator export can be imported without export-on-exit:

```powershell
firebase emulators:start --only auth,firestore,storage --import=./emulator-data
```

Do not commit emulator exports containing sensitive data. `/emulator-data/` is ignored by Git.

## 6. Stop emulator and Next.js processes

- Stop Next.js: press `Ctrl+C` in Terminal 2.
- Stop Firebase emulators: press `Ctrl+C` in Terminal 1.
- If emulator shutdown/export prompts in terminal, answer according to whether the state should be exported.

When stopping staging services through the Karaoke Portal Manager, the console output
shows that emulator data export has started and reports the destination or export failure
after the Emulator Hub completes the export request.

## 7. Validate rules locally

Dry-run compilation:

```powershell
cd "D:\Srikanth\Academics\Python\Karaoke Portal - All device compatible"
firebase deploy --only firestore:rules,storage --dry-run
```

Do not deploy until the local rules have been reconciled and reviewed. Deployment replaces the corresponding deployed rules.

## 8. Build the production app

In a clean terminal:

```powershell
cd "D:\Srikanth\Academics\Python\Karaoke Portal - All device compatible"

Remove-Item Env:NEXT_PUBLIC_APP_MODE -ErrorAction SilentlyContinue
Remove-Item Env:NEXT_PUBLIC_USE_FIREBASE_EMULATORS -ErrorAction SilentlyContinue

npm run build
```

The static export is generated in `out/`.

Confirm required Firebase web variables are available to the build. `.env.local` is normally loaded by Next.js.

## 9. Deploy production

Deploy Hosting and, only if intended, rules/functions:

```powershell
firebase deploy --only hosting
```

Deploy rules:

```powershell
firebase deploy --only firestore:rules,storage
```

Deploy Functions:

```powershell
firebase deploy --only functions
```

If local source discovery times out on Windows, set an extended discovery timeout for that PowerShell process:

```powershell
$env:FUNCTIONS_DISCOVERY_TIMEOUT="60"
firebase deploy --only functions
```

The timeout value is in seconds. Remove it after deployment if only needed for troubleshooting:

```powershell
Remove-Item Env:FUNCTIONS_DISCOVERY_TIMEOUT
```

Combined production deployment:

```powershell
firebase deploy
```

Review all deploy targets before using `firebase deploy`, especially Functions and rules.

## 10. Use/test the production app

After Hosting deployment, use the Hosting URL printed by Firebase CLI or find it in Firebase Console under Hosting.

Remove emulator/app-mode variables and restart Next.js before a local production-config smoke test:

```powershell
Remove-Item Env:NEXT_PUBLIC_APP_MODE -ErrorAction SilentlyContinue
Remove-Item Env:NEXT_PUBLIC_USE_FIREBASE_EMULATORS -ErrorAction SilentlyContinue
npm run dev
```

Production Firebase SDK configuration is then used. Emulator variables must not remain set in the shell that runs Next.js or builds the app.

Verify:

- Production Authentication login/sign-out.
- Existing production users and `users/{uid}.role` documents.
- Admin/member route behavior.
- Catalog reads.
- Storage reads/writes and rules.
- `/admin`, refresh/deep links, and static Hosting route behavior.
- Mobile and desktop browsers.
- Rules permission-denied behavior.

Production users and emulator users are separate.

## 11. Rollback/reset

- Re-deploy a previously reviewed rules file:

```powershell
firebase deploy --only firestore:rules,storage
```

- Re-deploy the previous built Hosting artifact requires restoring/checking out the prior `out/` or rebuilding the prior application revision, then running:

```powershell
firebase deploy --only hosting
```

- Emulator reset:

```powershell
Remove-Item -Recurse -Force .\emulator-data
```

Only run this targeted cleanup when emulator state should be deleted.

## 12. Known project caveats

- Emulator state is not production data.
- Emulator and production rules should be reconciled before deployment.
- The local rules mirror the preserved deployed rules unless intentionally changed.
- Preserved rules deny unmatched Firestore collections through catch-all `allow read, write: if false`.
- The Hosting emulator is configured in `firebase.json`, but the commands above use Next.js for emulator app development and production Hosting for deployed static output.
