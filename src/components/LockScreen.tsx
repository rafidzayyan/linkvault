"use client";

import { useEffect, useState } from "react";
import { signInWithGoogleLock, signOutLock } from "@/lib/auth-client";
import { IconGoogle, IconLink } from "./ui/Icons";

// Layar kunci better-auth. Ditampilkan sebelum aplikasi dimuat, jadi data link
// di browser tidak dibaca maupun diubah selama belum login.
export function LockScreen({ deniedEmail }: { deniedEmail?: string }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("lock_error") || params.get("error")) {
      // Baca flag error dari URL sekali saat mount (tidak tersedia saat render server).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFailed(true);
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-fg">
          <IconLink width={26} height={26} />
        </span>
        <h1 className="text-xl font-semibold tracking-tight">LinkVault</h1>

        {deniedEmail ? (
          <>
            <p className="mt-4 rounded-lg bg-danger/10 px-3 py-2 text-xs text-danger">
              <strong>{deniedEmail}</strong> tidak diizinkan membuka LinkVault ini.
            </p>
            <button
              onClick={async () => {
                setBusy(true);
                await signOutLock();
              }}
              disabled={busy}
              className="mt-6 w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-medium transition hover:bg-muted-bg disabled:opacity-60"
            >
              {busy ? "Keluar…" : "Masuk dengan akun lain"}
            </button>
          </>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted">Masuk untuk membuka link yang tersimpan.</p>

            {failed && (
              <p className="mt-4 rounded-lg bg-danger/10 px-3 py-2 text-xs text-danger">
                Login gagal, dibatalkan, atau email tidak diizinkan. Coba lagi.
              </p>
            )}

            <button
              onClick={async () => {
                setBusy(true);
                try {
                  await signInWithGoogleLock();
                } catch {
                  setFailed(true);
                  setBusy(false);
                }
              }}
              disabled={busy}
              className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-medium transition hover:bg-muted-bg disabled:opacity-60"
            >
              <IconGoogle />
              {busy ? "Mengalihkan…" : "Masuk dengan Google"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
