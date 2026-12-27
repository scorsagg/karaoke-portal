"use client";

import { ReactNode, useEffect } from "react";
import { useAuth } from "./AuthProvider";
import { useRouter } from "next/navigation";

export function ProtectedPage({
  children,
  requiredRole,
}: {
  children: ReactNode;
  requiredRole?: "admin" | "member";
}) {
  const { user, role, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    } else if (!loading && requiredRole === "admin" && role !== "admin") {
      router.replace("/dashboard");
    }
  }, [loading, user, role, requiredRole, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white">
        Loading...
      </div>
    );
  }

  if (!user) return null;
  if (requiredRole === "admin" && role !== "admin") return null;

  return <>{children}</>;
}
