import { createClient } from "@libsql/client";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

/**
 * Local SQLite file (the app's only database since the move off Turso).
 * openSqlite() (better-sqlite3) creates/validates the private file and sets WAL before libsql
 * opens it. Call this once per process and never while libsql already has the same file open:
 * two SQLite copies in one process do not share POSIX locks (see src/db/index.ts).
 */
export async function connectDatabase(config: { SQLITE_PATH?: string } = { SQLITE_PATH: process.env.SQLITE_PATH }) {
  const { openSqlite } = await import("./sqlite.ts");
  const filename = config.SQLITE_PATH ?? "./data/wedding.sqlite";
  openSqlite(filename).close();
  return createClient({ url: pathToFileURL(resolve(/* turbopackIgnore: true */ filename)).href, timeout: 5000 });
}
