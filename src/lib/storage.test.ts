import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { assetFile, saveAsset } from "./storage.ts";
import { looksLikeMp3, sniffImage } from "./asset-upload.ts";

test("aset lokal: path dibatasi ke folder undangan, tulis atomik dan bisa ditimpa", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "assets-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.equal(assetFile(root, "gaby-afdhal", ["..", "x.jpg"]), null);
  assert.equal(assetFile(root, "gaby-afdhal", ["a.exe"]), null);
  assert.equal(assetFile(root, "login", ["a.jpg"]), null, "slug cadangan ditolak");
  assert.equal(await saveAsset(root, "gaby-afdhal", ["audio", "music.mp3"], new Uint8Array([1])), "/berubah/gaby-afdhal/audio/music.mp3");
  await saveAsset(root, "gaby-afdhal", ["audio", "music.mp3"], new Uint8Array([2, 3]));
  assert.deepEqual([...readFileSync(join(root, "berubah/gaby-afdhal/audio/music.mp3"))], [2, 3]);
});

test("unggahan: isi file yang menentukan, bukan nama/tipe", () => {
  assert.equal(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "jpg");
  assert.equal(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), "png");
  assert.equal(sniffImage(new TextEncoder().encode("RIFF1234WEBPVP8 ")), "webp");
  assert.equal(sniffImage(new TextEncoder().encode("<svg onload=alert(1)>")), null);
  assert.ok(looksLikeMp3(new TextEncoder().encode("ID3\x04")));
  assert.ok(looksLikeMp3(new Uint8Array([0xff, 0xfb, 0x90])));
  assert.ok(!looksLikeMp3(new TextEncoder().encode("<html>")));
});
