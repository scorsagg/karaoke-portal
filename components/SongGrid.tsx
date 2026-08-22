"use client";

import { useEffect, useState } from "react";
import { fetchSongs, getSongUrl } from "@/lib/songService";
import MediaPlayer from "./MediaPlayer"; // Import the new player

export default function SongGrid() {
  const [songs, setSongs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // State for the current playing song
  const [activeMedia, setActiveMedia] = useState<{url: string, type: string} | null>(null);

  useEffect(() => {
    const loadSongs = async () => {
      const data = await fetchSongs();
      setSongs(data);
      setLoading(false);
    };
    loadSongs();
  }, []);

  const handlePlay = async (storagePath: string, type: string) => {
    const url = await getSongUrl(storagePath);
    if (url) {
      setActiveMedia({ url, type });
    }
  };

  if (loading) return <p className="p-8 text-center text-gray-400">Loading Karaoke Library...</p>;

  return (
    <div className="p-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {songs.map((song) => (
          <div key={song.id} className="bg-gray-800 text-white rounded-xl p-5 border border-gray-700 hover:border-blue-500 transition shadow-lg">
            <h3 className="font-bold text-xl mb-1 truncate">{song.title}</h3>
            <span className="text-xs uppercase bg-gray-700 px-2 py-1 rounded text-gray-300">
              {song.type?.split('/')[1] || 'Media'}
            </span>
            <button 
              onClick={() => handlePlay(song.storagePath, song.type)}
              className="w-full mt-4 bg-blue-600 py-3 rounded-lg font-semibold hover:bg-blue-500 transition flex items-center justify-center gap-2"
            >
              ▶ Start Karaoke
            </button>
          </div>
        ))}
      </div>

      {/* The Player overlay */}
      <MediaPlayer 
        url={activeMedia?.url || null} 
        type={activeMedia?.type || ""} 
        onClose={() => setActiveMedia(null)} 
      />
    </div>
  );
}