# Authentication and Roles Acceptance Checklist

## Role authority

- `users/{uid}.role` is the application and rules authority.
- Supported roles are `member` and `admin`.
- Firebase Auth custom attributes may be used by integrations only if the application explicitly defines and enforces the same policy; they are not the role source used by the current UI/rules.

## Emulator cases

Run Auth, Firestore, and Storage emulators, then verify:

1. A signed-out user is redirected from protected routes to `/login`.
2. A member can sign in and access member routes.
3. A member cannot open `/admin`.
4. An admin can open `/admin`.
5. A member can create/update their own profile but cannot change their role.
6. A member cannot create or update their own profile with an `admin` role.
7. An admin cannot gain access that rules do not grant solely by hiding a UI control.
8. Owner-only Storage writes reject another authenticated user's UID path.
9. Authenticated reads and owner writes behave according to `storage.rules`.
10. Firestore denied cases fail with `permission-denied` rather than being masked by generic UI errors.

For repeatable emulator data, use a seed/export workflow. Emulator Auth, Firestore, and Storage state is not guaranteed to survive restarts unless cleanly exported or seeded.

## Production cases

Before sign-off:

1. Confirm Firebase CLI is targeting `karaoke-portal-79edb`.
2. Confirm production Hosting does not connect to emulator hosts or Auth, Firestore, Storage, or Functions emulator ports.
3. Verify email/password and Google sign-in.
4. Verify sign-out and session refresh/deep links.
5. Verify member and admin `users/{uid}.role` documents.
6. Verify protected-route and rules behavior for unauthenticated, member, and admin users.
7. Verify cross-user media operations and privileged deletion against the deployed rules/backend policy.
8. Verify a clean production build and Hosting deployment, then hard-refresh or use a cache-bypass request.

## Sign-off

Authentication and role work is complete only when emulator denied cases and production rules behavior agree, and no access decision depends only on hiding a route or button.
