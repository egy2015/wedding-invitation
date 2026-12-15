import { timingSafeEqual } from "node:crypto";
import { chmod, rename, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { sql } from "drizzle-orm";
import { env } from "@/env";
import { db } from "@/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Consistent copy of the live database for backups and the laptop → VPS sync.
// libsql does not coordinate locks with other processes, so nothing outside this server may open
// the live SQLite file; backups go through this endpoint (VACUUM INTO on the app's own connection).
// Called from inside the container: wget --header "x-snapshot-token: $SNAPSHOT_TOKEN" http://127.0.0.1:3000/internal/snapshot
export async function POST(request: Request) {
  const expected = process.env.SNAPSHOT_TOKEN ?? "";
  const given = request.headers.get("x-snapshot-token") ?? "";
  if (expected.length < 32 || given.length !== expected.length || !timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
    return new Response(null, { status: 404 });
  }
  const target = join(dirname(env.SQLITE_PATH), "snapshot.sqlite");
  const temporary = `${target}.tmp`;
  await rm(temporary, { force: true });
  await db.run(sql`VACUUM INTO ${temporary}`);
  await chmod(temporary, 0o600); // guest data: owner-only, like the live file
  await rename(temporary, target);
  return Response.json({ file: "snapshot.sqlite" });
}
