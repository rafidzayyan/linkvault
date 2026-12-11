import { NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";

// Endpoint better-auth: /api/auth/sign-in/social, /api/auth/callback/google, dst.
async function handler(request: Request) {
  const auth = getAuth();
  if (!auth) return NextResponse.json({ error: "Login belum dikonfigurasi." }, { status: 404 });
  return auth.handler(request);
}

export { handler as GET, handler as POST };
