"use client";

import { useState, useEffect } from "react";
import { storage, auth, db, functions } from "@/lib/firebase";
import { ref, uploadBytesResumable, getDownloadURL, listAll, getMetadata, deleteObject } from "firebase/storage";
import { doc, setDoc, serverTimestamp, getDocs, collection, deleteDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { useAuth } from "@/components/AuthProvider";

interface UserFile {
  name: string;
  size: number;
  type: string;
  updatedAt: string;
  url: string;
}

interface PortalUser {
  uid: string;
  email: string;
}

export default function MediaPage() {
  const { user, role } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [userFiles, setUserFiles] = useState<UserFile[]>([]);
  const [allUsers, setAllUsers] = useState<PortalUser[]>([]);
  const [selectedUserUid, setSelectedUserUid] = useState<string>("");
  const [deletingFile, setDeletingFile] = useState<string | null>(null);
  const [deletingFolder, setDeletingFolder] = useState(false);

  // New states for the Link Conversion feature
  const [videoLink, setVideoLink] = useState("");
  const [converting, setConverting] = useState(false);

  useEffect(() => {
    if (!user) return;
    setSelectedUserUid(user.uid);
    if (role === "admin") {
      fetchAllUsers();
    } else {
      setAllUsers([{ uid: user.uid, email: user.email || "" }]);
    }
  }, [role, user]);

  useEffect(() => {
    if (selectedUserUid) {
      fetchUserFiles(selectedUserUid);
    }
  }, [selectedUserUid]);

  const fetchAllUsers = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, "users"));
      const users = querySnapshot.docs.map(doc => ({
        uid: doc.id,
        email: doc.data().email
      }));
      setAllUsers(users);
    } catch (error) {
      console.error("Error fetching users:", error);
      setAllUsers([]);
    }
  };

  const fetchUserFiles = async (uid: string) => {
    const userFolderRef = ref(storage, `users/${uid}`);
    try {
      const res = await listAll(userFolderRef);
      const fileData = await Promise.all(
        res.items.map(async (item) => {
          const metadata = await getMetadata(item);
          const url = await getDownloadURL(item);
          return {
            name: item.name,
            size: metadata.size,
            type: metadata.contentType || "video/mp4",
            updatedAt: new Date(metadata.updated).toLocaleDateString(),
            url: url
          };
        })
      );
      setUserFiles(fileData);
    } catch (error) {
      setUserFiles([]);
    }
  };

