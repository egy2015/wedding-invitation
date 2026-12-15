import { randomBytes } from "node:crypto";
import { mkdir, rename, writeFile } from "node:fs/promises";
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
