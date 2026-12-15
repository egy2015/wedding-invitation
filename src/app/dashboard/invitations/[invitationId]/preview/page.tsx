import Link from "next/link";
import { notFound } from "next/navigation";
import { getOwnedInvitation } from "@/features/invitations/queries";
import { getTemplate } from "@/templates";
import { resolveTheme } from "@/lib/template-catalog";

type Props = { params: Promise<{ invitationId: string }>; searchParams: Promise<{ template?: string | string[] }> };

export default async function PreviewPage({ params, searchParams }: Props) {
  const { invitationId } = await params;
  const invitation = await getOwnedInvitation(invitationId);
  // ?template=<id> previews the draft in another template without changing the invitation.
  const requested = (await searchParams).template;
  const templateId = typeof requested === "string" && getTemplate(requested) ? requested : invitation.templateId;
  const template = getTemplate(templateId);
  const theme = await resolveTheme(templateId);
  if (!template || !theme) notFound();

  if (!invitation.draftContent) {
    return (
      <p className="rounded-lg border border-dashed bg-white p-8 text-center text-neutral-600">
        Konten belum diisi.{" "}
        <Link href={`/dashboard/invitations/${invitation.id}/edit`} className="underline">
          Isi konten
        </Link>
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-neutral-600">Preview draft dengan template <b>{theme.name}</b> (belum tentu sama dengan versi publik).</p>
      <div className="overflow-hidden rounded-xl border">
        <template.Component
          slug={invitation.slug}
          content={invitation.draftContent}
          guest={null}
          token={null}
          preview
          theme={theme}
        />
      </div>
    </div>
  );
}
