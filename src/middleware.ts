import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

type CookieToSet = { name: string; value: string; options?: CookieOptions };

const lockEnabled = () =>
  !!(
    process.env.BETTER_AUTH_SECRET &&
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET
  );

// Refresh sesi Supabase pada setiap request agar cookie auth tetap valid.
export async function middleware(request: NextRequest) {
  // Kunci better-auth: API internal hanya untuk yang sudah login.
  // (Cek cepat keberadaan cookie; validasi penuh terjadi di server.)
  if (
    lockEnabled() &&
    request.nextUrl.pathname.startsWith("/api/metadata") &&
    !getSessionCookie(request)
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let response = NextResponse.next({ request });

  // Bila env belum diisi, jangan blokir app (tampilkan pesan setup di UI).
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Wajib dipanggil untuk me-refresh token yang kedaluwarsa.
  await supabase.auth.getUser();

  return response;
}

export const config = {
  matcher: [
    // Jalankan di semua path kecuali aset statis & file gambar.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
