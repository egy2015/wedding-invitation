import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/env";
import { db } from "@/db";
import { consumeLoginToken, SESSION_DAYS } from "@/db/sessions";
import { SESSION_COOKIE } from "@/lib/auth";

// GET only shows a confirmation button: mail scanners that prefetch links must not burn the
// one-time token. The token is consumed by the POST.
export function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return NextResponse.redirect(`${env.SITE_URL}/login`);
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Masuk</title>
<style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#fafafa;font-family:system-ui,sans-serif}form{max-width:22rem;padding:1.5rem;border:1px solid #e5e5e5;border-radius:.75rem;background:#fff;text-align:center}button{margin-top:1rem;width:100%;padding:.7rem;border:0;border-radius:.5rem;background:#171717;color:#fff;font-size:1rem;cursor:pointer}</style></head>
<body><form method="post" action="/auth/callback"><h1 style="font-size:1.2rem">Masuk ke pengelolaan undangan</h1><p style="color:#525252;font-size:.9rem">Tekan tombol di bawah untuk melanjutkan.</p><input type="hidden" name="token" value="${token}"><button type="submit">Masuk</button></form></body></html>`;
  return new NextResponse(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" } });
}

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const opened = await consumeLoginToken(db, String(form?.get("token") ?? ""));
  if (!opened) return NextResponse.redirect(`${env.SITE_URL}/login?expired=1`, 303);
  const response = NextResponse.redirect(`${env.SITE_URL}/dashboard`, 303);
  response.cookies.set(SESSION_COOKIE, opened.session, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86_400, secure: env.SITE_URL.startsWith("https:"),
  });
  return response;
}
