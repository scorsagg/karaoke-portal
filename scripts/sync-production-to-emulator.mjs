import admin from "firebase-admin";

const projectId = process.env.FIREBASE_PROJECT_ID || "karaoke-portal-79edb";
const authEmulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";
const firestoreEmulatorHost = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
const stagingPassword = process.env.STAGING_USER_PASSWORD;

if (!stagingPassword) {
  throw new Error("Set STAGING_USER_PASSWORD before syncing users.");
}

// Production clients must not inherit emulator environment variables.
delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
delete process.env.FIRESTORE_EMULATOR_HOST;

const productionApp = admin.initializeApp(
  {
    credential: admin.credential.applicationDefault(),
    projectId,
  },
  "production",
);

const productionAuth = admin.auth(productionApp);
const productionFirestore = admin.firestore(productionApp);

process.env.FIREBASE_AUTH_EMULATOR_HOST = authEmulatorHost;
process.env.FIRESTORE_EMULATOR_HOST = firestoreEmulatorHost;

const emulatorApp = admin.initializeApp({ projectId }, "emulator");
const emulatorAuth = admin.auth(emulatorApp);
const emulatorFirestore = admin.firestore(emulatorApp);

async function clearEmulator() {
  const authResponse = await fetch(
    `http://${authEmulatorHost}/emulator/v1/projects/${projectId}/accounts`,
    { method: "DELETE" },
  );
  if (!authResponse.ok) {
    throw new Error(`Could not clear emulator Auth (${authResponse.status}).`);
  }

  const firestoreResponse = await fetch(
    `http://${firestoreEmulatorHost}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    { method: "DELETE" },
  );
  if (!firestoreResponse.ok) {
    throw new Error(`Could not clear emulator Firestore (${firestoreResponse.status}).`);
  }
}

async function syncAuth() {
  let pageToken;
  let copied = 0;

  do {
    const result = await productionAuth.listUsers(1000, pageToken);

    for (const user of result.users) {
      await emulatorAuth.createUser({
        uid: user.uid,
        email: user.email,
        phoneNumber: user.phoneNumber,
        emailVerified: user.emailVerified,
        displayName: user.displayName,
        photoURL: user.photoURL,
        disabled: user.disabled,
        password: stagingPassword,
      });

      if (user.customClaims && Object.keys(user.customClaims).length > 0) {
        await emulatorAuth.setCustomUserClaims(user.uid, user.customClaims);
      }
      copied += 1;
    }

    pageToken = result.pageToken;
  } while (pageToken);

  console.log(`Synced ${copied} production Auth accounts.`);
}

async function collectDocuments(collection, documents = []) {
  for (const document of await collection.listDocuments()) {
    const snapshot = await document.get();
    if (snapshot.exists) {
      documents.push({ path: document.path, data: snapshot.data() });
    }

    for (const subcollection of await document.listCollections()) {
      await collectDocuments(subcollection, documents);
    }
  }
  return documents;
}

async function syncFirestore() {
  const documents = [];
  for (const collection of await productionFirestore.listCollections()) {
    await collectDocuments(collection, documents);
  }

  for (let index = 0; index < documents.length; index += 500) {
    const batch = emulatorFirestore.batch();
    for (const document of documents.slice(index, index + 500)) {
      batch.set(emulatorFirestore.doc(document.path), document.data);
    }
    await batch.commit();
  }

  console.log(`Synced ${documents.length} Firestore documents.`);
}

await clearEmulator();
await syncAuth();
await syncFirestore();
