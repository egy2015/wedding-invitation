import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { hasDashboardAccess } from "@/db/access";
import { sessionEmail } from "@/db/sessions";
import { isAdminEmail } from "./access-policy";

export const SESSION_COOKIE = "inv_session";

// Sessions live in SQLite (magic link, see src/db/sessions.ts). Access is re-checked on every
// request, so revoking a staff grant closes old sessions immediately.
// Every dashboard page and server action must call this; there is no middleware auth gate.
export const requireUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const email = token ? await sessionEmail(db, token) : null;
  if (!email || !await hasDashboardAccess(db, email)) redirect("/login");
  // The normalized email is the user id (invitations.owner_id for the admin).
  return { id: email, email };
});

export async function requireAdmin() {
  const user = await requireUser();
  if (!isAdminEmail(user.email)) notFound();
  return user;
}
