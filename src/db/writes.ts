import { and, eq, isNull } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema.ts";

type Database = LibSQLDatabase<typeof schema>;
const { guests, invitations, rsvps } = schema;

/** A public response belongs to an opaque browser token, never to a matching name. */
export function savePublicRsvp(db: Database, input: { slug: string; name: string; status: "attending" | "not_attending"; attendanceCount: number; wish: string | null }, visitorToken?: string) {
  return db.transaction(async (tx) => {
    const invitation = await tx.select({ id: invitations.id }).from(invitations)
      .where(and(eq(invitations.slug, input.slug), eq(invitations.status, "published"), isNull(invitations.archivedAt))).get();
    if (!invitation) return { ok: false as const, message: "Undangan tidak lagi aktif" };
    let guest = visitorToken ? await tx.select().from(guests)
      .where(and(eq(guests.invitationId, invitation.id), eq(guests.shareToken, visitorToken))).get() : undefined;
    const limit = guest?.allowedGuestCount ?? 20;
    const attendanceCount = input.status === "attending" ? input.attendanceCount : 0;
    if (input.status === "attending" && (!Number.isInteger(attendanceCount) || attendanceCount < 1 || attendanceCount > limit)) {
      return { ok: false as const, message: `Jumlah hadir harus antara 1 dan ${limit} orang` };
    }
    if (!guest) {
      [guest] = await tx.insert(guests).values({ invitationId: invitation.id, name: input.name, allowedGuestCount: limit, shareToken: randomBytes(16).toString("base64url") }).returning();
    } else {
      await tx.update(guests).set({ name: input.name }).where(eq(guests.id, guest.id));
    }
    await tx.insert(rsvps).values({ guestId: guest.id, status: input.status, attendanceCount, wish: input.wish })
      .onConflictDoUpdate({ target: rsvps.guestId, set: { status: input.status, attendanceCount, wish: input.wish, respondedAt: new Date() } });
    return { ok: true as const, slug: input.slug, token: guest.shareToken };
  }, { behavior: "immediate" });
}

export function saveRsvp(db: Database, input: { token: string; status: "attending" | "not_attending"; attendanceCount: number; wish: string | null }) {
  // libSQL starts write transactions with BEGIN IMMEDIATE before checking the quota.
  return db.transaction(async (tx) => {
    const guest = await tx.select({ id: guests.id, allowedGuestCount: guests.allowedGuestCount, slug: invitations.slug })
      .from(guests).innerJoin(invitations, eq(invitations.id, guests.invitationId))
      .where(and(eq(guests.shareToken, input.token), eq(invitations.status, "published"), isNull(invitations.archivedAt))).get();
    if (!guest) return { ok: false as const, message: "Link undangan tidak valid atau undangan tidak lagi aktif" };
    const attendanceCount = input.status === "attending" ? input.attendanceCount : 0;
    if (input.status === "attending" && (!Number.isInteger(attendanceCount) || attendanceCount < 1 || attendanceCount > guest.allowedGuestCount)) {
      return { ok: false as const, message: `Jumlah hadir harus antara 1 dan ${guest.allowedGuestCount} orang` };
    }
    // Keep moderation when a guest updates their response.
    await tx.insert(rsvps).values({ guestId: guest.id, status: input.status, attendanceCount, wish: input.wish })
      .onConflictDoUpdate({ target: rsvps.guestId, set: { status: input.status, attendanceCount, wish: input.wish, respondedAt: new Date() } }).run();
    return { ok: true as const, slug: guest.slug };
  }, { behavior: "immediate" });
}

/** Caller must verify guest-management access before using this mutation. */
export function updateGuestDetails(db: Database, invitationId: string, guestId: string, input: { name: string; partnerName: string | null; allowedGuestCount: number }) {
  return db.transaction(async (tx) => {
    const where = and(eq(guests.id, guestId), eq(guests.invitationId, invitationId));
    if (!await tx.select({ id: guests.id }).from(guests).where(where).get()) return "Tamu tidak ditemukan";
    const rsvp = await tx.select({ attendanceCount: rsvps.attendanceCount }).from(rsvps).where(eq(rsvps.guestId, guestId)).get();
    if (rsvp && rsvp.attendanceCount > input.allowedGuestCount) {
      return `Tamu sudah konfirmasi ${rsvp.attendanceCount} orang; kuota tidak boleh lebih kecil`;
    }
    await tx.update(guests).set(input).where(where).run();
    return null;
  }, { behavior: "immediate" });
}
