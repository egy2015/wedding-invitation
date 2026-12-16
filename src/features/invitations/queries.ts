import { and, desc, eq, exists } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { notFound } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { db } from "@/db";
import { adminInvitations, invitations } from "@/db/schema";
import { canManageInvitation } from "@/db/access";
import { requireAdmin } from "@/lib/auth";
import { isPublicInvitationSlug } from "@/lib/invitation-url";

export const invitationTag = (slug: string) => `invitation:${slug}`;

/** Admin boundary for every dashboard read and mutation on an invitation (all, or granted ones). */
export const getOwnedInvitation = cache(async (invitationId: string) => {
  const user = await requireAdmin();
  if (!z.uuid().safeParse(invitationId).success) notFound();
  if (!await canManageInvitation(db, user.email, user.role, invitationId)) notFound();

  const [invitation] = await db.select().from(invitations).where(eq(invitations.id, invitationId));
  if (!invitation) notFound();
  return invitation;
});

export async function listOwnedInvitations() {
  const user = await requireAdmin();
  const granted = exists(db.select({ x: adminInvitations.email }).from(adminInvitations)
    .where(and(eq(adminInvitations.invitationId, invitations.id), eq(adminInvitations.email, user.email))));
  return db
    .select()
    .from(invitations)
    .where(user.role.allInvitations ? undefined : granted)
    .orderBy(desc(invitations.createdAt));
}

/** Public, cached by slug. Invalidated via updateTag(invitationTag(slug)) on publish/unpublish. */
export function getPublishedInvitation(slug: string) {
  if (!isPublicInvitationSlug(slug)) return Promise.resolve(null);
  return unstable_cache(
    async () => {
      const [row] = await db
        .select({
          id: invitations.id,
          slug: invitations.slug,
          templateId: invitations.templateId,
          content: invitations.publishedContent,
          archivedAt: invitations.archivedAt,
          archiveUrl: invitations.archiveUrl,
        })
        .from(invitations)
        .where(and(eq(invitations.slug, slug), eq(invitations.status, "published")));
      return row?.content ? { ...row, content: row.content } : null;
    },
    ["published-invitation-libsql-v2", slug],
    { tags: [invitationTag(slug)] },
  )();
}
