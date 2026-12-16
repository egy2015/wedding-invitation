import type { InvitationContent } from "../features/invitations/content.ts";
import { zonedTimeToUtc } from "./time.ts";

export const ARCHIVE_AFTER_DAYS = 30;
export const ARCHIVE_FILE = "arsip.jpg";

/** When an invitation may be archived: the last event (akad/resepsi, start or end) + 30 days. */
export function archiveDueAt(content: Pick<InvitationContent, "timezone" | "akad" | "resepsi">) {
  const times = [content.akad.startsAt, content.akad.endsAt, content.resepsi.startsAt, content.resepsi.endsAt]
    .filter(Boolean)
    .map((value) => zonedTimeToUtc(value, content.timezone).getTime());
  return new Date(Math.max(...times) + ARCHIVE_AFTER_DAYS * 86_400_000);
}

/** Asset paths (/berubah/<slug>/<file>) referenced by any content JSON. */
export function referencedAssets(...contents: unknown[]) {
  const found = new Set<string>();
  for (const content of contents) {
    for (const match of JSON.stringify(content ?? "").matchAll(/\/berubah\/[a-z0-9-]+\/[A-Za-z0-9._/-]+/g)) found.add(match[0]);
  }
  return found;
}
