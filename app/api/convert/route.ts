import { NextResponse } from "next/server";
import { adminStorage, adminDb } from "@/lib/firebase-admin";
import { exec } from "child_process";
import { promisify } from "util";
import * as fs from "fs";
import * as path from "path";

const execAsync = promisify(exec);

export async function POST(request: Request) {
  let tempFilePath: string | null = null;
  
  try {
    console.log("[Convert API] Request received");
    const { videoUrl, uid, email } = await request.json();
    console.log("[Convert API] Params:", { videoUrl: videoUrl?.substring(0, 50), uid, email });

    if (!videoUrl || !uid) {
      console.error("[Convert API] Missing required fields");
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Create temp directory for downloads
    const tempDir = path.join(process.cwd(), ".temp-downloads");
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    // Download video using yt-dlp
    console.log("[Convert API] Starting yt-dlp download...");
    const pythonScript = path.join(process.cwd(), "scripts", "download_video.py");
    
    try {
      const { stdout, stderr } = await execAsync(
        `python "${pythonScript}" "${videoUrl}" "${uid}" "${email}" "${tempDir}"`,
        { timeout: 300000, maxBuffer: 50 * 1024 * 1024 }
      );
      
      console.log("[Convert API] yt-dlp stderr:", stderr);
      console.log("[Convert API] yt-dlp stdout:", stdout);
      
      let downloadResult;
      try {
        // Find the JSON line (starts with {)
        const lines = stdout.trim().split('\n');
        const jsonLine = lines.find(line => line.trim().startsWith('{'));
        
        if (!jsonLine) {
          throw new Error(`No JSON found in output: ${stdout}`);
        }
        
        downloadResult = JSON.parse(jsonLine);
      } catch (parseError) {
        console.error("[Convert API] Failed to parse JSON:", parseError);
        throw new Error(`Invalid response from yt-dlp: ${stdout}`);
      }

      if (!downloadResult.success) {
        throw new Error(`Download failed: ${downloadResult.error}`);
      }

      tempFilePath = downloadResult.filepath;
      console.log("[Convert API] Video downloaded:", tempFilePath);

      // Check if file exists
      if (!tempFilePath || !fs.existsSync(tempFilePath)) {
        throw new Error(`Downloaded file not found: ${tempFilePath}`);
      }

      const fileSize = fs.statSync(tempFilePath).size;
      console.log("[Convert API] File size:", fileSize, "bytes");

      // Upload to Firebase Storage
      console.log("[Convert API] Uploading to Firebase Storage...");
      const bucket = adminStorage.bucket();
      const fileName = path.basename(tempFilePath);
      const destination = `users/${uid}/${fileName}`;
      
      await bucket.upload(tempFilePath, {
        destination: destination,
        metadata: {
          contentType: "video/mp4",
        },
      });
      console.log("[Convert API] File uploaded to Firebase");

      // Generate signed URL
      console.log("[Convert API] Generating signed URL...");
      const file = bucket.file(destination);
      const [publicUrl] = await file.getSignedUrl({
        action: "read",
        expires: "01-01-2050",
      });
      console.log("[Convert API] Signed URL generated");

      // Save to Firestore
      console.log("[Convert API] Saving to Firestore...");
      await adminDb.collection("user_uploads").add({
        title: downloadResult.title || fileName.replace(".mp4", ""),
        url: publicUrl,
        uid: uid,
        uploadedBy: email,
        size: fileSize,
        duration: downloadResult.duration || 0,
        uploadedAt: new Date(),
      });
      console.log("[Convert API] Firestore record created");

      const response = { success: true, fileName: fileName };
      console.log("[Convert API] Success:", response);
      return NextResponse.json(response);

    } catch (execError: any) {
      console.error("[Convert API] yt-dlp execution error:", execError.message);
      console.error("[Convert API] yt-dlp stderr:", execError.stderr);
      throw new Error(`Failed to download video: ${execError.message}`);
    }

  } catch (error: any) {
    console.error("[Convert API] Error:", error);
    console.error("[Convert API] Error message:", error.message);
    console.error("[Convert API] Error stack:", error.stack);
    return NextResponse.json({ error: error.message || "Failed to process video link" }, { status: 500 });
  } finally {
    // Clean up temp file
    if (tempFilePath && fs.existsSync(tempFilePath)) {
      try {
        fs.unlinkSync(tempFilePath);
        console.log("[Convert API] Temp file cleaned up");
      } catch (err) {
        console.error("[Convert API] Failed to clean up temp file:", err);
      }
    }
  }
}