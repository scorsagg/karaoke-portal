import admin from "firebase-admin";

const projectId = process.env.FIREBASE_PROJECT_ID || "karaoke-portal-79edb";
const storageBucket =
  process.env.FIREBASE_STORAGE_BUCKET || `${projectId}.firebasestorage.app`;

delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
delete process.env.FIRESTORE_EMULATOR_HOST;

process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
process.env.STORAGE_EMULATOR_HOST = "http://127.0.0.1:9199";

const app = admin.initializeApp(
  { projectId, storageBucket },
  "emulator-media-reconcile",
);
const firestore = admin.firestore(app);
const bucket = admin.storage(app).bucket(storageBucket);
const [files] = await bucket.getFiles({ prefix: "users/" });

let created = 0;
let preserved = 0;

for (const file of files) {
  const parts = file.name.split("/");
  if (parts.length !== 3 || parts[0] !== "users") continue;

  const [, uid, fileName] = parts;
  const metadataRef = firestore.doc(`users/${uid}/songs/${fileName}`);
  const existing = await metadataRef.get();
  if (existing.exists) {
    preserved += 1;
    continue;
  }

  const [metadata] = await file.getMetadata();
  const userSnapshot = await firestore.doc(`users/${uid}`).get();
  await metadataRef.set({
    title: fileName.replace(/\.mp4$/i, ""),
    storagePath: file.name,
    uid,
    uploadedBy: userSnapshot.data()?.email || null,
    size: Number(metadata.size || 0),
    contentType: metadata.contentType || null,
  });
  created += 1;
}

await app.delete();
console.log(`Created ${created} emulator media metadata documents.`);
console.log(`Preserved ${preserved} existing metadata documents.`);
