// One-time move off hosted services: Turso (data) + Supabase Storage (photos, music) → local
// files on the laptop server. Read-only on the source; refuses to overwrite an existing target.
//
//   APP_ENV_FILE=/path/.env.production.local node scripts/import-hosted.ts <target-dir> [--data-only|--files-only]
//
// Result: <target-dir>/wedding.sqlite and <target-dir>/assets/berubah/<slug>/...
// --files-only needs no npm packages (plain fetch), so it can run on any host that can reach
// Supabase (the laptop's ISP blocks it; run that part on the VPS and rsync the folder over).
import assert from "node:assert/strict";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

if (process.env.APP_ENV_FILE) process.loadEnvFile(process.env.APP_ENV_FILE);
const [target, mode] = process.argv.slice(2);
assert(target, "Pakai: node scripts/import-hosted.ts <folder-tujuan> [--data-only|--files-only]");
mkdirSync(target, { recursive: true, mode: 0o700 });
const result: Record<string, unknown> = { target };
if (mode !== "--files-only") Object.assign(result, await importData());
if (mode !== "--data-only") Object.assign(result, await importFiles());
console.log(JSON.stringify(result));

async function importData() {
const { TURSO_DATABASE_URL, TURSO_AUTH_TOKEN, ADMIN_EMAIL } = process.env;
assert(TURSO_DATABASE_URL && TURSO_AUTH_TOKEN && ADMIN_EMAIL, "Env Turso/ADMIN_EMAIL belum lengkap.");
const sqlitePath = join(target, "wedding.sqlite");
assert(!existsSync(sqlitePath), `${sqlitePath} sudah ada; pilih folder baru.`);
const { createClient: createLibsql } = await import("@libsql/client");
const { drizzle } = await import("drizzle-orm/libsql");
const { migrate } = await import("drizzle-orm/libsql/migrator");
const { connectDatabase } = await import("../src/db/client.ts");
const { normalizeEmail } = await import("../src/lib/access-policy.ts");
const remote = createLibsql({ url: TURSO_DATABASE_URL, authToken: TURSO_AUTH_TOKEN });
const local = await connectDatabase({ SQLITE_PATH: sqlitePath });
await migrate(drizzle(local), { migrationsFolder: "./drizzle/sqlite" });
const counts: Record<string, number> = {};
// Parent tables first so foreign keys hold.
for (const table of ["invitations", "invitation_staff", "guests", "rsvps"]) {
  const localColumns = new Set((await local.execute(`PRAGMA table_info(${table})`)).rows.map((r) => String(r.name)));
  const rows = (await remote.execute(`SELECT * FROM ${table}`)).rows;
  const statements = rows.map((row) => {
    const columns = Object.keys(row).filter((c) => localColumns.has(c));
    return { sql: `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`, args: columns.map((c) => row[c] as never) };
  });
  if (statements.length) await local.batch(statements, "write");
  counts[table] = rows.length;
  const copied = Number((await local.execute(`SELECT count(*) FROM ${table}`)).rows[0][0]);
  assert.equal(copied, rows.length, `Jumlah baris ${table} tidak sama`);
}
// Owners were Supabase user UUIDs; the app now identifies the single admin by email.
const owners = await local.execute({ sql: "UPDATE invitations SET owner_id = ?", args: [normalizeEmail(ADMIN_EMAIL)] });
assert.equal((await local.execute("PRAGMA integrity_check")).rows[0][0], "ok");
assert.equal((await local.execute("PRAGMA foreign_key_check")).rows.length, 0);
remote.close();
local.close();

return { rows: counts, ownersUpdated: owners.rowsAffected };
}

async function importFiles() {
  const { SUPABASE_URL } = process.env;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  assert(SUPABASE_URL && key, "Env SUPABASE_URL/SUPABASE_SECRET_KEY belum lengkap.");
  const base = SUPABASE_URL.replace(/\/$/, "");
  const headers = { apikey: key, authorization: `Bearer ${key}` };
  const call = async (path: string, init: RequestInit = {}) => {
    const response = await fetch(`${base}/storage/v1/${path}`, { ...init, headers: { ...headers, ...init.headers }, signal: AbortSignal.timeout(60000) });
    assert(response.ok, `Supabase ${path}: HTTP ${response.status}`);
    return response;
  };
  const buckets = (await (await call("bucket")).json() as { name: string }[]).map((b) => b.name);
  let files = 0, bytes = 0;
  async function copyFolder(bucket: string, prefix: string) {
    for (let offset = 0; ; offset += 1000) {
      const entries = await (await call(`object/list/${bucket}`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: "name", order: "asc" } }),
      })).json() as { name: string; id: string | null }[];
      for (const entry of entries) {
        const path = `${prefix}/${entry.name}`;
        if (!entry.id) { await copyFolder(bucket, path); continue; } // folder
        const content = new Uint8Array(await (await call(`object/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`)).arrayBuffer());
        const file = join(target, "assets", path);
        assert(file.startsWith(join(target, "assets", "berubah") + "/"), `Path aneh: ${path}`);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, content);
        files++; bytes += content.length;
      }
      if (entries.length < 1000) break;
    }
  }
  for (const bucket of ["wedding-assets", "wedding-music"].filter((b) => buckets.includes(b))) await copyFolder(bucket, "berubah");
  assert(files > 0, "Tidak ada file yang tersalin dari Supabase Storage.");
  return { buckets, files, megabytes: +(bytes / 1048576).toFixed(1) };
}
