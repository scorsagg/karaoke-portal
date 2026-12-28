# Karaoke Portal repository instructions

## Project shape

- This is a Next.js 14.2.3 / React 18 application with a static export for Firebase Hosting.
- Use Node 22, matching `package.json` and project conventions.
- Firebase client integration is in `lib/firebase.ts`; authentication and role state are provided by `components/AuthProvider.tsx`.
- Protected routes live under `app/(protected)/`; shared navigation is in `components/Sidebar.tsx`, `components/MobileSidebar.tsx`, and `components/MobileNav.tsx`.
- `Karaoke-Portal-Manager/` is a separate local operations console. It is not a runtime dependency of the portal and should not be changed incidentally unless the task targets it.
- `out/` and `.next/` are generated; do not edit or hand-maintain them.

## Commands

From the repository root:

- Install: `npm install`
- Local Next.js development: `npm run dev`
- Production static build: `npm run build`
- Lint: `npm run lint`
- Production-to-emulator sync: `npm run sync:prod-to-emulator`
- Hosting deploy: `firebase deploy --only hosting`
- Deploy rules: `firebase deploy --only firestore:rules,storage`
- Deploy Functions: `firebase deploy --only functions`
- Start Auth, Firestore, and Storage emulators: `firebase emulators:start --only auth,firestore,storage`
- Start/import/export emulator data: `firebase emulators:start --only auth,firestore,storage --import=./emulator-data --export-on-exit=./emulator-data`

There is no established automated test suite in `package.json`. For focused validation, prefer the smallest relevant build/type/lint command and live emulator/Hosting smoke check. State any verification not run.

## Environment and deployment safety

- Do not commit `.env*`; `.gitignore` excludes environment files.
- Never place Firebase Admin credentials or private keys in browser-facing `NEXT_PUBLIC_*` variables or frontend environment files. A browser Firebase API key is not a secret, but Admin credentials are.
- Treat emulator variables as local process configuration. Production builds must explicitly disable `NEXT_PUBLIC_USE_FIREBASE_EMULATORS`; never rely on a developer shell or stale `.env.local` to keep production emulator-free.
- Emulator connections must be gated to local hosts in addition to the emulator environment flag. Production/Hosting domains must use production Firebase endpoints.
- Production builds should clean `.next` and `out`, build, verify obsolete routes/files are absent, and then deploy. Deployment scripts must be location-independent and avoid stale fixed paths.
- Hosting deployment updates frontend files only; `firebase deploy --only functions` or rules deployments do not update Hosting.
- Before deploy, confirm `.firebaserc`/Firebase CLI project selection and intended targets. `firebase deploy` can update more than Hosting.
- Firebase static Hosting output should not have an SPA catch-all rewrite unless the app is intentionally a client-only SPA and that behavior is required. For a static Next export, verify known routes and obsolete routes directly.
- After Hosting deployment, verify the Firebase Hosting URL and any custom domain, and note CDN/browser cache when diagnosing apparent stale releases.

## Firebase and emulator behavior

- Firebase ports are configured in `firebase.json`: Auth 9099, Firestore 8080, Storage 9199, Functions 5001, Hosting 5000.
- Emulator/process changes are not necessarily source changes. State clearly whether a role, account, rule, or data edit was made in production, an emulator, source, or export.
- This app reads authorization roles from `users/{uid}.role` in Firestore, not reliably from Firebase Auth custom attributes alone. When changing roles or diagnosing access, inspect both where relevant and preserve that distinction.
- Emulator auth accounts, Firestore data, and Storage data are not automatically persistent. Prefer clean emulator shutdown/export or a repeatable seed for changes that must survive resets.
- Do not claim emulator persistence/export succeeded unless export artifacts and emulator logs confirm it.
- Avoid forced process-tree kills for emulators when clean export is required; use the clean Emulator Hub/CLI shutdown path.
- For cross-user admin deletion or privileged operations, do not assume direct client SDK calls are sufficient. Inspect Firestore/Storage rules and use an authorized backend/Callable Function when policy requires it.

## Change and removal conventions

- Search source, navigation, documentation, and generated output for route/page traces. "No traces" in working code does not mean rewrite Git history; preserve existing history unless the user explicitly approves history/force-push changes.
- Before removing a route/page, identify navigation, dashboard links, deep links, docs, exports, and deploy caches. Remove the route source and stale generated output relevant to the task.
- Do not describe Functions deployment as a frontend deployment.
- Make only scoped edits; preserve unrelated working-tree changes.
- Run the smallest relevant validation and report warnings/build errors separately.

## Known project cautions

- The project standard is Node 22. A mismatched active Node in PowerShell (especially 24 or fnm activation issues) may cause Firebase CLI/tool failures; verify `node --version` and `npm --version` before diagnosing application code.
- Existing scripts/docs may contain stale fixed workstation paths. Prefer repository-relative or script-location-relative paths and do not assume a `C:\Python\karaoke-portal` path exists.
- Static export behavior and deep links should be verified in Firebase Hosting, not only on Next.js local development.
- Access control must be enforced in Firebase rules/backend policy; hiding a button or route guard is not authorization.
