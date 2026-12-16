import "server-only";
import { timingSafeEqual } from "node:crypto";

/** Internal endpoints (snapshot, archive) are called from inside the server with SNAPSHOT_TOKEN. */
export function isInternalToken(given: string | null) {
  const expected = process.env.SNAPSHOT_TOKEN ?? "";
  return !!given && expected.length >= 32 && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}
