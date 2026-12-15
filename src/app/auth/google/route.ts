import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { env } from "@/env";
import { GOOGLE_AUTH_URL, OAUTH_COOKIE } from "@/lib/google";

// Starts "Masuk dengan Google". The random state is kept in an HttpOnly cookie and checked on return.
export function GET() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return NextResponse.redirect(`${env.SITE_URL}/login?error=config`);
  const state = randomBytes(24).toString("base64url");
  const url = `${GOOGLE_AUTH_URL}?${new URLSearchParams({
    client_id: clientId, redirect_uri: `${env.SITE_URL}/auth/google/callback`, response_type: "code",
    scope: "openid email", state, prompt: "select_account",
  })}`;
  const response = NextResponse.redirect(url);
  response.cookies.set(OAUTH_COOKIE, state, {
    httpOnly: true, sameSite: "lax", path: "/auth/google", maxAge: 600, secure: env.SITE_URL.startsWith("https:"),
  });
  return response;
}
