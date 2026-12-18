import Link from "next/link";
import { notFound } from "next/navigation";
import { getOwnedInvitation } from "@/features/invitations/queries";
import { MomentManager } from "./MomentManager";

export default async function MomentPage({ params }: { params: Promise<{ invitationId: string }> }) {
  const { invitationId } = await params;
  const invitation = await getOwnedInvitation(invitationId);
  if (invitation.archivedAt || invitation.packageTier !== "full") notFound();
  return <div className="space-y-5">
    <Link href={`/dashboard/invitations/${invitation.id}/edit`} className="text-sm underline">← Kembali ke undangan</Link>
    <div><h1 className="text-2xl font-semibold">Moment</h1><p className="text-sm text-neutral-600">Kamera dan galeri untuk /{invitation.slug}</p></div>
    <MomentManager invitationId={invitation.id} hasDraft={Boolean(invitation.draftContent)} />
  </div>;
}
