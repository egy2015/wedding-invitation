import { notFound } from "next/navigation";
import { getOwnedInvitation } from "@/features/invitations/queries";
import { FrameBuilder } from "./FrameBuilder";

export default async function BuilderPage({ params, searchParams }: { params: Promise<{ invitationId: string }>; searchParams: Promise<{ frame?: string }> }) {
  const { invitationId } = await params;
  const invitation = await getOwnedInvitation(invitationId);
  if (invitation.archivedAt || invitation.packageTier !== "full") notFound();
  const { frame } = await searchParams;
  const frameId = frame && /^\d+$/.test(frame) ? frame : undefined;
  return <div className="space-y-5">
    <a href={`/dashboard/invitations/${invitation.id}/moment`} className="text-sm underline">← Kembali ke Moment</a>
    <div><h1 className="text-2xl font-semibold">Builder bingkai</h1><p className="text-sm text-neutral-600">Susun teks dan gambar, lalu atur area transparan untuk foto.</p></div>
    <FrameBuilder invitationId={invitation.id} frameId={frameId} />
  </div>;
}
