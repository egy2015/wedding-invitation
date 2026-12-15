import "server-only";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { env } from "@/env";
import * as schema from "./schema";
import { connectDatabase } from "./client";

// Exactly one libsql connection per process, shared through globalThis. Next loads this module in
// several bundles (pages, server actions, route handlers); a second connectDatabase() would open
// and close the file with better-sqlite3 (a second SQLite copy in the same process), which drops
// libsql's POSIX locks and deletes its WAL → SQLITE_IOERR / lost writes. The promise (not the
// result) is shared so concurrent module evaluation cannot race.
type Shared = { wedding?: Promise<{ client: Awaited<ReturnType<typeof connectDatabase>> }> };
const shared = globalThis as unknown as Shared;

shared.wedding ??= (async () => {
  const client = await connectDatabase({ SQLITE_PATH: env.SQLITE_PATH });
  // The local SQLite file is migrated on startup (drizzle tracks applied migrations), so a deploy
  // is just "build image, restart". The Docker image ships ./drizzle next to server.js.
  if (process.env.NEXT_PHASE !== "phase-production-build") {
    await migrate(drizzle(client), { migrationsFolder: process.env.MIGRATIONS_DIR ?? "./drizzle/sqlite" });
  }
  return { client };
})();

export const db = drizzle((await shared.wedding).client, { schema });
