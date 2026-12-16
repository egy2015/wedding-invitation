// Draft demo invitation per template (slug contoh-<template>), fictional couples and placeholder
// images (no real photos): flat illustrations from PLACEHOLDER_DIR (scripts/placeholder-art.py +
// render-placeholders.sh, <dir>/<theme>/<name>.png) when given, otherwise generated gradients.
// Draft only: visible to admins through Preview.
// Skips slugs that already exist, so it is safe to run again.
//
// Run ONLY while the app is stopped (libsql in the server does not share locks):
//   APP_ENV_FILE=.env.production.local SQLITE_PATH=data/wedding.sqlite ASSETS_DIR=data/assets node scripts/seed-templates.ts
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { connectDatabase } from "../src/db/client.ts";
import { contentSchema } from "../src/features/invitations/content.ts";
import { normalizeEmail } from "../src/lib/access-policy.ts";
import { saveAsset } from "../src/lib/storage.ts";
import { themes } from "../src/templates/themes.ts";

if (process.env.APP_ENV_FILE) process.loadEnvFile(process.env.APP_ENV_FILE);
const owner = process.env.ADMIN_EMAIL;
assert(owner, "ADMIN_EMAIL belum diisi.");
const sqlitePath = process.env.SQLITE_PATH ?? "./data/wedding.sqlite";
const assetsDir = process.env.ASSETS_DIR ?? "./data/assets";

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (bytes: Buffer) => { let c = 0xffffffff; for (const b of bytes) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Vertical gradient with a soft light circle, as PNG (no image library needed). */
function gradientPng(width: number, height: number, top: string, bottom: string, glow: string) {
  const [a, b, g] = [rgb(top), rgb(bottom), rgb(glow)];
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0;
    for (let x = 0; x < width; x++) {
      const t = y / (height - 1);
      const d = Math.hypot(x - width * 0.5, y - height * 0.38) / (width * 0.45);
      const light = Math.max(0, 1 - d) * 0.55;
      for (let c = 0; c < 3; c++) {
        const base = a[c] + (b[c] - a[c]) * t;
        raw[y * (width * 3 + 1) + 1 + x * 3 + c] = Math.round(base + (g[c] - base) * light);
      }
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", header), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const couples: Record<string, { bride: [string, string]; groom: [string, string]; city: string; venue: string; tz: "Asia/Jakarta" | "Asia/Makassar" | "Asia/Jayapura" }> = {
  classic: { bride: ["Siti Rahmawati", "Siti"], groom: ["Fajar Pratama", "Fajar"], city: "Padang", venue: "Gedung Serba Guna Minang", tz: "Asia/Jakarta" },
  elegan: { bride: ["Nadia Putri Anindya", "Nadia"], groom: ["Raka Aditya", "Raka"], city: "Jakarta Selatan", venue: "Grand Ballroom Kencana", tz: "Asia/Jakarta" },
  floral: { bride: ["Ayu Lestari", "Ayu"], groom: ["Dimas Saputra", "Dimas"], city: "Bandung", venue: "Taman Bunga Dago", tz: "Asia/Jakarta" },
  rustic: { bride: ["Maya Anggraini", "Maya"], groom: ["Bayu Nugroho", "Bayu"], city: "Sleman, Yogyakarta", venue: "Joglo Kayu Asri", tz: "Asia/Jakarta" },
  modern: { bride: ["Clara Wijaya", "Clara"], groom: ["Kevin Halim", "Kevin"], city: "Surabaya", venue: "Studio Ruang Putih", tz: "Asia/Jakarta" },
  jawa: { bride: ["Dewi Kartika Sari", "Dewi"], groom: ["Arjuna Wibisono", "Arjuna"], city: "Surakarta", venue: "Pendopo Ageng Sasana", tz: "Asia/Jakarta" },
  samudra: { bride: ["Laras Sekar Sari", "Laras"], groom: ["Rizky Maulana", "Rizky"], city: "Makassar", venue: "Pantai Losari Hall", tz: "Asia/Makassar" },
};

const client = await connectDatabase({ SQLITE_PATH: sqlitePath });
try {
  await migrate(drizzle(client), { migrationsFolder: "./drizzle/sqlite" });
  const made: string[] = [];
  for (const [index, theme] of Object.values(themes).entries()) {
    const slug = `contoh-${theme.id}`;
    if ((await client.execute({ sql: "SELECT 1 FROM invitations WHERE slug = ?", args: [slug] })).rows.length) continue;
    const c = couples[theme.id];
    const { dark, light, accent, soft } = theme.colors;
    const art = (name: string) => process.env.PLACEHOLDER_DIR && join(process.env.PLACEHOLDER_DIR, theme.id, `${name}.png`);
    const image = (name: string, w: number, h: number, top: string, bottom: string) => {
      const file = art(name);
      const bytes = file && existsSync(file) ? readFileSync(file) : gradientPng(w, h, top, bottom, light);
      return saveAsset(assetsDir, slug, ["foto", `${name}.png`], bytes);
    };
    const day = String(10 + index).padStart(2, "0");
    const content = contentSchema.parse({
      timezone: c.tz,
      coverImageUrl: await image("cover", 600, 900, dark, accent),
      coverPortraitUrl: await image("bingkai", 480, 480, accent, dark),
      coverTitle: "", recipientName: "", musicUrl: "",
      bride: { fullName: c.bride[0], nickname: c.bride[1], parents: "Bapak Ahmad & Ibu Aminah (contoh)", birthOrder: "pertama", instagram: "", photoUrl: await image("mempelai-wanita", 480, 640, soft, accent) },
      groom: { fullName: c.groom[0], nickname: c.groom[1], parents: "Bapak Budi & Ibu Ratna (contoh)", birthOrder: "kedua", instagram: "", photoUrl: await image("mempelai-pria", 480, 640, light, dark) },
      quote: { text: "Dan di antara tanda-tanda kekuasaan-Nya ialah Dia menciptakan untukmu pasangan hidup dari jenismu sendiri, supaya kamu merasa tenteram kepadanya.", source: "QS. Ar-Rum: 21", imageUrl: await image("kutipan", 600, 900, accent, dark) },
      akad: { startsAt: `2027-06-${day}T08:00`, endsAt: `2027-06-${day}T10:00`, venue: c.venue, address: `${c.city} (alamat contoh)`, mapsUrl: "", mapImageUrl: "" },
      resepsi: { startsAt: `2027-06-${day}T11:00`, endsAt: `2027-06-${day}T14:00`, venue: c.venue, address: `${c.city} (alamat contoh)`, mapsUrl: "", mapImageUrl: "" },
      galleryUrls: [
        await image("galeri-1", 600, 780, dark, soft),
        await image("galeri-2", 600, 780, accent, light),
        await image("galeri-3", 600, 780, soft, dark),
      ],
      gifts: [{ bank: "Bank Contoh", accountNumber: "1234567890", accountName: `${c.bride[1]} & ${c.groom[1]}` }],
    });
    const json = JSON.stringify(content);
    const now = Date.now();
    await client.execute({
      sql: `INSERT INTO invitations (id, owner_id, template_id, template_version, slug, status, draft_content, published_content, published_at, created_at, updated_at)
            VALUES (?, ?, ?, 1, ?, 'draft', ?, NULL, NULL, ?, ?)`,
      args: [crypto.randomUUID(), normalizeEmail(owner), theme.id, slug, json, now, now],
    });
    made.push(slug);
  }
  assert.equal((await client.execute("PRAGMA foreign_key_check")).rows.length, 0);
  console.log(JSON.stringify({ created: made, skipped: Object.keys(themes).length - made.length }));
} finally { client.close(); }
