import { createAuthClient } from "better-auth/react";

// Client better-auth di browser. baseURL default = origin halaman ini.
export const authClient = createAuthClient();

export async function signInWithGoogleLock() {
  await authClient.signIn.social({
    provider: "google",
    callbackURL: "/",
    errorCallbackURL: "/?lock_error=1",
  });
}

// Keluar hanya menghapus cookie login. Data link di browser tidak disentuh.
export async function signOutLock() {
  await authClient.signOut();
  window.location.href = "/";
}
