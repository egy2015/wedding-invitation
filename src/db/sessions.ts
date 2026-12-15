import { createHash, randomBytes } from "node:crypto";
import { and, count, eq, isNull, sql } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema.ts";
import { normalizeEmail } from "../lib/access-policy.ts";

type Database = LibSQLDatabase<typeof schema>;
const { loginTokens, sessions } = schema;

export const LOGIN_TOKEN_MINUTES = 15;
export const SESSION_DAYS = 30;
const MAX_LINKS_PER_WINDOW = 3;
// Timestamps are compared as epoch milliseconds explicitly (the columns store ms integers).
const after = (column: typeof loginTokens.expiresAt | typeof loginTokens.createdAt | typeof sessions.expiresAt, ms: number) => sql`${column} > ${ms}`;
const before = (column: typeof loginTokens.expiresAt | typeof sessions.expiresAt, ms: number) => sql`${column} < ${ms}`;

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");

/** Returns a one-time login token, or null when this email asked for too many links recently. */
export async function issueLoginToken(db: Database, rawEmail: string, now = Date.now()) {
  const email = normalizeEmail(rawEmail);
  const [{ recent }] = await db.select({ recent: count() }).from(loginTokens)
    .where(and(eq(loginTokens.email, email), after(loginTokens.createdAt, now - LOGIN_TOKEN_MINUTES * 60_000)));
  if (recent >= MAX_LINKS_PER_WINDOW) return null;
  // Opportunistic cleanup keeps both tables small without a cron job.
  await db.delete(loginTokens).where(before(loginTokens.expiresAt, now - 86_400_000));
  await db.delete(sessions).where(before(sessions.expiresAt, now));
  const token = newToken();
  await db.insert(loginTokens).values({
    tokenHash: hashToken(token), email, createdAt: new Date(now), expiresAt: new Date(now + LOGIN_TOKEN_MINUTES * 60_000),
  });
  return token;
}

/** Marks the token used (once, atomically) and opens a session. Returns the session token. */
export async function consumeLoginToken(db: Database, token: string, now = Date.now()) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const [row] = await db.update(loginTokens).set({ usedAt: new Date(now) })
    .where(and(eq(loginTokens.tokenHash, hashToken(token)), isNull(loginTokens.usedAt), after(loginTokens.expiresAt, now)))
    .returning({ email: loginTokens.email });
  if (!row) return null;
  return { session: await openSession(db, row.email, now), email: row.email };
}

/** New 30-day session for an already verified email (magic link or Google). Returns the cookie value. */
export async function openSession(db: Database, rawEmail: string, now = Date.now()) {
  const session = newToken();
  await db.insert(sessions).values({
    tokenHash: hashToken(session), email: normalizeEmail(rawEmail), createdAt: new Date(now), expiresAt: new Date(now + SESSION_DAYS * 86_400_000),
  });
  return session;
}

export async function sessionEmail(db: Database, token: string, now = Date.now()) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const [row] = await db.select({ email: sessions.email }).from(sessions)
    .where(and(eq(sessions.tokenHash, hashToken(token)), after(sessions.expiresAt, now)));
  return row?.email ?? null;
}

export async function deleteSession(db: Database, token: string) {
  await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}
