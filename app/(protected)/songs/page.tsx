"use client";

import { useState, useEffect } from "react";
import { db, storage } from "@/lib/firebase";
import { collection, deleteDoc, doc, onSnapshot, query, orderBy } from "firebase/firestore";
import { deleteObject, ref } from "firebase/storage";
import { useAuth } from "@/components/AuthProvider";

interface Song {
  id: string;
  title: string;
  url: string;
  size?: number;
  type?: string;
  updatedAt?: any;
  storagePath?: string;
}

export default function SongsPage() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const { role } = useAuth();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, "songs"), orderBy("title", "asc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const songsData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Song[];
      setSongs(songsData);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const formatSize = (bytes?: number) => {
    if (!bytes) return "---";
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  };

  const formatDate = (timestamp?: any) => {
    if (!timestamp) return "---";
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };

  const openPlayer = (songUrl: string, title: string) => {
    if (!songUrl) {
      alert("Error: No video link.");
      return;
    }
    window.open(
      `/player?url=${encodeURIComponent(songUrl)}&title=${encodeURIComponent(title)}`,
      "_blank",
      `width=1000,height=650,resizable=yes`
    );
  };

  const handleDelete = async (song: Song) => {
    if (role !== "admin") return;
    if (!window.confirm(`Delete "${song.title}"?`)) return;

    setDeletingId(song.id);
    try {
      if (song.storagePath) {
        await deleteObject(ref(storage, song.storagePath));
      }
      await deleteDoc(doc(db, "songs", song.id));
    } catch (error) {
      console.error("Failed to delete song:", error);
      alert("Failed to delete the song. The current Firebase rules may not allow this operation.");
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) return <div className="p-10 text-center text-slate-500 font-medium">Loading Library...</div>;

  const filteredSongs = songs.filter((s) =>
    s.title?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800 mb-4">Karaoke Library</h1>
        <input
          type="text"
          placeholder="Search tracks..."
          className="px-4 py-2 border border-slate-300 rounded-lg w-full md:w-80 shadow-sm focus:ring-2 focus:ring-blue-500 outline-none"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {/* The helpful hint you liked */}
        <div className="md:hidden bg-blue-50 px-4 py-2 text-[10px] text-blue-600 font-medium border-b border-blue-100 italic">
          ← Swipe table to see Size, Type, and Date →
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[750px] md:min-w-full">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 text-xs md:text-sm">
              <tr>
                {/* 1. Play Column (Icon only, very small) */}
                <th className="px-4 py-3 w-10 text-center"></th>
                {/* 2. Track Title (Now non-clickable for easy copying) */}
                <th className="px-4 md:px-6 py-3 font-semibold">Name</th>
                <th className="px-4 md:px-6 py-3 font-semibold">Size</th>
                <th className="px-4 md:px-6 py-3 font-semibold">Type</th>
                <th className="px-4 md:px-6 py-3 font-semibold">Last modified</th>
                {role === "admin" && <th className="px-4 md:px-6 py-3 font-semibold">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs md:text-sm">
              {filteredSongs.map((song) => (
                <tr key={song.id} className="hover:bg-slate-50 transition-colors">
                  {/* Play Action as first column */}
                  <td className="px-2 py-4 text-center">
                    <button
                      onClick={() => openPlayer(song.url, song.title)}
                      className="text-blue-600 hover:scale-125 transition-transform p-2"
                      title="Play Track"
                    >
                      <span className="text-lg">▶️</span>
                    </button>
                  </td>
                  
                  {/* Name column - Clean text for easy copying */}
                  <td className="px-4 md:px-6 py-4 font-bold text-slate-900 select-text">
                    {song.title}.mp4
                  </td>
                  
                  <td className="px-4 md:px-6 py-4 text-slate-600 whitespace-nowrap">
                    {formatSize(song.size)}
                  </td>
                  <td className="px-4 md:px-6 py-4 text-slate-600 whitespace-nowrap">
                    {song.type || "video/mp4"}
                  </td>
                  <td className="px-4 md:px-6 py-4 text-slate-600 whitespace-nowrap">
                    {formatDate(song.updatedAt)}
                  </td>
                  {role === "admin" && (
                    <td className="px-4 md:px-6 py-4 whitespace-nowrap">
                      <button
                        onClick={() => handleDelete(song)}
                        disabled={deletingId === song.id}
                        className="rounded-md bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                      >
                        {deletingId === song.id ? "Deleting..." : "Delete"}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}