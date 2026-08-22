"use client";
export const dynamic = "force-dynamic";

import { ProtectedPage } from "@/components/ProtectedPage";

export default function EventsPage() {
  return (
    <ProtectedPage>
      <main className="min-h-screen bg-slate-900 text-white p-6">
        <h1 className="text-xl mb-2">Events</h1>
        <p className="text-sm text-slate-300">This is the Events page. Content will be added later.</p>
      </main>
    </ProtectedPage>
  );
}
