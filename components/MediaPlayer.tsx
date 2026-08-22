"use client";

import { useEffect, useState } from "react";

interface MediaPlayerProps {
  url: string | null;
  type: string; // e.g., 'video/mp4' or 'audio/mpeg'
  onClose: () => void;
}

export default function MediaPlayer({ url, type, onClose }: MediaPlayerProps) {
  if (!url) return null;

  const isVideo = type.includes("video");

  return (
    <div className="fixed inset-0 bg-black/90 flex flex-col items-center justify-center z-50 p-4">
      <button 
        onClick={onClose}
        className="absolute top-5 right-5 text-white bg-red-600 px-4 py-2 rounded-full font-bold hover:bg-red-700"
      >
        Close Player
      </button>

      <div className="w-full max-w-4xl aspect-video bg-black rounded-lg overflow-hidden flex items-center justify-center">
        {isVideo ? (
          <video 
            src={url} 
            controls 
            autoPlay 
            className="w-full h-full"
          />
        ) : (
          <div className="text-center">
            <div className="animate-pulse mb-4 text-blue-400">🎵 Playing Audio...</div>
            <audio src={url} controls autoPlay className="w-80" />
          </div>
        )}
      </div>
    </div>
  );
}