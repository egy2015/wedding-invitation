import { and, asc, eq, exists, or } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema.ts";
import { isAdminEmail, normalizeEmail } from "../lib/access-policy.ts";

type Database = LibSQLDatabase<typeof schema>;
const { invitations, invitationStaff, admins, adminInvitations } = schema;

/** isSuper = ADMIN_EMAIL (env, cannot be removed). Other admins come from the admins table. */
export type AdminRole = { isSuper: boolean; allInvitations: boolean; canManageAdmins: boolean };

export async function adminRole(db: Database, email: string, superEmail = process.env.ADMIN_EMAIL): Promise<AdminRole | null> {
  if (isAdminEmail(email, superEmail)) return { isSuper: true, allInvitations: true, canManageAdmins: true };
  const [row] = await db.select({ allInvitations: admins.allInvitations, canManageAdmins: admins.canManageAdmins })
    .from(admins).where(eq(admins.email, normalizeEmail(email)));
  return row ? { isSuper: false, ...row } : null;
}

/** Whether this admin may edit/publish/manage the given invitation. */
export async function canManageInvitation(db: Database, email: string, role: AdminRole | null, invitationId: string) {
  if (!role) return false;
  if (role.allInvitations) return true;
  const [grant] = await db.select({ id: adminInvitations.invitationId }).from(adminInvitations)
    .where(and(eq(adminInvitations.email, normalizeEmail(email)), eq(adminInvitations.invitationId, invitationId)));
  return !!grant;
}

export async function hasDashboardAccess(db: Database, email: string, superEmail = process.env.ADMIN_EMAIL) {
  if (await adminRole(db, email, superEmail)) return true;
  const grant = await db.select({ email: invitationStaff.email }).from(invitationStaff)
    .where(eq(invitationStaff.email, normalizeEmail(email))).limit(1).get();
  return !!grant;
}

/** Invitations this user may open for guest management: managed as admin, or granted as staff. */
export async function listGuestInvitations(db: Database, user: { id: string; email: string }, superEmail = process.env.ADMIN_EMAIL) {
  const email = normalizeEmail(user.email);
  const role = await adminRole(db, email, superEmail);
  const base = db.select({ id: invitations.id, slug: invitations.slug, status: invitations.status }).from(invitations);
  if (role?.allInvitations) return base.orderBy(asc(invitations.slug));
  const staff = exists(db.select({ x: invitationStaff.email }).from(invitationStaff)
    .where(and(eq(invitationStaff.invitationId, invitations.id), eq(invitationStaff.email, email))));
  const granted = exists(db.select({ x: adminInvitations.email }).from(adminInvitations)
    .where(and(eq(adminInvitations.invitationId, invitations.id), eq(adminInvitations.email, email))));
  return base.where(role ? or(staff, granted) : staff).orderBy(asc(invitations.slug));
}
