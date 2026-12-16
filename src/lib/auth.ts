import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { adminRole, hasDashboardAccess } from "@/db/access";
import { sessionEmail } from "@/db/sessions";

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

/** Admin (super admin ADMIN_EMAIL or an assigned admin), with its role. */
export const requireAdmin = cache(async () => {
  const user = await requireUser();
  const role = await adminRole(db, user.email);
  if (!role) notFound();
  return { ...user, role };
});

/** Admin allowed to add, change, and remove other admins. */
export async function requireAdminManager() {
  const user = await requireAdmin();
  if (!user.role.canManageAdmins) notFound();
  return user;
}
