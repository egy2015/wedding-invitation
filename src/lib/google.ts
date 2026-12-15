import { normalizeEmail } from "./access-policy.ts";

// Google login only proves the email; access is still decided by ADMIN_EMAIL / Akses Petugas.
export const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
export const OAUTH_COOKIE = "inv_oauth";

/**
 * The id_token comes straight from Google's token endpoint over HTTPS with our client secret,
 * so checking its claims is enough (same approach as user.riburupa.com). Returns the verified
 * email, or null.
 */
export function verifiedGoogleEmail(idToken: unknown, clientId: string, now = Date.now()) {
  let claims: Record<string, unknown>;
  try { claims = JSON.parse(Buffer.from(String(idToken).split(".")[1], "base64url").toString("utf8")); }
  catch { return null; }
  const ok = claims && claims.aud === clientId
    && (claims.iss === "accounts.google.com" || claims.iss === "https://accounts.google.com")
    && typeof claims.exp === "number" && claims.exp * 1000 > now
    && claims.email_verified === true && typeof claims.email === "string";
  return ok ? normalizeEmail(claims.email as string) : null;
}
