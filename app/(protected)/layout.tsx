"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useRouter } from "next/navigation";

import Sidebar from "@/components/Sidebar";
import MobileSidebar from "@/components/MobileSidebar";
import MobileNav from "@/components/MobileNav";
import HeaderLogout from "@/components/HeaderLogout";

export const dynamic = "force-dynamic";

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { user, loading } = useAuth();
  const router = useRouter();

  // ⭐ THIS IS THE MISSING PART ⭐
  useEffect(() => {
    // ONLY redirect if we are 100% sure the loading is done 
    // AND there is definitely no user.
    if (loading === false && user === null) {
      console.log("No user found, redirecting to login...");
      router.push("/login");
    }
  }, [loading, user, router]);

  // Prevent "Flash of Content" or early redirects
  // IMPORTANT: While loading is true, we must show a loading screen 
  // to prevent the "No User" logic from running prematurely.
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="text-center">
          <p className="text-slate-600 font-medium animate-pulse">Verifying Session...</p>
        </div>
      </div>
    );
  }

  // If no user yet, don't render the sidebar/children yet
  if (!user) return null;
  if (loading) return <p className="p-4">Loading...</p>;

  return (
    <div className="min-h-screen flex flex-col bg-slate-100">

      {/* HEADER */}
      <header className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-slate-100 via-slate-200 to-slate-300 border-b border-slate-400 shadow-md">

        {/* Mobile Hamburger */}
        <button
          className="lg:hidden text-slate-800"
          onClick={() => setMobileMenuOpen(true)}
        >
          ☰
        </button>

        {/* Title */}
        <h1 className="text-xl font-semibold text-slate-800">Karaoke Portal</h1>

        {/* Logout */}
        <HeaderLogout />
      </header>

      {/* MAIN */}
      <div className="flex flex-1">

        {/* Desktop Sidebar */}
        <div className="hidden lg:block">
          <Sidebar />
        </div>

        {/* Page Content */}
        <main className="flex-1 h-[calc(100vh-64px)] overflow-y-auto p-4">
          {children}
        </main>

      </div>

      {/* Mobile Sidebar Drawer */}
      <MobileSidebar open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />

      {/* Mobile Bottom Navigation */}
      <MobileNav />
    </div>
  );
}
