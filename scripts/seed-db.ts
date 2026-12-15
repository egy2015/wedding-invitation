import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { backupSqlite, openSqlite } from "../src/db/sqlite.ts";
import { connectDatabase } from "../src/db/client.ts";
import { normalizeEmail } from "../src/lib/access-policy.ts";
import { saveAsset } from "../src/lib/storage.ts";

// Local demo seed: invitation "gaby-afdhal" with prototype photos copied into ASSETS_DIR.
const envFile = process.env.APP_ENV_FILE ?? ".env.local";
if (process.env.APP_ENV_FILE || existsSync(envFile)) process.loadEnvFile(envFile);
const { env } = await import("../src/env.ts");
const { seedContent, seedSlug, seedInvitation } = await import("./seed-data.ts");
const ownerEmail = process.env.SEED_OWNER_EMAIL ?? process.env.ADMIN_EMAIL;
assert(ownerEmail, "Isi ADMIN_EMAIL (atau SEED_OWNER_EMAIL) di .env.local.");

const client = await connectDatabase({ SQLITE_PATH: env.SQLITE_PATH });
try {
  const local = openSqlite(env.SQLITE_PATH);
  try { console.log("Backup sebelum seed:", await backupSqlite(local)); }
  finally { local.close(); }
  await migrate(drizzle(client), { migrationsFolder: "./drizzle/sqlite" });
  const existing = (await client.execute({ sql: "SELECT id FROM invitations WHERE slug = ?", args: [seedSlug] })).rows[0];
  const { content, assets } = seedContent(`/berubah/${seedSlug}`);
  // Existing files may contain owner edits; only copy assets on initial creation.
  for (const path of existing ? [] : assets) {
    await saveAsset(env.ASSETS_DIR, seedSlug, path.split("/"), readFileSync(new URL(`../prototype/assets/${path}`, import.meta.url)));
  }
  await seedInvitation(client, normalizeEmail(ownerEmail), content);
  assert.equal((await client.execute("PRAGMA integrity_check")).rows[0][0], "ok");
  assert.equal((await client.execute("PRAGMA foreign_key_check")).rows.length, 0);
  console.log(`Seed selesai: ${env.SITE_URL}/${seedSlug} (${assets.length} gambar).`);
} finally { client.close(); }
