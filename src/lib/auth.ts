import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";

// Kunci login LinkVault (better-auth, login Google).
//
// Berjalan TANPA database: sesi disimpan di cookie terenkripsi (JWE). Kunci ini
// hanya menentukan siapa yang boleh membuka aplikasi. Data link tetap di tempat
// semula (localStorage browser di mode lokal) dan tidak disentuh sama sekali.
//
// Kunci aktif hanya bila BETTER_AUTH_SECRET, GOOGLE_CLIENT_ID dan
// GOOGLE_CLIENT_SECRET terisi. Tanpa itu, app berjalan seperti sebelumnya.

const SESSION_DAYS = 30;

export function isAuthEnabled(): boolean {
  return !!(
    process.env.BETTER_AUTH_SECRET &&
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET
  );
}

// ALLOWED_EMAILS: daftar email dipisah koma. Kosong = semua akun Google boleh.
export function isEmailAllowed(email: string | null | undefined): boolean {
  const allowed = (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) return true;
  return !!email && allowed.includes(email.trim().toLowerCase());
}

function createAuth() {
  return betterAuth({
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        prompt: "select_account",
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * SESSION_DAYS,
      cookieCache: {
        enabled: true,
        strategy: "jwe",
        refreshCache: true,
        maxAge: 60 * 60 * 24 * SESSION_DAYS,
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (!isEmailAllowed(user.email)) {
              throw new APIError("FORBIDDEN", {
                message: "Email ini tidak diizinkan masuk ke LinkVault.",
              });
            }
            return { data: user };
          },
        },
      },
    },
    // nextCookies harus plugin terakhir.
    plugins: [nextCookies()],
  });
}

let instance: ReturnType<typeof createAuth> | null = null;

// null bila kunci belum dikonfigurasi.
export function getAuth() {
  if (!isAuthEnabled()) return null;
  instance ??= createAuth();
  return instance;
}

export type LockState =
  | { enabled: false }
  | { enabled: true; user: null }
  | { enabled: true; user: { name: string; email: string }; allowed: boolean };

export async function getLockState(headers: Headers): Promise<LockState> {
  const auth = getAuth();
  if (!auth) return { enabled: false };
  const session = await auth.api.getSession({ headers }).catch(() => null);
  if (!session?.user) return { enabled: true, user: null };
  const { name, email } = session.user;
  return {
    enabled: true,
    user: { name: name || email.split("@")[0], email },
    allowed: isEmailAllowed(email),
  };
}