const handleUpload = () => {
  const currentUser = auth.currentUser;
  if (!file || !currentUser) return;
  console.log("Starting upload for file:", file.name, "size:", file.size);
  setUploading(true);

  // Upload to Storage under users/{uid}/{file.name}
  const storageRef = ref(storage, `users/${currentUser.uid}/${file.name}`);
  const uploadTask = uploadBytesResumable(storageRef, file);

  uploadTask.on(
    "state_changed",
    (snapshot) => {
      // Handle progress updates
      console.log("Upload snapshot:", snapshot);
      if (snapshot.totalBytes > 0) {
        const progressPercentage =
          (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        setProgress(progressPercentage);
        console.log(`Upload progress: ${progressPercentage.toFixed(2)}%`);
      } else {
        console.log("Total bytes is 0, skipping progress update");
      }
    },
    (error) => {
      // Handle upload errors
      console.error("Upload error:", error);
      alert(`Upload failed: ${error.message}`);
      setUploading(false);
      setFile(null);
    },
    async () => {
      try {
        // Get download URL after upload
        const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);

        // Save metadata in Firestore under users/{uid}/{file.name}
        const songDocRef = doc(db, "users", currentUser.uid, "songs", file.name);
        await setDoc(songDocRef, {
          title: file.name.replace(".mp4", ""),
          storagePath: `users/${currentUser.uid}/${file.name}`,
          url: downloadURL,
          uid: currentUser.uid,
          uploadedBy: currentUser.email,
          size: file.size,
          uploadedAt: serverTimestamp(),
        });

        setUploading(false);
        setFile(null);

        // Refresh user’s file list
        fetchUserFiles(currentUser.uid);
      } catch (docError: unknown) {
        console.error("Firestore document error:", docError);
        try {
          await deleteObject(uploadTask.snapshot.ref);
        } catch (cleanupError) {
          console.error("Failed to remove orphaned uploaded object:", cleanupError);
        }
        const message = docError instanceof Error ? docError.message : "Unknown error";
        alert(
          `Upload could not be finalized: ${message}. The uploaded object was removed when possible.`
        );
        setUploading(false);
        setFile(null);
      }
    }
  );
};


  // Handler to submit the video URL link to your backend API route
  const handleLinkConversion = async () => {
    if (!videoLink.trim() || !auth.currentUser) return;
    setConverting(true);

    try {
      const isLocalEmulator = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true"
        && typeof window !== "undefined"
        && ["localhost", "127.0.0.1"].includes(window.location.hostname);
      const apiUrl = isLocalEmulator
        ? `http://127.0.0.1:5001/${functions.app.options.projectId}/us-central1/processVideo`
        : "https://us-central1-karaoke-portal-79edb.cloudfunctions.net/processVideo";

      const response = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoUrl: videoLink,
          uid: auth.currentUser.uid,
          email: auth.currentUser.email
        })
      });

      // Check content type
      const contentType = response.headers.get("content-type");
      let data;

      if (!contentType || !contentType.includes("application/json")) {
        const textError = await response.text();
        console.error("[Media Page] Invalid content type. Response:", textError);
        throw new Error(`Server returned invalid response (${response.status}): ${textError.substring(0, 200)}`);
      }

      data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || `Server error (${response.status})`);
      }

      setVideoLink("");
      alert(`Successfully converted and uploaded: ${data.fileName}`);
      fetchUserFiles(auth.currentUser.uid);
    } catch (error: any) {
      console.error("[Media Page] Conversion error:", error);
      const message = error?.message === "Status code: 403"
        ? "YouTube denied the direct video request (HTTP 403). Upload a video file you own or are authorized to use instead."
        : error?.message || "Video conversion failed.";
      alert(`Error: ${message}`);
    } finally {
      setConverting(false);
    }
  };

  const isViewingSelf = auth.currentUser?.uid === selectedUserUid;

  const handleDelete = async (fileName: string) => {
    if (!selectedUserUid) return;
    if (!window.confirm(`Delete "${fileName}"?`)) return;

    setDeletingFile(fileName);
    try {
      if (isViewingSelf) {
        await deleteObject(ref(storage, `users/${selectedUserUid}/${fileName}`));
        await deleteDoc(doc(db, "users", selectedUserUid, "songs", fileName));
      } else {
        if (role !== "admin") return;
        const deleteMedia = httpsCallable(functions, "adminDeleteMedia");
        await deleteMedia({ uid: selectedUserUid, fileName });
      }
      await fetchUserFiles(selectedUserUid);
    } catch (error) {
      console.error("Failed to delete media:", error);
      alert("Failed to delete the media.");
    } finally {
      setDeletingFile(null);
    }
  };

  const handleDeleteFolder = async () => {
    if (!selectedUserUid) return;
    if (!isViewingSelf && role !== "admin") return;
    const folderLabel = allUsers.find((user) => user.uid === selectedUserUid)?.email || selectedUserUid;
    if (!window.confirm(`Delete all media in "${folderLabel}"? This cannot be undone.`)) return;

    setDeletingFolder(true);
    try {
      if (isViewingSelf) {
        const folderRef = ref(storage, `users/${selectedUserUid}`);
        const contents = await listAll(folderRef);
        await Promise.all(contents.items.map((item) => deleteObject(item)));

        const metadataSnapshot = await getDocs(
          collection(db, "users", selectedUserUid, "songs"),
        );
        await Promise.all(
          metadataSnapshot.docs.map((metadataDoc) => deleteDoc(metadataDoc.ref)),
        );
      } else {
        const deleteMedia = httpsCallable(functions, "adminDeleteMedia");
        await deleteMedia({ uid: selectedUserUid, deleteFolder: true });
      }
      await fetchUserFiles(selectedUserUid);
    } catch (error) {
      console.error("Failed to delete media folder:", error);
      alert("Failed to delete the media folder.");
    } finally {
      setDeletingFolder(false);
    }
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <h1 className="text-2xl font-bold text-slate-800">Media Library</h1>

        {/* User Selector Dropdown */}
        <div className="flex items-center gap-3 bg-white p-2 rounded-lg border border-slate-200 shadow-sm">
          <span className="text-sm font-semibold text-slate-500">View Folder:</span>
          <select
            value={selectedUserUid}
            onChange={(e) => setSelectedUserUid(e.target.value)}
            className="text-sm font-bold text-blue-600 outline-none cursor-pointer bg-transparent"
          >
            {!allUsers.some((u) => u.uid === selectedUserUid) && selectedUserUid && (
              <option value={selectedUserUid}>
                {selectedUserUid === auth.currentUser?.uid ? "My Private Folder" : selectedUserUid}
              </option>
            )}
            {allUsers.map(u => (
              <option key={u.uid} value={u.uid}>
                {u.uid === auth.currentUser?.uid ? "My Private Folder" : u.email}
              </option>
            ))}
          </select>
          {(isViewingSelf || role === "admin") && selectedUserUid && (
            <button
              onClick={handleDeleteFolder}
              disabled={deletingFolder}
              className="rounded-md bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
            >
              {deletingFolder ? "Deleting Folder..." : "Delete Folder"}
            </button>
          )}
        </div>
      </div>

      {isViewingSelf && (
        <div className="bg-blue-50 p-6 rounded-xl border border-blue-100 mb-8 grid md:grid-cols-2 gap-6">

          {/* Left Column: Local File Upload */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-blue-700 uppercase tracking-wider">
              Upload Video File
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="file"
                accept="video/mp4"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700"
              />
              <div className="text-xs text-slate-500 mt-1">
                File size: {file ? (file.size / (1024 * 1024)).toFixed(2) : "0.00"} MB
              </div>
              <button
                onClick={handleUpload}
                disabled={!file || uploading}
                className="w-full sm:w-auto bg-blue-600 text-white px-6 py-2 rounded-full font-bold shadow-md transition-all active:scale-95 disabled:bg-slate-300 whitespace-nowrap"
              >
                {uploading ? `Uploading ${Math.round(progress)}%` : "Upload"}
              </button>
            </div>
          </div>

          {/* Right Column: URL Converter Link Input */}
          <div className="border-t md:border-t-0 md:border-l border-blue-200 pt-4 md:pt-0 md:pl-6 space-y-2">
            <label className="block text-xs font-bold text-blue-700 uppercase tracking-wider">
              Convert via Video Link
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={videoLink}
                onChange={(e) => setVideoLink(e.target.value)}
                placeholder="Paste YouTube link here..."
                className="w-full px-4 py-2 text-sm text-slate-900 placeholder:text-slate-400 rounded-full border border-slate-200 bg-white outline-none focus:border-blue-500 transition-all"
              />
              <button
                onClick={handleLinkConversion}
                disabled={converting || !videoLink.trim()}
                className="bg-indigo-600 text-white px-6 py-2 rounded-full font-bold shadow-md transition-all active:scale-95 disabled:bg-slate-300 whitespace-nowrap"
              >
                {converting ? "Converting..." : "Convert"}
              </button>
            </div>
          </div>

        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="md:hidden bg-slate-50 px-4 py-2 text-[10px] text-slate-500 italic border-b">
          ← Swipe for details
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead className="bg-slate-50 border-b text-slate-500 text-sm">
              <tr>
                <th className="px-6 py-3 w-16 text-center">Play</th>
                <th className="px-6 py-3 font-semibold">Name</th>
                <th className="px-6 py-3 font-semibold">Size</th>
                <th className="px-6 py-3 font-semibold">Uploaded</th>
                {(isViewingSelf || role === "admin") && <th className="px-6 py-3 font-semibold">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {userFiles.length > 0 ? userFiles.map((f, i) => (
                <tr key={i} className="hover:bg-slate-50 transition-colors group">
                  <td className="px-4 py-4 text-center">
                    <button
                      onClick={() => window.open(`/player?url=${encodeURIComponent(f.url)}&title=${encodeURIComponent(f.name)}`, "_blank", "width=1000,height=650")}
                      className="cursor-pointer hover:scale-125 transition-transform inline-block p-1"
                    >
                      <span className="pointer-events-none text-xl">▶️</span>
                    </button>
                  </td>
                  <td className="px-6 py-4 font-bold text-slate-900 select-all">{f.name}</td>
                  <td className="px-6 py-4 text-slate-600">{(f.size / (1024 * 1024)).toFixed(2)} MB</td>
                  <td className="px-6 py-4 text-slate-600">{f.updatedAt}</td>
                  {(isViewingSelf || role === "admin") && (
                    <td className="px-6 py-4">
                      <button
                        onClick={() => handleDelete(f.name)}
                        disabled={deletingFile === f.name}
                        className="rounded-md bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                      >
                        {deletingFile === f.name ? "Deleting..." : "Delete"}
                      </button>
                    </td>
                  )}
                </tr>
              )) : (
                <tr><td colSpan={isViewingSelf || role === "admin" ? 5 : 4} className="p-10 text-center text-slate-400">No uploads found in this folder.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}