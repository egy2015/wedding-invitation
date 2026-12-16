"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { adminInvitations, admins, invitations } from "@/db/schema";
import { isAdminEmail, normalizeEmail } from "@/lib/access-policy";
import { requireAdminManager } from "@/lib/auth";
import type { FormState } from "@/features/invitations/actions";

const emailSchema = z.email("Email tidak valid.").max(254);

/** Add or update an admin: all invitations or selected ones, and whether they may manage admins. */
export async function saveAdminAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireAdminManager();
  const email = emailSchema.safeParse(normalizeEmail(String(form.get("email") ?? "")));
  if (!email.success) return { ok: false, errors: ["Email tidak valid."] };
  if (isAdminEmail(email.data)) return { ok: false, errors: ["Super admin diatur di server dan tidak bisa diubah dari sini."] };
  const allInvitations = form.get("scope") === "all";
  const canManageAdmins = form.get("canManageAdmins") === "on";
  const requested = form.getAll("invitationIds").map(String).filter((id) => z.uuid().safeParse(id).success);
  const ids = allInvitations || !requested.length ? [] : (await db.select({ id: invitations.id }).from(invitations)
    .where(inArray(invitations.id, requested))).map((row) => row.id);
  if (!allInvitations && !ids.length) return { ok: false, errors: ["Pilih minimal satu undangan, atau pilih Semua undangan."] };

  await db.transaction(async (tx) => {
    await tx.insert(admins).values({ email: email.data, allInvitations, canManageAdmins, createdBy: actor.email })
      .onConflictDoUpdate({ target: admins.email, set: { allInvitations, canManageAdmins, updatedAt: new Date() } });
    await tx.delete(adminInvitations).where(eq(adminInvitations.email, email.data));
    if (ids.length) await tx.insert(adminInvitations).values(ids.map((invitationId) => ({ email: email.data, invitationId })));
  });
  revalidatePath("/dashboard", "layout");
  return { ok: true, errors: [] };
}

/** Removing an admin closes their access immediately (checked on every request). */
export async function removeAdminAction(email: string) {
  await requireAdminManager();
  const parsed = emailSchema.safeParse(normalizeEmail(String(email)));
  if (!parsed.success || isAdminEmail(parsed.data)) return;
  await db.delete(admins).where(eq(admins.email, parsed.data));
  revalidatePath("/dashboard", "layout");
}
