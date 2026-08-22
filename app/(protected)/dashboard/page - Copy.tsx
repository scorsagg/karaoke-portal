"use client";

import { useState, useEffect } from "react";
import { db, auth } from "@/lib/firebase";
import Link from "next/link";
import { collection, addDoc, query, onSnapshot, orderBy, serverTimestamp } from "firebase/firestore";

interface Feature {
  id: string;
  text: string;
  status: "pending" | "completed";
}

export default function DashboardPage() {
  const [request, setRequest] = useState("");
  const [features, setFeatures] = useState<Feature[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const q = query(collection(db, "features"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Feature[];
      setFeatures(list);
    });
    return () => unsubscribe();
  }, []);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!request.trim() || !auth.currentUser) return;
    setSubmitting(true);
    try {
      await addDoc(collection(db, "features"), {
        text: request,
        status: "pending",
        userEmail: auth.currentUser.email,
        createdAt: serverTimestamp(),
      });
      setRequest("");
    } catch (error) {
      console.error(error);
    } finally {
      setSubmitting(false);
    }
  };

  const addedFeatures = features.filter(f => f.status === "completed");
  const upcomingFeatures = features.filter(f => f.status === "pending");

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 text-slate-900">
      <div className="max-w-6xl mx-auto">
        
        <header className="mb-10 text-center md:text-left">
          <h1 className="text-4xl font-extrabold text-blue-800 tracking-tight">Welcome to PFC Karaoke!</h1>
          <p className="text-slate-500 text-lg mt-2 font-medium">Your personalized singing portal is now live.</p>
        </header>

        <div className="grid lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-2 space-y-6">
            
            {/* Call to Action for Media Uploads */}
            <section className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-2xl p-6 text-white shadow-xl shadow-blue-200">
              <h2 className="text-xl font-bold mb-2">Check out the Media Page!</h2>
              <p className="text-blue-100 mb-4 opacity-90">
                Host your own MP4s in the cloud and see what your friends have shared.
              </p>
              <Link href="/media" className="inline-block bg-white text-blue-700 font-bold px-6 py-2 rounded-full hover:bg-blue-50 transition-colors shadow-md">
                View & Upload Songs →
              </Link>
            </section>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                <h3 className="font-bold text-green-600 mb-4 flex items-center gap-2"><span>✅</span> Recently Added</h3>
                <ul className="space-y-3">
                  <li className="text-sm font-medium text-slate-700 flex items-start gap-2">
                    <span className="text-green-500">•</span> Cloud Media Hosting & Sharing
                  </li>
                  {addedFeatures.map(f => (
                    <li key={f.id} className="text-sm text-slate-600 flex items-start gap-2"><span className="text-green-500">•</span> {f.text}</li>
                  ))}
                </ul>
              </div>

              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                <h3 className="font-bold text-blue-600 mb-4 flex items-center gap-2"><span>🚀</span> Coming Soon</h3>
                <ul className="space-y-3">
                  <li className="text-sm text-slate-500 flex items-start gap-2 italic"><span className="text-blue-400">•</span> Playlist creation</li>
                  {upcomingFeatures.map(f => (
                    <li key={f.id} className="text-sm text-slate-600 flex items-start gap-2"><span className="text-blue-400">•</span> {f.text}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Feature Request Sidebar */}
          <aside className="bg-white p-6 rounded-2xl shadow-md border border-slate-200 sticky top-8">
            <h3 className="text-lg font-bold mb-1">My Feature Requests</h3>
            <p className="text-xs text-slate-400 mb-6">Have an idea to make PFC Karaoke better? Let me know below!</p>
            <form onSubmit={handleSubmitRequest} className="space-y-4">
              <textarea
                value={request}
                onChange={(e) => setRequest(e.target.value)}
                placeholder="Ex: Add a recording feature..."
                className="w-full p-4 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all h-40 resize-none"
                required
              />
              <button type="submit" disabled={submitting} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-md transition-all active:scale-[0.98] disabled:bg-slate-300">
                {submitting ? "Sending..." : "Submit Request"}
              </button>
            </form>
          </aside>
        </div>
      </div>
    </div>
  );
}