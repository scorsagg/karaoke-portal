"use client";

import { ReactNode, createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

type AuthContextType = {
  user: User | null;
  role: "admin" | "member" | null;
  loading: boolean;
  signInMock: () => void;
  signOutMock: () => void;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  role: null,
  loading: true,
  signInMock: () => undefined,
  signOutMock: () => undefined,
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<"admin" | "member" | null>(null);
  const [loading, setLoading] = useState(true);
  const isMockMode = process.env.NEXT_PUBLIC_APP_MODE === "mock";

  const signInMock = () => {
    const mockUser = {
      uid: "local-singer",
      email: "local@example.com",
      displayName: "Local Singer",
    } as User;
    window.localStorage.setItem("karaoke-local-auth", "true");
    setUser(mockUser);
    setRole("member");
    setLoading(false);
  };

  const signOutMock = () => {
    window.localStorage.removeItem("karaoke-local-auth");
    setUser(null);
    setRole(null);
  };

  useEffect(() => {
    if (isMockMode) {
      if (window.localStorage.getItem("karaoke-local-auth") === "true") {
        const mockUser = {
          uid: "local-singer",
          email: "local@example.com",
          displayName: "Local Singer",
        } as User;
        setUser(mockUser);
        setRole("member");
      } else {
        setUser(null);
        setRole(null);
      }
      setLoading(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setLoading(true);
      if (firebaseUser) {
        try {
          const userRef = doc(db, "users", firebaseUser.uid);
          const userSnap = await getDoc(userRef);

          if (userSnap.exists()) {
            const data = userSnap.data();
            setRole(data.role);
            // OPTIONAL: Ensure the email is stored even for old users 
            // who might have been created without an email field.
            if (!data.email) {
              await setDoc(userRef, { email: firebaseUser.email }, { merge: true });
            }
          } else {
            // New user creation
            const defaultRole = "member";
            await setDoc(userRef, {
              email: firebaseUser.email,
              displayName: firebaseUser.displayName,
              role: defaultRole,
              createdAt: new Date()
            });
            setRole(defaultRole);
          }
          setUser(firebaseUser);
        } catch (error) {
          console.error("Error fetching user role:", error);
          // Fallback for safety
          setUser(firebaseUser);
          setRole("member");
        }
      } else {
        setUser(null);
        setRole(null);
      }
      setLoading(false);
    });

    return () => unsub();
  }, [isMockMode]);

  return (
    <AuthContext.Provider value={{ user, role, loading, signInMock, signOutMock }}>
      {children}
    </AuthContext.Provider>
  );
}