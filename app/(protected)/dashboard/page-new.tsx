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
    <div className="min-h-screen bg-[#F8FAFC] p-4 md:p-10 text-slate-900">
      <div className="max-w-6xl mx-auto">
        
        {/* Cleaner Header */}
        <header className="mb-12">
          <h1 className="text-3xl font-semibold text-slate-800 tracking-tight">Dashboard</h1>
          <p className="text-slate-500 mt-1">Welcome back, {auth.currentUser?.email?.split('@')[0] || 'Singer'}.</p>
        </header>

        <div className="grid lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-2 space-y-8">
            
            {/* Mellowed Hero Section */}
            <section className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
              <div className="max-w-md">
                <h2 className="text-2xl font-bold text-slate-900 mb-3">Welcome to PFC Karaoke</h2>
                <p className="text-slate-600 mb-6 leading-relaxed">
                  Your personalized singing portal is now live. Host your own MP4s in the cloud and see what your friends have shared.
                </p>
                <Link href="/media" className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-xl text-white bg-slate-900 hover:bg-slate-800 transition-all shadow-sm">
                  Go to Media Library
                </Link>
              </div>
            </section>

            <div className="grid md:grid-cols-2 gap-8">
              {/* Refined Content Cards */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                  Recently Added
                </h3>
                <ul className="space-y-4">
                  <li className="text-sm font-medium text-slate-700 flex items-center gap-3">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                    Cloud Media Hosting & Sharing
                  </li>
                  {addedFeatures.map(f => (
                    <li key={f.id} className="text-sm text-slate-700 flex items-center gap-3">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                      {f.text}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                  Coming Soon
                </h3>
                <ul className="space-y-4">
                  <li className="text-sm text-slate-500 flex items-center gap-3 italic">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-300"></span>
                    Playlist creation
                  </li>
                  {upcomingFeatures.map(f => (
                    <li key={f.id} className="text-sm text-slate-500 flex items-center gap-3 italic">
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-300"></span>
                      {f.text}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Minimalist Sidebar */}
          <aside className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm sticky top-8">
            <h3 className="text-lg font-semibold text-slate-800 mb-2">Request a Feature</h3>
            <p className="text-sm text-slate-500 mb-6">Help us improve the portal with your ideas.</p>
            <form onSubmit={handleSubmitRequest} className="space-y-4">
              <textarea
                value={request}
                onChange={(e) => setRequest(e.target.value)}
                placeholder="What should we add next?"
                className="w-full p-4 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:ring-1 focus:ring-slate-400 focus:bg-white outline-none transition-all h-32 resize-none"
                required
              />
              <button 
                type="submit" 
                disabled={submitting} 
                className="w-full bg-white border border-slate-200 text-slate-800 font-semibold py-3 rounded-xl hover:bg-slate-50 transition-all active:scale-[0.98] disabled:text-slate-400 shadow-sm"
              >
                {submitting ? "Sending..." : "Submit Idea"}
              </button>
            </form>
          </aside>
        </div>
      </div>
    </div>
  );
}