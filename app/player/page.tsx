"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function PlayerContent() {
  const searchParams = useSearchParams();
  const url = searchParams.get("url");
  const title = searchParams.get("title");

  if (!url || url === "undefined") {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-900 text-white">
        <p>Error: Song link missing. Please close this and try again.</p>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen bg-black flex flex-col overflow-hidden">
      {/* Mini Top Bar */}
      <div className="p-2 bg-slate-900/50 text-white text-xs flex justify-between items-center">
        <span>Now Playing: {title}</span>
        <button onClick={() => window.close()} className="hover:text-red-400">Close ✕</button>
      </div>

      {/* Video - Set to fill available space without overflow */}
      <div className="flex-1 flex items-center justify-center bg-black">
        <video 
          controls 
          autoPlay 
          className="max-w-full max-h-full h-auto w-auto shadow-2xl"
        >
          <source src={url} type="video/mp4" />
          Your browser does not support the video tag.
        </video>
      </div>
    </div>
  );
}

// Next.js requires Suspense when using useSearchParams in static builds
export default function PlayerPage() {
  return (
    <Suspense fallback={<div className="bg-black h-screen w-screen" />}>
      <PlayerContent />
    </Suspense>
  );
}