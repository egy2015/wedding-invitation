import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getOwnedInvitation } from "@/features/invitations/queries";
import { getTemplate } from "@/templates";
import { resolveTheme } from "@/lib/template-catalog";

export const metadata: Metadata = { robots: { index: false } };

type Props = { params: Promise<{ invitationId: string }>; searchParams: Promise<{ template?: string | string[] }> };

// Full-screen draft preview (outside the dashboard layout), same rendering as the public page.
export default async function PreviewPage({ params, searchParams }: Props) {
  const { invitationId } = await params;
  const invitation = await getOwnedInvitation(invitationId);
  if (!invitation.draftContent) redirect(`/dashboard/invitations/${invitation.id}/edit`);
  // ?template=<id> previews the draft in another template without changing the invitation.
  const requested = (await searchParams).template;
  const templateId = typeof requested === "string" && getTemplate(requested) ? requested : invitation.templateId;
  const template = getTemplate(templateId);
  const theme = await resolveTheme(templateId);
  if (!template || !theme) notFound();

  return (
    <main className="min-h-dvh" style={{ background: theme.colors.dark }}>
      <template.Component slug={invitation.slug} content={invitation.draftContent} guest={null} token={null} preview theme={theme} />
      <Link
        href={`/dashboard/invitations/${invitation.id}/edit`}
        title={`Preview draft · ${theme.name}`}
        className="fixed left-3 top-3 z-50 rounded-full bg-black/60 px-3 py-1.5 text-xs font-medium text-white backdrop-blur"
      >
        ← Kembali
      </Link>
    </main>
  );
}
