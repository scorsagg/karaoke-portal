# Karaoke Portal Manager

A separate, local-only operations console for the neighboring Karaoke Portal repository.

## Start

From the repository root:

```powershell
cd "D:\Srikanth\Academics\Python\Karaoke Portal - All device compatible\Karaoke-Portal-Manager"
node server.js
```

Open `http://127.0.0.1:3100`.

The console uses Node.js built-ins only; it has no npm dependencies. It can be removed independently by deleting the `Karaoke-Portal-Manager` folder.

## Scope

- The console is bound to `127.0.0.1`.
- It runs an allowlisted set of repository commands, not arbitrary shell input.
- Production deployment actions require confirmation in the UI.
- Firebase login opens an interactive terminal so browser/CLI sign-in remains usable.
- Emulator and app processes are tracked while the console is running.
- Emulator startup includes Auth, Firestore, Storage, and Functions.
- The **Open Local App** action opens the login page for a running mock, emulator, or production-configured Next.js process and detects the Next.js port from process output.
- Console processes, logs, and actions do not modify the Karaoke Portal application source.

## Process behavior

Stop actions attempt to stop the tracked process and its descendant processes specifically. Process state is in memory and is reset if the console is stopped/restarted.

## Important boundaries

Billing, IAM, enabled APIs, quotas, Firestore/Storage data entry, and detailed security-policy decisions are not replaced by this console; links open them in their official consoles.

## Node.js version

Use Node 22 as the project standard. The Next.js application and Firebase Functions should be tested with the Node 22 toolchain; `functions/package.json` declares Node 22.

If the machine has Node 24 as the active/system Node and Firebase CLI actions crash with a Windows libuv assertion such as `UV_HANDLE_CLOSING`, switch the shell to Node 22:

```powershell
fnm use 22.24.0
node --version
firebase --version
firebase use karaoke-portal-79edb
```

If `fnm` is not active in the current shell, initialize it according to your fnm installation or open a shell where fnm's environment has been applied. The project-selection action in this console attempts to run Firebase CLI through installed fnm Node 22.

