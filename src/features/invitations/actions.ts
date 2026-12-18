"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { adminInvitations, invitations } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { isPublicInvitationSlug } from "@/lib/invitation-url";
import { momentLinkForSave } from "@/lib/moment-access";
import { templates, type TemplateId } from "@/templates";
import { contentFromFormData, contentSchema, formatIssues } from "./content";
import { getOwnedInvitation, invitationTag } from "./queries";

export type FormState = { ok: boolean; errors: string[] };

const createSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Slug minimal 3 karakter")
    .max(60, "Slug maksimal 60 karakter")
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug hanya huruf kecil, angka, dan tanda hubung")
    .refine(isPublicInvitationSlug, "Slug ini dicadangkan untuk halaman aplikasi, pilih slug lain"),
  templateId: z.enum(Object.keys(templates) as [TemplateId, ...TemplateId[]]),
});

export async function createInvitationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireAdmin();
  const parsed = createSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: formatIssues(parsed.error) };

  const { slug, templateId } = parsed.data;
  // Pre-check for a friendly message; the unique constraint still guards concurrent inserts.
  const [taken] = await db.select({ id: invitations.id }).from(invitations).where(eq(invitations.slug, slug));
  if (taken) return { ok: false, errors: ["Slug sudah dipakai, pilih slug lain"] };

  const [created] = await db
    .insert(invitations)
    .values({ ownerId: user.id, slug, templateId, templateVersion: templates[templateId].version, packageTier: "basic" })
    .returning({ id: invitations.id });
  // An admin limited to selected invitations automatically manages the ones they create.
  if (!user.role.allInvitations) await db.insert(adminInvitations).values({ email: user.email, invitationId: created.id });

  redirect(`/dashboard/invitations/${created.id}/edit`);
}

const ARCHIVED = "Undangan sudah diarsipkan (foto & lagu sudah dihapus) dan tidak bisa diubah lagi.";

export async function saveDraftAction(invitationId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const invitation = await getOwnedInvitation(invitationId);
  if (invitation.archivedAt) return { ok: false, errors: [ARCHIVED] };
  const raw = contentFromFormData(formData);
  const previousLink = invitation.draftContent?.momenUrl ?? invitation.publishedContent?.momenUrl ?? "";
  const momentLink = momentLinkForSave(invitation.packageTier, previousLink, raw.momenUrl);
  if (momentLink === null) return { ok: false, errors: ["Moment tersedia untuk paket Full."] };
  raw.momenUrl = momentLink;
  const parsed = contentSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: formatIssues(parsed.error) };

  await db.update(invitations).set({ draftContent: parsed.data }).where(eq(invitations.id, invitation.id));
  revalidatePath(`/dashboard/invitations/${invitation.id}`, "layout");
  return { ok: true, errors: [] };
}

export async function changePackageAction(invitationId: string, formData: FormData) {
  const user = await requireAdmin();
  if (!user.role.isSuper && !user.role.canManageAdmins) notFound();
  const invitation = await getOwnedInvitation(invitationId);
  if (invitation.archivedAt) return;
  const parsed = z.enum(["basic", "full"]).safeParse(formData.get("packageTier"));
  if (!parsed.success) return;
  await db.update(invitations).set({ packageTier: parsed.data }).where(eq(invitations.id, invitation.id));
  revalidatePath(`/dashboard/invitations/${invitation.id}`, "layout");
}

export async function publishAction(invitationId: string) {
  const invitation = await getOwnedInvitation(invitationId);
  if (invitation.archivedAt) return;
  // Re-validate: the schema may have tightened since the draft was saved.
  const content = contentSchema.parse(invitation.draftContent);

  await db
    .update(invitations)
    .set({ status: "published", publishedContent: content, publishedAt: new Date() })
    .where(eq(invitations.id, invitation.id));

  updateTag(invitationTag(invitation.slug));
  revalidatePath("/dashboard/invitations", "layout");
}

export async function unpublishAction(invitationId: string) {
  const invitation = await getOwnedInvitation(invitationId);
  if (invitation.archivedAt) return;
  await db.update(invitations).set({ status: "unpublished" }).where(eq(invitations.id, invitation.id));

  updateTag(invitationTag(invitation.slug));
  revalidatePath("/dashboard/invitations", "layout");
}

export async function deleteInvitationAction(invitationId: string) {
  const invitation = await getOwnedInvitation(invitationId);
  await db.delete(invitations).where(eq(invitations.id, invitation.id));

  updateTag(invitationTag(invitation.slug));
  redirect("/dashboard/invitations");
}

/** Switching template applies immediately, including to a published invitation. */
export async function changeTemplateAction(invitationId: string, formData: FormData) {
  const invitation = await getOwnedInvitation(invitationId);
  if (invitation.archivedAt) return;
  const parsed = createSchema.shape.templateId.safeParse(formData.get("templateId"));
  if (!parsed.success) return;
  await db.update(invitations)
    .set({ templateId: parsed.data, templateVersion: templates[parsed.data].version })
    .where(eq(invitations.id, invitation.id));
  updateTag(invitationTag(invitation.slug));
  revalidatePath(`/dashboard/invitations/${invitation.id}`, "layout");
}
