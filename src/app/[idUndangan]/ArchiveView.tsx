import { formatEventDate } from "@/lib/time";
import type { InvitationContent } from "@/features/invitations/content";
import type { Theme } from "@/templates/themes";

// Shown instead of the invitation once it is archived (last event + 30 days): photos and music
// are gone, one full-page screenshot remains as a keepsake. RSVP is closed.
export function ArchiveView({ content, archiveUrl, theme }: { content: InvitationContent; archiveUrl: string; theme: Theme }) {
  const couple = `${content.bride.nickname} & ${content.groom.nickname}`;
  return (
    <main className="min-h-dvh px-4 py-10" style={{ background: theme.colors.dark, color: theme.colors.soft }}>
      <div className="mx-auto max-w-[390px] space-y-6 text-center">
        <p className="text-xs uppercase tracking-[.3em] opacity-80">Undangan Pernikahan</p>
        <h1 className="text-4xl" style={{ fontFamily: theme.fonts.script }}>{couple}</h1>
        <p className="text-sm opacity-90">{formatEventDate(content.resepsi.startsAt, content.timezone)}</p>
        <p className="text-sm opacity-90">
          Acara ini telah berlalu. Terima kasih atas doa, ucapan, dan kehadiran Bapak/Ibu/Saudara/i.
        </p>
        <figure className="overflow-hidden rounded-2xl shadow-lg" style={{ background: theme.colors.light }}>
          {/* Plain img: one tall archive image, not worth the optimizer. */}
          <img src={archiveUrl} alt={`Arsip undangan ${couple}`} loading="lazy" className="block h-auto w-full" />
        </figure>
        <p className="text-xs opacity-60">Arsip undangan · invitation.riburupa.com</p>
      </div>
    </main>
  );
}
