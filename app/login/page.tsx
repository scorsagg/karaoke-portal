"use client";

import React, { useState, useEffect } from "react";
import { signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";

export default function LoginPage() {
  const router = useRouter();
  const { user, signInMock } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const isMockMode = process.env.NEXT_PUBLIC_APP_MODE === "mock";

  useEffect(() => {
    if (user) {
      router.push("/dashboard");
    }
  }, [user, router]);

  const handleEmailLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    try {
      await signInWithEmailAndPassword(auth, email, password);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message || "Login failed");
    }
  };

  const handleGoogleLogin = async () => {
    setError("");
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message || "Google login failed");
    }
  };

  const handleMockLogin = () => {
    signInMock();
    router.push("/dashboard");
  };

  if (isMockMode) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-900 text-white">
        <div className="w-full max-w-md bg-slate-800 p-6 rounded-lg shadow text-center">
          <h1 className="text-2xl font-semibold mb-2">Karaoke Portal</h1>
          <p className="text-sm text-slate-300 mb-5">Local/offline verification mode</p>
          <button
            onClick={handleMockLogin}
            className="w-full bg-emerald-500 hover:bg-emerald-600 text-sm font-medium py-2 rounded"
          >
            Continue in local mode
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-900 text-white">
      <div className="w-full max-w-md bg-slate-800 p-6 rounded-lg shadow">
        <h1 className="text-2xl font-semibold mb-4 text-center">Karaoke Portal Login</h1>

        {error && <p className="text-red-400 mb-3 text-sm">{error}</p>}

        <form onSubmit={handleEmailLogin} className="space-y-3">
          <div>
            <label className="block text-sm mb-1">Email</label>
            <input
              className="w-full px-3 py-2 rounded bg-slate-700 border border-slate-600 text-sm"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-sm mb-1">Password</label>
            <input
              className="w-full px-3 py-2 rounded bg-slate-700 border border-slate-600 text-sm"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="w-full bg-emerald-500 hover:bg-emerald-600 text-sm font-medium py-2 rounded mt-2"
          >
            Login with Email
          </button>
        </form>

        <div className="mt-4">
          <button
            onClick={handleGoogleLogin}
            className="w-full bg-sky-500 hover:bg-sky-600 text-sm font-medium py-2 rounded"
          >
            Continue with Google
          </button>
        </div>
      </div>
    </main>
  );
}
