import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { invitations } from "@/db/schema";
import { isInternalToken } from "@/lib/internal-auth";
import { resolveTheme } from "@/lib/template-catalog";
import { getTemplate } from "@/templates";

export const metadata: Metadata = { robots: { index: false } };

// Opened (no cover) rendering of the published invitation, for the archive screenshot only.
export default async function RenderForArchive({ params }: { params: Promise<{ invitationId: string }> }) {
  if (!isInternalToken((await headers()).get("x-snapshot-token"))) notFound();
  const { invitationId } = await params;
  const [row] = await db.select().from(invitations).where(eq(invitations.id, invitationId));
  const template = row && getTemplate(row.templateId);
  const theme = row && await resolveTheme(row.templateId);
  if (!row?.publishedContent || !template || !theme) notFound();
  return (
    <main className="min-h-dvh" style={{ background: theme.colors.dark }}>
      <template.Component slug={row.slug} content={row.publishedContent} guest={null} token={null} preview theme={theme} startOpen />
    </main>
  );
}
