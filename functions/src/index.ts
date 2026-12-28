import * as functions from "firebase-functions/v1";
import * as admin from "firebase-admin";
import ytdl from "@distube/ytdl-core";

admin.initializeApp();

export const adminDeleteMedia = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Sign in required.");
    }

    const callerRole = await admin.firestore()
        .collection("users")
        .doc(context.auth.uid)
        .get();
    if (!callerRole.exists || callerRole.data()?.role !== "admin") {
        throw new functions.https.HttpsError("permission-denied", "Admin access required.");
    }

    const uid = typeof data.uid === "string" ? data.uid.trim() : "";
    const fileName = typeof data.fileName === "string" ? data.fileName.trim() : "";
    const deleteFolder = data.deleteFolder === true;
    if (!uid || uid.includes("/") || (!deleteFolder && !fileName) || (!deleteFolder && fileName.includes("/"))) {
        throw new functions.https.HttpsError("invalid-argument", "Invalid delete request.");
    }

    const bucket = admin.storage().bucket();
    if (deleteFolder) {
        const [files] = await bucket.getFiles({ prefix: `users/${uid}/` });
        await Promise.all(files.map((file) => file.delete().catch((error: any) => {
            if (error?.code !== 404) throw error;
        })));

        const metadata = await admin.firestore()
            .collection("users")
            .doc(uid)
            .collection("songs")
            .listDocuments();
        await Promise.all(metadata.map((document) => document.delete()));
        return { deleted: "folder", uid };
    }

    await bucket.file(`users/${uid}/${fileName}`).delete().catch((error: any) => {
        if (error?.code !== 404) throw error;
    });
    await admin.firestore()
        .collection("users")
        .doc(uid)
        .collection("songs")
        .doc(fileName)
        .delete();
    return { deleted: "file", uid, fileName };
});

export const processVideo = functions.runWith({
    timeoutSeconds: 300,
    memory: "1GB",
    maxInstances: 10
}).https.onRequest(async (req, res) => {
    // Enable CORS
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
        res.status(204).send("");
        return;
    }

    try {
        console.log("[Cloud Function] Request received");
        const { videoUrl, uid, email } = req.body;

        if (!videoUrl || !uid) {
            console.error("[Cloud Function] Missing required fields");
            res.status(400).json({ error: "Missing required fields" });
            return;
        }

        if (!ytdl.validateURL(videoUrl)) {
            console.error("[Cloud Function] Invalid YouTube URL");
            res.status(400).json({ error: "Invalid YouTube URL" });
            return;
        }

        console.log("[Cloud Function] Fetching video info...");
        let info;
        try {
            info = await ytdl.getInfo(videoUrl, {
                requestOptions: {
                    headers: {
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
                    }
                }
            });
        } catch (infoError: any) {
            console.error("[Cloud Function] Failed to get video info:", infoError.message);
            res.status(400).json({ 
                error: `Cannot access video: ${infoError.message}. Try a different video or download it manually.`
            });
            return;
        }

        const cleanTitle = info.videoDetails.title.replace(/[^\w\s]/gi, "") + ".mp4";
        console.log("[Cloud Function] Video title:", cleanTitle);

        // Check if formats are available
        const formats = ytdl.filterFormats(info.formats, "audioandvideo");
        if (!formats || formats.length === 0) {
            console.error("[Cloud Function] No playable formats found");
            res.status(400).json({ 
                error: "No playable video formats available. The video may be age-restricted or region-locked."
            });
            return;
        }

        console.log("[Cloud Function] Downloading video...");
        const bucket = admin.storage().bucket();
        const destinationFile = bucket.file(`users/${uid}/${cleanTitle}`);

        const firebaseWriteStream = destinationFile.createWriteStream({
            metadata: { contentType: "video/mp4" },
        });

        const downloadStream = ytdl(videoUrl, {
            filter: "audioandvideo",
            quality: "highest",
            requestOptions: {
                headers: {
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
                }
            }
        });

        await new Promise<void>((resolve, reject) => {
            downloadStream.pipe(firebaseWriteStream);
            firebaseWriteStream.on("finish", () => {
                console.log("[Cloud Function] Upload finished");
                resolve();
            });
            firebaseWriteStream.on("error", (err) => {
                console.error("[Cloud Function] Write stream error:", err);
                reject(err);
            });
            downloadStream.on("error", (err) => {
                console.error("[Cloud Function] Download stream error:", err);
                reject(err);
            });
        });

        console.log("[Cloud Function] Generating signed URL...");
        const [publicUrl] = await destinationFile.getSignedUrl({
            action: "read",
            expires: "01-01-2050",
        });

        console.log("[Cloud Function] Saving to Firestore...");
        await admin.firestore().collection("user_uploads").add({
            title: cleanTitle.replace(".mp4", ""),
            url: publicUrl,
            uid: uid,
            uploadedBy: email,
            size: 0,
            duration: info.videoDetails.lengthSeconds || 0,
            uploadedAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        console.log("[Cloud Function] Success");
        res.json({ success: true, fileName: cleanTitle });

    } catch (error: any) {
        console.error("[Cloud Function] Error:", error.message);
        res.status(500).json({ 
            error: error.message || "Failed to process video"
        });
    }
});