import assert from "node:assert/strict";
import { test } from "node:test";
import { archiveDueAt, referencedAssets } from "./archive.ts";

const event = (startsAt: string, endsAt = "") => ({ startsAt, endsAt, venue: "v", address: "a", mapsUrl: "", mapImageUrl: "" });

test("arsip: acara terakhir + 30 hari, sesuai zona waktu acara", () => {
  const due = archiveDueAt({ timezone: "Asia/Jakarta", akad: event("2027-06-10T08:00", "2027-06-10T10:00"), resepsi: event("2027-06-09T11:00", "2027-06-11T14:00") });
  assert.equal(due.toISOString(), "2027-07-11T07:00:00.000Z", "11 Jun 14.00 WIB (07.00 UTC) + 30 hari");
  const wita = archiveDueAt({ timezone: "Asia/Makassar", akad: event("2027-01-01T08:00"), resepsi: event("2027-01-01T19:00") });
  assert.equal(wita.toISOString(), "2027-01-31T11:00:00.000Z");
});

test("arsip: path aset diambil dari konten draft/terbit", () => {
  const refs = referencedAssets({ coverImageUrl: "/berubah/demo-a/cover.jpg", galleryUrls: ["/berubah/a/foto/x.png"] }, { musicUrl: "/berubah/a/audio/music.mp3" }, null);
  assert.deepEqual([...refs].sort(), ["/berubah/a/audio/music.mp3", "/berubah/a/foto/x.png", "/berubah/demo-a/cover.jpg"]);
});
