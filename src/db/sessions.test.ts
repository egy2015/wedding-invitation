import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { connectDatabase } from "./client.ts";
import * as schema from "./schema.ts";
import { consumeLoginToken, deleteSession, issueLoginToken, LOGIN_TOKEN_MINUTES, sessionEmail } from "./sessions.ts";

test("magic link: sekali pakai, kedaluwarsa, dibatasi, sesi bisa dicabut", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "sessions-"));
  const client = await connectDatabase({ SQLITE_PATH: join(directory, "test.sqlite") });
  t.after(() => { client.close(); rmSync(directory, { recursive: true, force: true }); });
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "./drizzle/sqlite" });
  const now = Date.now();

  const token = await issueLoginToken(db, " Admin@Example.test ", now);
  assert.ok(token);
  const rows = await db.select().from(schema.loginTokens);
  assert.equal(rows[0].email, "admin@example.test");
  assert.notEqual(rows[0].tokenHash, token, "token disimpan sebagai hash");

  const opened = await consumeLoginToken(db, token!, now + 1000);
  assert.equal(opened?.email, "admin@example.test");
  assert.equal(await consumeLoginToken(db, token!, now + 2000), null, "token tidak bisa dipakai dua kali");
  assert.equal(await sessionEmail(db, opened!.session, now + 3000), "admin@example.test");

  const late = await issueLoginToken(db, "late@example.test", now);
  assert.equal(await consumeLoginToken(db, late!, now + (LOGIN_TOKEN_MINUTES + 1) * 60_000), null, "token kedaluwarsa");
  assert.ok(await issueLoginToken(db, "late@example.test", now));
  assert.ok(await issueLoginToken(db, "late@example.test", now));
  assert.equal(await issueLoginToken(db, "late@example.test", now), null, "maksimal 3 link per 15 menit");

  assert.equal(await consumeLoginToken(db, "bukan token", now), null);
  assert.equal(await sessionEmail(db, "x".repeat(43), now), null);
  await deleteSession(db, opened!.session);
  assert.equal(await sessionEmail(db, opened!.session, now + 4000), null, "logout mencabut sesi");
});
