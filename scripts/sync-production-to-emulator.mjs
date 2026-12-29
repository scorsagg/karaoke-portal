import admin from "firebase-admin";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const projectId = process.env.FIREBASE_PROJECT_ID || "karaoke-portal-79edb";
const authEmulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";
const firestoreEmulatorHost = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
const storageEmulatorHost = process.env.FIREBASE_STORAGE_EMULATOR_HOST || "127.0.0.1:9199";
const storageBucket = process.env.FIREBASE_STORAGE_BUCKET || `${projectId}.firebasestorage.app`;
const stagingPassword = process.env.STAGING_USER_PASSWORD;

if (!stagingPassword) {
  throw new Error("Set STAGING_USER_PASSWORD before syncing users.");
}

delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
delete process.env.FIRESTORE_EMULATOR_HOST;
delete process.env.STORAGE_EMULATOR_HOST;

const productionApp = admin.initializeApp(
  {
    credential: admin.credential.applicationDefault(),
    projectId,
    storageBucket,
  },
  "production",
);

const productionAuth = admin.auth(productionApp);
const productionFirestore = admin.firestore(productionApp);
const productionStorage = admin.storage(productionApp).bucket(storageBucket);

async function collectProductionAuth() {
  const users = [];
  let pageToken;

  do {
    const result = await productionAuth.listUsers(1000, pageToken);
    users.push(...result.users);
    pageToken = result.pageToken;
  } while (pageToken);

  return users;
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

const productionUsers = await collectProductionAuth();
const documents = [];
for (const collection of await productionFirestore.listCollections()) {
  await collectDocuments(collection, documents);
}

const tempDirectory = await mkdtemp(path.join(os.tmpdir(), "karaoke-storage-sync-"));
const [productionFiles] = await productionStorage.getFiles({ prefix: "users/" });
const storageCopies = [];

for (const productionFile of productionFiles) {
  if (!productionFile.name) continue;
  const destination = path.join(tempDirectory, productionFile.name);
  await mkdir(path.dirname(destination), { recursive: true });
  await productionFile.download({ destination });
  const [metadata] = await productionFile.getMetadata();
  storageCopies.push({
    localPath: destination,
    objectName: productionFile.name,
    contentType: metadata.contentType,
    size: Number(metadata.size || 0),
  });
}

process.env.FIREBASE_AUTH_EMULATOR_HOST = authEmulatorHost;
process.env.FIRESTORE_EMULATOR_HOST = firestoreEmulatorHost;
process.env.STORAGE_EMULATOR_HOST = `http://${storageEmulatorHost}`;

const emulatorApp = admin.initializeApp(
  { projectId, storageBucket },
  "emulator",
);
const emulatorAuth = admin.auth(emulatorApp);
const emulatorFirestore = admin.firestore(emulatorApp);
const emulatorStorage = admin.storage(emulatorApp).bucket(storageBucket);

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

for (const user of productionUsers) {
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
}

for (let index = 0; index < documents.length; index += 500) {
  const batch = emulatorFirestore.batch();
  for (const document of documents.slice(index, index + 500)) {
    batch.set(emulatorFirestore.doc(document.path), document.data);
  }
  await batch.commit();
}

const [emulatorFiles] = await emulatorStorage.getFiles();
await Promise.all(
  emulatorFiles.map((emulatorFile) =>
    emulatorFile.delete({ ignoreNotFound: true }),
  ),
);

for (const storageCopy of storageCopies) {
  await emulatorStorage.upload(storageCopy.localPath, {
    destination: storageCopy.objectName,
    metadata: storageCopy.contentType
      ? { contentType: storageCopy.contentType }
      : undefined,
  });

  const [, uid, ...fileParts] = storageCopy.objectName.split("/");
  const fileName = fileParts.join("/");
  if (!uid || !fileName) continue;

  const userSnapshot = await emulatorFirestore.doc(`users/${uid}`).get();
  await emulatorFirestore
    .doc(`users/${uid}/songs/${fileName}`)
    .set({
      title: fileName.replace(/\.mp4$/i, ""),
      storagePath: storageCopy.objectName,
      uid,
      uploadedBy:
        userSnapshot.data()?.email || null,
      size: storageCopy.size,
      contentType: storageCopy.contentType || null,
    });
}

await rm(tempDirectory, { recursive: true, force: true });

console.log(`Synced ${productionUsers.length} production Auth accounts.`);
console.log(`Synced ${documents.length} Firestore documents.`);
console.log(`Synced ${storageCopies.length} Storage objects.`);
