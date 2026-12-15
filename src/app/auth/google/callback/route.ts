import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/env";
import { db } from "@/db";
import { hasDashboardAccess } from "@/db/access";
import { openSession, SESSION_DAYS } from "@/db/sessions";
import { SESSION_COOKIE } from "@/lib/auth";
import { GOOGLE_TOKEN_URL, OAUTH_COOKIE, verifiedGoogleEmail } from "@/lib/google";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function GET(request: NextRequest) {
  const fail = (error: string) => {
    const response = NextResponse.redirect(`${env.SITE_URL}/login?error=${error}`);
    response.cookies.set(OAUTH_COOKIE, "", { path: "/auth/google", maxAge: 0 });
    return response;
  };
  const state = request.nextUrl.searchParams.get("state") ?? "";
  const code = request.nextUrl.searchParams.get("code");
  const expected = request.cookies.get(OAUTH_COOKIE)?.value ?? "";
  if (!code || !state || !expected || !same(state, expected)) return fail("state");

  const clientId = process.env.GOOGLE_CLIENT_ID ?? "";
  const tokens = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({
      code, client_id: clientId, client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: `${env.SITE_URL}/auth/google/callback`, grant_type: "authorization_code",
    }),
    signal: AbortSignal.timeout(10000),
  }).then((r) => r.json()).catch(() => ({}));
  const email = verifiedGoogleEmail(tokens.id_token, clientId);
  if (!email) return fail("google");
  // Google proves the email; the allowlist (ADMIN_EMAIL / Akses Petugas) decides access.
  if (!await hasDashboardAccess(db, email)) return fail("akses");

  const response = NextResponse.redirect(`${env.SITE_URL}/dashboard`);
  response.cookies.set(OAUTH_COOKIE, "", { path: "/auth/google", maxAge: 0 });
  response.cookies.set(SESSION_COOKIE, await openSession(db, email), {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86_400, secure: env.SITE_URL.startsWith("https:"),
  });
  return response;
}
