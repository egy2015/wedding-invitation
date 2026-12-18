import Link from "next/link";
import { ConfirmButton } from "@/components/ConfirmButton";
import {
  changeTemplateAction,
  changePackageAction,
  deleteInvitationAction,
  publishAction,
  saveDraftAction,
  unpublishAction,
} from "@/features/invitations/actions";
import { TIMEZONES } from "@/features/invitations/content";
import { getOwnedInvitation } from "@/features/invitations/queries";
import { getTemplateCatalog } from "@/lib/template-catalog";
import { canEditMomentLink } from "@/lib/moment-access";
import { requireAdmin } from "@/lib/auth";
import { ContentForm } from "./ContentForm";

export default async function EditInvitationPage({ params }: { params: Promise<{ invitationId: string }> }) {
  const { invitationId } = await params;
  const invitation = await getOwnedInvitation(invitationId);
  const user = await requireAdmin();
  const catalog = await getTemplateCatalog();
  if (invitation.archivedAt) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Undangan Diarsipkan</h1>
        <p className="text-sm text-neutral-600">
          /{invitation.slug} diarsipkan pada {invitation.archivedAt.toLocaleDateString("id-ID", { dateStyle: "long" })}, 30 hari setelah acara terakhir.
          Foto dan lagu sudah dihapus. Link undangan dan link tamu menampilkan halaman arsip. Data tamu, RSVP, dan ucapan tetap tersimpan.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href={`/dashboard/invitations/${invitation.id}/guests`} className="btn-secondary">Tamu &amp; Ucapan</Link>
          <a href={`/${invitation.slug}`} target="_blank" rel="noreferrer" className="btn-secondary">Lihat halaman arsip</a>
          {invitation.archiveUrl && <a href={invitation.archiveUrl} target="_blank" rel="noreferrer" className="btn-secondary">Unduh screenshot</a>}
        </div>
      </div>
    );
  }
  const hasUnpublishedChanges =
    JSON.stringify(invitation.draftContent) !== JSON.stringify(invitation.publishedContent);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Edit Undangan</h1>
          <p className="text-sm text-neutral-600">
            /{invitation.slug} · status: {invitation.status}
            {invitation.status === "published" && hasUnpublishedChanges && " · ada perubahan draft yang belum dipublikasikan"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/dashboard/invitations/${invitation.id}/preview`} className="btn-secondary">
            Preview
          </Link>
          <Link href={`/dashboard/invitations/${invitation.id}/guests`} className="btn-secondary">
            Tamu
          </Link>
          {invitation.draftContent && (
            <form action={publishAction.bind(null, invitation.id)}>
              <button type="submit" className="btn-primary">
                {invitation.status === "published" ? "Publikasikan Ulang" : "Publikasikan"}
              </button>
            </form>
          )}
          {invitation.status === "published" && (
            <form action={unpublishAction.bind(null, invitation.id)}>
              <ConfirmButton message="Batalkan publikasi? Link tamu tidak bisa dibuka sampai dipublikasikan lagi." className="btn-secondary">
                Batalkan Publikasi
              </ConfirmButton>
            </form>
          )}
        </div>
      </div>

      <section className="space-y-3 rounded-lg border bg-white p-4">
        <h2 className="font-semibold">Template</h2>
        <p className="text-sm text-neutral-600">Template sekarang: <b>{catalog.find((t) => t.id === invitation.templateId)?.name ?? invitation.templateId}</b></p>
        <form action={changeTemplateAction.bind(null, invitation.id)} className="flex flex-wrap items-end gap-2">
          <div className="min-w-56 flex-1">
            <label htmlFor="templateId" className="label">Pilih template</label>
            {/* key: remount after saving, otherwise React's form reset shows the old default */}
            <select key={invitation.templateId} id="templateId" name="templateId" defaultValue={invitation.templateId} className="input">
              {catalog.map((t) => (
                <option key={t.id} value={t.id} disabled={!t.active && t.id !== invitation.templateId}>
                  {t.name}{t.active ? "" : " (nonaktif)"}
                </option>
              ))}
            </select>
          </div>
          <ConfirmButton message="Ganti template? Perubahan langsung berlaku, termasuk di undangan yang sudah terbit." className="btn-secondary">
            Simpan template
          </ConfirmButton>
        </form>
        <p className="text-xs text-neutral-500">Coba dulu tanpa mengubah undangan:</p>
        <div className="flex flex-wrap gap-2">
          {catalog.filter((t) => t.active).map((t) => (
            <Link key={t.id} href={`/dashboard/invitations/${invitation.id}/preview?template=${t.id}`} className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm">
              <span aria-hidden className="inline-flex">{(["dark", "accent", "light"] as const).map((k) => <span key={k} className="h-3 w-3 rounded-full border" style={{ background: t.theme.colors[k] }} />)}</span>
              {t.name}
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-lg border bg-white p-4">
        <h2 className="font-semibold">Paket undangan</h2>
        <p className="text-sm text-neutral-600">Admin menentukan paket setelah pembelian. Moment tersedia pada paket Full.</p>
        {(user.role.isSuper || user.role.canManageAdmins) ? <form action={changePackageAction.bind(null, invitation.id)} className="flex flex-wrap items-end gap-2">
          <div className="min-w-56 flex-1">
            <label htmlFor="packageTier" className="label">Paket</label>
            <select key={invitation.packageTier ?? "legacy"} id="packageTier" name="packageTier" defaultValue={invitation.packageTier ?? ""} className="input" required>
              <option value="" disabled>Belum ditentukan</option>
              <option value="basic">Bukan paket Full</option>
              <option value="full">Full</option>
            </select>
          </div>
          <button type="submit" className="btn-secondary">Simpan paket</button>
        </form> : <p className="text-sm">{invitation.packageTier === "full" ? "Paket Full" : "Paket belum Full"}</p>}
      </section>

      {invitation.packageTier === "full" && <section className="space-y-2 rounded-lg border bg-white p-4">
        <h2 className="font-semibold">Moment</h2>
        <p className="text-sm text-neutral-600">Buat acara, atur bingkai, dan kelola foto tamu untuk undangan ini.</p>
        <Link href={`/dashboard/invitations/${invitation.id}/moment`} className="btn-secondary">Atur Moment</Link>
      </section>}

      <ContentForm
        invitationId={invitation.id}
        initial={invitation.draftContent}
        timezones={TIMEZONES}
        canEditMoment={canEditMomentLink(invitation.packageTier, invitation.draftContent?.momenUrl ?? invitation.publishedContent?.momenUrl ?? "")}
        action={saveDraftAction.bind(null, invitation.id)}
      />

      <form action={deleteInvitationAction.bind(null, invitation.id)} className="border-t pt-6">
        <ConfirmButton message="Hapus undangan beserta semua tamu dan RSVP? Tindakan ini permanen." className="btn-danger">
          Hapus Undangan
        </ConfirmButton>
      </form>
    </div>
  );
}
