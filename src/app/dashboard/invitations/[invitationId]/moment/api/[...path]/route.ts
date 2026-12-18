import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { invitations } from "@/db/schema";
import { getOwnedInvitation } from "@/features/invitations/queries";
import { env } from "@/env";

const METHODS: Record<string, RegExp> = {
  GET: /^(event|catalog|event\/(photos|zip)|frames\/\d+\/(design|image)|photos\/\d+\/thumb)$/,
  POST: /^(event|event\/(background|connect|disconnect)|frames)$/,
  PUT: /^(event|frames\/\d+)$/,
  PATCH: /^photos\/\d+$/,
  DELETE: /^(event|event\/background|frames\/\d+|photos\/\d+)$/,
};

async function handle(request: Request, { params }: { params: Promise<{ invitationId: string; path: string[] }> }) {
  const { invitationId, path } = await params;
  const invitation = await getOwnedInvitation(invitationId);
  if (invitation.archivedAt || invitation.packageTier !== "full") return Response.json({ error: "Moment tersedia untuk paket Full." }, { status: 403 });
  if (request.method !== "GET" && request.headers.get("origin") !== new URL(env.SITE_URL).origin) return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  const target = path.join("/");
  if (!METHODS[request.method]?.test(target)) return Response.json({ error: "Tidak ditemukan." }, { status: 404 });
  if (request.method === "POST" && target === "event" && !invitation.draftContent) return Response.json({ error: "Simpan draf undangan terlebih dahulu." }, { status: 400 });
  const key = process.env.MOMEN_INVITATION_KEY;
  if (!key || key.length < 32) return Response.json({ error: "Moment belum dikonfigurasi." }, { status: 503 });
  const base = process.env.MOMEN_INTERNAL_URL || "http://momen_app:3000";
  const url = new URL(`/api/invitation/${invitation.id}/${target}`, base);
  if (target === "event/photos") {
    const before = new URL(request.url).searchParams.get("before");
    if (before) url.searchParams.set("before", before);
  }
  let body: string | undefined;
  if (!["GET", "HEAD"].includes(request.method)) {
    const chunks: Uint8Array[] = []; let total = 0;
    if (request.body) for await (const chunk of request.body) {
      total += chunk.byteLength;
      if (total > (target === "frames" || /^frames\/\d+$/.test(target) ? 20 : 2) * 1024 * 1024) return Response.json({ error: "Ukuran terlalu besar." }, { status: 413 });
      chunks.push(chunk);
    }
    body = Buffer.concat(chunks).toString("utf8");
  }
  let response: Response;
  let deletedEventUrl: string | undefined;
  try {
    if (request.method === "DELETE" && target === "event" && invitation.draftContent) {
      const current = await fetch(url, { headers: { authorization: `Bearer ${key}` }, cache: "no-store", signal: AbortSignal.timeout(15000) });
      if (!current.ok) return Response.json({ error: "Acara tidak ditemukan." }, { status: current.status });
      const event = await current.json() as { url?: unknown };
      if (typeof event.url !== "string" || !URL.canParse(event.url) || new URL(event.url).origin !== "https://moment.riburupa.com") return Response.json({ error: "Alamat Moment tidak valid." }, { status: 502 });
      deletedEventUrl = event.url;
    }
    response = await fetch(url, { method: request.method, headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body, cache: "no-store", signal: AbortSignal.timeout(target === "event/zip" ? 120000 : 15000) });
  } catch {
    return Response.json({ error: "Moment tidak dapat dihubungi. Coba lagi." }, { status: 503 });
  }
  if (request.method === "POST" && target === "event" && response.ok) {
    const event = await response.json() as { url?: unknown };
    if (typeof event.url !== "string" || !URL.canParse(event.url) || new URL(event.url).origin !== "https://moment.riburupa.com") return Response.json({ error: "Alamat Moment tidak valid." }, { status: 502 });
    const draft = invitation.draftContent!;
    const updated = await db.update(invitations).set({ draftContent: { ...draft, momenUrl: event.url } })
      .where(and(eq(invitations.id, invitation.id), eq(invitations.packageTier, "full"), sql`json(${invitations.draftContent}) = json(${JSON.stringify(draft)})`)).returning({ id: invitations.id });
    if (!updated.length) return Response.json({ error: "Draf berubah. Muat ulang dan coba lagi untuk menautkan Moment." }, { status: 409 });
    return Response.json(event, { status: response.status });
  }
  if (request.method === "DELETE" && target === "event" && response.ok && invitation.draftContent) {
    const draft = invitation.draftContent;
    if (draft.momenUrl === deletedEventUrl) {
      const updated = await db.update(invitations).set({ draftContent: { ...draft, momenUrl: "" } })
        .where(and(eq(invitations.id, invitation.id), sql`json(${invitations.draftContent}) = json(${JSON.stringify(draft)})`)).returning({ id: invitations.id });
      if (!updated.length) return Response.json({ error: "Acara sudah dihapus, tetapi draf berubah. Periksa link Moment pada draf secara manual." }, { status: 409 });
    }
  }
  const headers = new Headers({ "cache-control": "no-store" });
  for (const name of ["content-type", "content-disposition"]) {
    const value = response.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(response.body, { status: response.status, headers });
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
