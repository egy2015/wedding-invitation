import "server-only";
import { and, eq, isNull, ne } from "drizzle-orm";
import { db } from "@/db";
import { invitations } from "@/db/schema";
import { archiveDueAt, referencedAssets } from "@/lib/archive";

/** Published, not yet archived invitations whose last event was more than 30 days ago. */
export async function listArchiveDue(now = Date.now()) {
  const rows = await db.select({ id: invitations.id, slug: invitations.slug, content: invitations.publishedContent })
    .from(invitations).where(and(eq(invitations.status, "published"), isNull(invitations.archivedAt)));
  return rows.filter((row) => row.content && archiveDueAt(row.content).getTime() <= now).map(({ id, slug }) => ({ id, slug }));
}

/** Asset paths still referenced by any other invitation (never deleted by this archive). */
export async function assetsUsedElsewhere(invitationId: string) {
  const others = await db.select({ draft: invitations.draftContent, published: invitations.publishedContent, archive: invitations.archiveUrl })
    .from(invitations).where(ne(invitations.id, invitationId));
  return referencedAssets(...others.flatMap((row) => [row.draft, row.published, row.archive]));
}
