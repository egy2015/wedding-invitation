// Restores invitation photos referenced in the database from a local folder (default: the
// prototype assets in this repo, which are the originals the demo/seed uploaded). Needed because
// the old Supabase project is gone. Copies only missing files and reports what is still missing.
//
//   node scripts/restore-assets.ts <data-dir> [source-dir=prototype/assets]
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { createClient } from "@libsql/client";
import { pathToFileURL } from "node:url";
import { assetFile } from "../src/lib/storage.ts";

const [dataDir, source = "prototype/assets"] = process.argv.slice(2);
if (!dataDir) throw new Error("Pakai: node scripts/restore-assets.ts <data-dir> [folder-sumber]");
const db = createClient({ url: pathToFileURL(join(dataDir, "wedding.sqlite")).href });
const refs = new Set<string>();
for (const row of (await db.execute("SELECT draft_content, published_content FROM invitations")).rows) {
  for (const json of [row.draft_content, row.published_content]) {
    for (const match of String(json ?? "").matchAll(/\/berubah\/([a-z0-9-]+)\/([A-Za-z0-9._/-]+)/g)) refs.add(`${match[1]}\n${match[2]}`);
  }
}
db.close();
let copied = 0, present = 0;
const missing: string[] = [];
for (const ref of refs) {
  const [slug, rel] = ref.split("\n");
  const target = assetFile(join(dataDir, "assets"), slug, rel.split("/"));
  if (!target) { missing.push(`/berubah/${slug}/${rel} (path tidak valid)`); continue; }
  if (existsSync(target)) { present++; continue; }
  const from = join(source, rel);
  if (!existsSync(from)) { missing.push(`/berubah/${slug}/${rel}`); continue; }
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(from, target);
  copied++;
}
console.log(JSON.stringify({ references: refs.size, copied, present, missing }));
