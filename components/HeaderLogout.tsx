"use client";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";

export default function HeaderLogout() {
  const { signOutMock } = useAuth();
  const isMockMode = process.env.NEXT_PUBLIC_APP_MODE === "mock";
  const router = useRouter();

  const handleLogout = async () => {
    if (isMockMode) {
      signOutMock();
      router.push("/login");
      return;
    }
    try {
      await signOut(auth);
      router.push("/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <button
      onClick={handleLogout}
      className="px-4 py-1.5 rounded-lg border border-slate-300 text-slate-600 font-medium text-sm hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-all duration-200"
    >
      Logout
    </button>
  );
}
