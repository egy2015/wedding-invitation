import assert from "node:assert/strict";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { connectDatabase } from "./client.ts";

test("local libSQL preserves private files and enforces foreign keys inside transactions", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "libsql-test-"));
  const filename = join(directory, "test.sqlite");
  const client = await connectDatabase({ SQLITE_PATH: filename });
  t.after(() => { client.close(); rmSync(directory, { recursive: true, force: true }); });
  assert.equal(statSync(filename).mode & 0o777, 0o600);
  assert.equal((await client.execute("PRAGMA foreign_keys")).rows[0][0], 1);
  await client.execute("CREATE TABLE parent (id TEXT PRIMARY KEY)");
  await client.execute("CREATE TABLE child (parent_id TEXT REFERENCES parent(id))");
  const tx = await client.transaction("write");
  try {
    await assert.rejects(() => tx.execute("INSERT INTO child VALUES ('missing')"));
    await tx.rollback();
  } finally { tx.close(); }
});
