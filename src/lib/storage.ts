import { randomBytes } from "node:crypto";
import { mkdir, readdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { assetContentType } from "./asset-path.ts";

// Files live under <ASSETS_DIR>/berubah/<slug>/... (same layout the Supabase bucket used), so
// existing content paths /berubah/<slug>/<file> keep working after migration.
export function assetFile(root: string, slug: string, parts: string[]) {
  if (!assetContentType(slug, parts)) return null;
  const base = resolve(root, "berubah");
  const file = resolve(base, slug, ...parts);
  return file.startsWith(base + sep) ? file : null;
}

/** Atomic write: readers never see a half-written file, overwrites replace in one step. */
export async function saveAsset(root: string, slug: string, parts: string[], bytes: Uint8Array) {
  const file = assetFile(root, slug, parts);
  if (!file) throw new Error("Path aset tidak valid.");
  await mkdir(dirname(file), { recursive: true });
  const temporary = `${file}.${randomBytes(6).toString("hex")}.tmp`;
  await writeFile(temporary, bytes);
  await rename(temporary, file);
  return `/berubah/${slug}/${parts.join("/")}`;
}

/**
 * Archive cleanup: deletes the invitation's own folder (except `keep`) and the referenced files in
 * other folders that no other invitation still uses. Returns the number of files removed.
 */
export async function removeInvitationAssets(root: string, slug: string, keep: string, referenced: Set<string>, usedElsewhere: Set<string>) {
  let removed = 0;
  const own = resolve(root, "berubah", slug);
  const walk = async (directory: string): Promise<string[]> => {
    const entries = await readdir(directory, { withFileTypes: true }).catch(() => []);
    const nested = await Promise.all(entries.map((entry) => entry.isDirectory() ? walk(resolve(directory, entry.name)) : [resolve(directory, entry.name)]));
    return nested.flat();
  };
  for (const file of await walk(own)) {
    if (file === resolve(own, keep)) continue;
    await rm(file, { force: true }); removed++;
  }
  for (const path of referenced) {
    if (usedElsewhere.has(path)) continue;
    const [, , otherSlug, ...parts] = path.split("/");
    if (otherSlug === slug) continue;
    const file = assetFile(root, otherSlug, parts);
    if (file) { await rm(file, { force: true }).then(() => removed++, () => {}); }
  }
  return removed;
}
