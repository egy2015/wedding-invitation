import { eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { env } from "@/env";
import { db } from "@/db";
import { invitations } from "@/db/schema";
import { assetsUsedElsewhere, listArchiveDue } from "@/features/invitations/archive";
import { invitationTag } from "@/features/invitations/queries";
import { ARCHIVE_FILE, referencedAssets } from "@/lib/archive";
import { sniffImage } from "@/lib/asset-upload";
import { isInternalToken } from "@/lib/internal-auth";
import { removeInvitationAssets, saveAsset } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const denied = () => new Response(null, { status: 404 });

// Used by scripts/archive-due.mjs on the server: list due invitations, then archive each one with
// its screenshot. The due date is re-checked here, so this cannot archive an invitation early.
export async function GET(request: Request) {
  if (!isInternalToken(request.headers.get("x-snapshot-token"))) return denied();
  return Response.json({ due: await listArchiveDue() });
}

export async function POST(request: Request) {
  if (!isInternalToken(request.headers.get("x-snapshot-token"))) return denied();
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const due = (await listArchiveDue()).find((row) => row.id === id);
  if (!due) return Response.json({ error: "Undangan tidak jatuh tempo arsip." }, { status: 409 });
  const image = new Uint8Array(await request.arrayBuffer());
  if (image.length < 1000 || image.length > 25 * 1024 * 1024 || sniffImage(image) !== "jpg") {
    return Response.json({ error: "Screenshot harus JPEG (1 KB–25 MB)." }, { status: 400 });
  }
  const [row] = await db.select().from(invitations).where(eq(invitations.id, id));
  const archiveUrl = await saveAsset(env.ASSETS_DIR, row.slug, [ARCHIVE_FILE], image);
  // Mark archived first: if deleting files fails midway, the page already shows the screenshot.
  await db.update(invitations).set({ archivedAt: new Date(), archiveUrl }).where(eq(invitations.id, id));
  revalidateTag(invitationTag(row.slug), { expire: 0 }); // route handler: updateTag is server-action only
  const removed = await removeInvitationAssets(env.ASSETS_DIR, row.slug, ARCHIVE_FILE,
    referencedAssets(row.draftContent, row.publishedContent), await assetsUsedElsewhere(id));
  return Response.json({ slug: row.slug, archiveUrl, removed });
}
