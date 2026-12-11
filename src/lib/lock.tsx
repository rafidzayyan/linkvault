"use client";

import { createContext, useContext, useEffect } from "react";
import { authClient } from "./auth-client";

export type LockUser = { name: string; email: string };

const LockContext = createContext<LockUser | null>(null);

// Menyediakan akun yang sedang login (kunci better-auth) ke komponen di bawahnya.
export function LockProvider({
  user,
  children,
}: {
  user: LockUser | null;
  children: React.ReactNode;
}) {
  useEffect(() => {
    // Perpanjang cookie sesi lewat /api/auth/get-session (Server Component
    // tidak bisa menulis cookie, jadi refresh dilakukan dari browser).
    if (user) authClient.getSession().catch(() => {});
  }, [user]);

  return <LockContext.Provider value={user}>{children}</LockContext.Provider>;
}

export function useLockUser(): LockUser | null {
  return useContext(LockContext);
}
