import { randomBytes } from "node:crypto";
import { env } from "@/env";
import { getOwnedInvitation } from "@/features/invitations/queries";
import { imageFileError, looksLikeMp3, sniffImage } from "@/lib/asset-upload";
import { MUSIC_FILE, musicFileError } from "@/lib/music-upload";
import { saveAsset } from "@/lib/storage";

export const runtime = "nodejs";

const fail = (error: string, status = 400) => Response.json({ error }, { status });

// Owner-only upload of invitation photos and music to local disk (replaces Supabase Storage).
export async function POST(request: Request, { params }: { params: Promise<{ invitationId: string }> }) {
  const invitation = await getOwnedInvitation((await params).invitationId);
  if (invitation.archivedAt) return fail("Undangan sudah diarsipkan dan tidak bisa diubah lagi.", 409);
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return fail("File tidak ditemukan.");
  const bytes = new Uint8Array(await file.arrayBuffer());

  if (form!.get("kind") === "music") {
    const invalid = musicFileError(file);
    if (invalid) return fail(invalid);
    if (!looksLikeMp3(bytes)) return fail("File bukan MP3 yang valid.");
    return Response.json({ url: await saveAsset(env.ASSETS_DIR, invitation.slug, MUSIC_FILE.split("/"), bytes) });
  }
  const invalid = imageFileError(file);
  if (invalid) return fail(invalid);
  const extension = sniffImage(bytes);
  if (!extension) return fail("File bukan foto JPG, PNG, atau WEBP yang valid.");
  const name = `${Date.now().toString(36)}-${randomBytes(4).toString("hex")}.${extension}`;
  return Response.json({ url: await saveAsset(env.ASSETS_DIR, invitation.slug, ["foto", name], bytes) });
}
