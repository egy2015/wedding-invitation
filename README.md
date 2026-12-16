# Wedding Invitation Platform

Next.js App Router + SQLite lokal (libSQL/Drizzle), **self-hosted penuh** di server RibuRupa. Modular monolith dengan pemisahan per domain di `src/features`.

## Arsitektur sekarang (sejak 16 Des 2026)

> Bagian lain di README ini yang menyebut Supabase, Turso, atau Vercel adalah **riwayat**. Project Supabase lama sudah tidak ada (DNS-nya hilang), dan semuanya dipindah ke server sendiri. Lihat `docs/ai-collab/DECISIONS.md` #003.

- **Data**: satu file SQLite `data/wedding.sqlite`. Migrasi Drizzle dijalankan otomatis saat server start.
- **Login**: magic link buatan sendiri (`src/db/sessions.ts`). Token disimpan sebagai hash SHA-256, berlaku 15 menit, sekali pakai, maksimal 3 link per 15 menit. Sesi 30 hari di cookie HttpOnly `inv_session`. Email dikirim lewat email webhook RibuRupa (`EMAIL_WEBHOOK_URL`). `GET /auth/callback` hanya menampilkan tombol (aman dari pemindai email), dan token dipakai saat `POST`.
- **Foto & lagu**: disimpan di `data/assets/berubah/<slug>/...` dan disajikan oleh `/berubah/...` (mendukung Range). Unggah dari editor lewat `POST /dashboard/invitations/<id>/upload` (khusus admin), dengan validasi isi file (JPG/PNG/WEBP ≤ 8 MB, MP3 ≤ 10 MB).
- **7 template**: satu layout (`ClassicTemplate`) dengan 7 tema (`src/templates/themes.ts`): Minang Klasik, Elegan Emas, Floral Pastel, Rustic Kraft, Modern Minimalis, Jawa Sogan, Biru Samudra. Nama, deskripsi, aktif/nonaktif, urutan, dan 4 warna utama diatur di **CMS RibuRupa → Template undangan** (`CMS_URL`, cache 60 detik, kembali ke bawaan kode bila CMS mati). Admin memilih template per undangan di halaman Edit, dan bisa preview tiap template dengan `?template=<id>`.
- **Admin**: super admin = `ADMIN_EMAIL` (env, tidak bisa dicabut dari web). Super admin, atau admin yang diberi izin "kelola admin", bisa menambah admin di **Dashboard → Admin** (`/dashboard/admins`). Cakupan tiap admin: semua undangan atau undangan tertentu. Admin terbatas otomatis mendapat akses ke undangan yang dia buat. Tabel `admins` + `admin_invitations`. Semua akses dicek per request (`src/db/access.ts`).
- **Login**: "Masuk dengan Google" (OAuth client portal RibuRupa, `GOOGLE_CLIENT_ID/SECRET`). Google hanya membuktikan email; izin tetap dari admin/petugas. Magic link email tetap tersedia bila SMTP berfungsi.
- **Contoh template**: `scripts/seed-templates.ts` membuat 7 undangan **draft** `contoh-<template>` (pasangan fiktif). Gambarnya berupa ilustrasi kartun flat dari `scripts/placeholder-art.py` (SVG, warna mengikuti tema, berhijab/peci sesuai template) yang di-render dengan `scripts/render-placeholders.sh` (Chrome headless), lalu dipakai lewat `PLACEHOLDER_DIR`. Tanpa `PLACEHOLDER_DIR`, gambarnya gradasi. Jalankan seed hanya saat app mati.
- **Arsip otomatis**: 30 hari setelah acara terakhir (akad/resepsi), `scripts/archive-due.mjs` (cron server, Chrome headless) memotret undangan terbit satu halaman penuh. App menyimpannya sebagai `arsip.jpg`, menghapus foto/lagu (kecuali file yang masih dipakai undangan lain), lalu link undangan dan link tamu menampilkan halaman arsip. Data tamu, RSVP, dan ucapan tetap disimpan. RSVP dan edit dikunci. Endpoint internal: `GET/POST /internal/archive`, `/internal/render/<id>` (token `SNAPSHOT_TOKEN`).
- **Backup/sinkron**: libsql di server tidak berbagi lock dengan proses lain. **Jangan membuka file DB live dari luar.** Pakai `POST /internal/snapshot` (header `x-snapshot-token: $SNAPSHOT_TOKEN`, dari dalam container), yang menulis `data/snapshot.sqlite`. Script `db:backup`/`db:seed`/`db:migrate`/`import-hosted`/`restore-assets` hanya dijalankan saat app mati.
- **Deploy**: `compose.vps.yml` (container user `node` uid 1000, `./data` di-bind). Di server RibuRupa, laptop server adalah server utama dan VPS menjadi cadangan baca-saja (lihat repo `vps-deployment-handoff`).


## Setup

Panduan langkah demi langkah dan perintah `make seeded`: [readme-howto.md](readme-howto.md).

```bash
cp .env.example .env.local      # isi semua variabel
npm install
npm audit                       # lihat Security untuk temuan yang sudah diketahui
npm run db:migrate              # terapkan drizzle/sqlite/*.sql ke SQLITE_PATH
npm run dev
```

Gunakan Node.js >=22.18. `SQLITE_PATH` default `./data/wedding.sqlite`; folder baru dibuat privat (0700), file DB 0600. Jika direktori sudah ada, atur `chmod 700 data` terlebih dahulu. Path di `public/`, `out/`, atau `.next/` ditolak. File DB, WAL, backup, dan environment tidak masuk Git maupun file tracing deployment Next.js.

Setelah mengubah `src/db/schema.ts`, jalankan `npm run db:generate` untuk membuat migration baru, lalu `npm run db:migrate`. Migrasi membuat backup konsisten terlebih dahulu jika tabel aplikasi sudah ada. Seluruh migration aktif berada di `drizzle/sqlite/`.

### Scripts

| Script | Fungsi |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Unit test (`node --test`) |
| `npm run db:generate` / `db:migrate` | Generate migration Drizzle / jalankan migration SQLite dengan backup |
| `npm run db:backup` | Backup SQLite lokal dengan backup API, termasuk transaksi di WAL; bukan backup Turso |
| `npm run db:seed` | Inisialisasi undangan lengkap dan upload 37 gambar ke server aset Supabase Storage |

Supabase Auth: aktifkan Email provider (magic link), set **Site URL** = `SITE_URL`, dan tambahkan `${SITE_URL}/auth/callback` ke Redirect URLs.

Isi `ADMIN_EMAIL` secara privat dengan email admin yang ditetapkan pemilik. Hanya email ini dapat mengelola konten dan memberikan akses petugas pada undangan miliknya. Setelah login, `/dashboard` langsung membuka form/daftar tamu bila satu undangan tersedia; jika beberapa, tampil pilihan undangan. Admin membuka **Akses Petugas** dari halaman tamu, menambahkan email, lalu membagikan `/login`. Tidak ada email otomatis saat izin ditambahkan. Petugas hanya dapat mengelola tamu/ucapan pada undangan yang ditetapkan; pencabutan izin berlaku pada request berikutnya, termasuk sesi lama. Link undangan dan RSVP publik tetap tanpa login.

Email login harus diverifikasi oleh Supabase (`email_confirmed_at`); metadata profil tidak menentukan peran. `invitation_staff` berada di SQLite/libSQL, bukan tabel Supabase. Akun yang dibuat langsung lewat Supabase tetap tidak mendapat akses aplikasi tanpa izin admin. Untuk mengirim magic link ke email di luar tim proyek, konfigurasikan [custom SMTP Supabase](https://supabase.com/docs/guides/auth/auth-smtp); SMTP bawaan bukan pengiriman email produksi. Pengujian login/email hosted belum diverifikasi.

### Inisialisasi undangan

Setelah `npm run db:migrate`, jalankan `npm run db:seed`. Seed menginisialisasi **hanya** `/gaby-afdhal` jika belum ada, dengan teks acara dari prototype dan 37 gambar (termasuk 30 galeri). Tidak membuat tamu, RSVP, ucapan, atau rekening contoh. Pengulangan seed mempertahankan konten, status terbit, gambar, tamu, dan respons existing. Musik kosong karena prototype tidak menyertakan berkas audio.

Pada DB baru, isi `SEED_OWNER_ID` dengan UUID akun Supabase Auth yang sudah ada, atau `SEED_OWNER_EMAIL` untuk mencari/membuat akun owner. Akun baru belum terverifikasi, tanpa password dan tanpa pengiriman email otomatis; login tetap memerlukan magic link. Owner undangan lama dipertahankan dan diverifikasi; seed menolak mengambil alih undangan milik akun lain.

Media disimpan di bucket publik `wedding-assets` pada `SUPABASE_URL`, dengan prefix `berubah/gaby-afdhal/`. URL aplikasi berbentuk `/berubah/<idUndangan>/<file>`; `idUndangan` tetap slug. Route GET/HEAD meneruskan media dari Storage dengan allowlist tipe/path, tanpa memberikan secret key ke pengunjung. Gambar tersedia setelah deploy ulang dan tidak memerlukan rebuild saat file baru ditambahkan. Saat mengganti gambar, gunakan nama file baru dan perbarui konten agar cache langsung memakai versi baru.

Saat lokal, CLI Supabase menyediakan kunci tanpa menuliskannya ke repo. Saat hosted, isi `SUPABASE_SERVICE_ROLE_KEY` atau `SUPABASE_SECRET_KEY` melalui environment privat untuk seed; jangan memakai awalan `NEXT_PUBLIC_`. Seed memeriksa gambar sebelum menyimpan DB. `R2_PUBLIC_URL` tidak dipakai lagi. Gambar konten tetap terpisah dari ornamen UI template.

Musik di editor memakai **pilih file MP3, maksimal 10 MB**. Key admin tersebut juga diperlukan oleh server aplikasi untuk membuat izin upload setelah memeriksa pemilik undangan. File dikirim langsung ke Supabase dengan signed URL, ke satu objek `wedding-music/berubah/<slug>/audio/music.mp3`. Bucket dibuat otomatis pada upload pertama, hanya menerima `audio/mpeg` maksimal 10 MiB, tanpa policy tulis publik. Pengganti **menimpa lagu yang sudah terbit**; pemasangan pertama memerlukan Simpan Draft → Publikasikan. URL lama tetap didukung. Playback baru mengambil file terbaru; tab yang sedang memutar perlu dimuat ulang. Setelah Buka Undangan, tombol speaker mengambang membisukan/menyalakan audio tanpa menghentikan lagu.

Halaman yang sudah di-cache perlu diterbitkan ulang lewat dashboard pemilik setelah seed. Form RSVP tersedia juga di link umum. Tamu mengisi nama, kehadiran, jumlah (1–20), dan ucapan. Cookie HttpOnly per undangan memungkinkan pembaruan respons pada browser yang sama. Link personal dari dashboard tetap mengikuti kuota owner. Ucapan terbaru yang tidak dimoderasi dibaca dari DB dan dimuat bertahap di bawah form (maksimal 5 kartu terlihat, infinite scroll); tidak ada ucapan contoh.

### Deployment dan backup

Target produksi baru: **invitation.riburupa.com** di VPS, kini live melalui Cloudflare, Nginx dan container Next.js. Env Turso/Supabase tetap privat di VPS; database dan Storage tidak dipindahkan. Callback Auth baru sudah ditambahkan oleh pemilik, tetapi login email pada domain baru belum diuji. Lihat [panduan deployment RibuRupa](docs/deploy-riburupa.md) untuk pengujian dan rollback. Vercel lama tetap aktif selama perpindahan; origin aplikasi diatur melalui `SITE_URL`.

GitHub: `https://github.com/this-egy2015/wedding-invitation`; push SSH ke `main` sudah berhasil. Untuk aplikasi penuh di Vercel, isi `TURSO_DATABASE_URL` dan `TURSO_AUTH_TOKEN` serta Supabase hosted dan `SITE_URL`. Runtime menolak fallback file lokal di Vercel. Lihat [alur remote](readme-howto.md#aplikasi-penuh-di-vercel). [Vercel tidak menyediakan persistensi file SQLite lokal](https://vercel.com/kb/guide/is-sqlite-supported-in-vercel). `.vercelignore` mengecualikan environment privat, DB/backup, dan konfigurasi editor saat upload source.

`make seed-remote` membaca `.env.production.local`, menjalankan migration SQLite yang sama ke Turso, lalu seed dengan owner Auth hosted yang valid dan upload foto ke Storage hosted. Tidak mengimpor data/tamu lokal otomatis ke produksi. Backup/export Turso perlu disiapkan lewat layanan Turso sebelum mengubah data produksi; `db:backup` sengaja menolak target remote. Storage juga perlu dicadangkan terpisah. Integrasi Vercel Supabase dapat memakai `SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; keduanya diterima sebagai alias key publik Auth.

Untuk mode file SQLite lokal, jalankan pada server Node.js dengan disk lokal persisten; mount direktori SQLite ketika memakai container. Gunakan satu host untuk file DB ini. Jangan menaruhnya pada filesystem sementara/serverless atau berbagi file lewat network filesystem: [WAL memerlukan proses pada host yang sama](https://sqlite.org/wal.html). Backup di `data/backups/` juga privat; salin backup hasil `npm run db:backup` ke penyimpanan terpisah sesuai jadwal operasional. Jangan sekadar menyalin file `.sqlite` saat aplikasi aktif karena transaksi terbaru dapat berada di WAL.

Untuk pemulihan, hentikan semua proses aplikasi, simpan set DB/WAL/SHM lama untuk rollback, lalu pulihkan snapshot backup ke `SQLITE_PATH` tanpa membawa sidecar WAL/SHM dari DB sebelumnya. Pastikan izin folder 0700/file 0600, jalankan migrasi yang diperlukan, dan hidupkan kembali aplikasi. Proteksi file ini bukan enkripsi; gunakan enkripsi disk/backup jika dibutuhkan.

## Struktur

```
src/
  app/                      routes (PRD §3)
    [idUndangan]            halaman publik berdasarkan slug, ?to=<token> untuk personalisasi
    invite/[slug]           redirect kompatibilitas ke /:idUndangan
    dashboard/invitations   list, new, [id]/edit, [id]/preview, [id]/guests, [id]/guests/[guestId]
  features/
    invitations/            content schema (Zod), queries (ownership guard + public cache), actions
    guests/                 queries, actions (token, kuota)
    rsvp/                   upsert RSVP + wish
  templates/                registry template (kode) + template "classic"
  db/                       Drizzle schema & client
  lib/                      auth (requireUser), supabase client, util zona waktu
```

## Keputusan desain

- **Akses dashboard**: `requireUser()` memverifikasi user/email Supabase dan allowlist admin/petugas. `getOwnedInvitation()` tetap admin saja dan memfilter `owner_id`; operasi tamu memakai `getGuestManagementInvitation()` yang memeriksa email petugas untuk undangan itu melalui `requireUser()`. Semua action memeriksa ulang izin. Proxy hanya me-refresh session. UUID owner dipertahankan saat impor.
- **Batas akses SQLite**: modul DB ditandai `server-only`, file privat, query terparameterisasi, foreign keys aktif di setiap koneksi, serta constraint status/token/kuota/JSON di database. Tidak ada Data API SQLite publik atau RLS. Foreign key ke `auth.users` tidak bisa lintas database; penghapusan akun Supabase perlu disertai penghapusan data aplikasi secara terpisah.
- **Caching publik**: konten published di-cache per slug (`unstable_cache` + tag). `publish`/`unpublish` memanggil `updateTag`. Tamu dan ucapan dibaca per request, sehingga token tidak pernah masuk cache.
- **Route publik**: `/:idUndangan` memakai slug immutable (contoh `/fajar-nadya`), bukan UUID internal dashboard atau ID template. `/`, `/home`, dan slug tidak terbit/tidak dikenal menampilkan 404 “Undangan tidak ditemukan”. `/invite/:slug` mengarahkan ke route baru sambil mempertahankan token. `/login` hanya diakses lewat URL langsung, tanpa tautan dari undangan.
- **RSVP publik**: nama adalah isian pengunjung, bukan identitas terverifikasi. Tidak melakukan deduplikasi berdasarkan nama. Respons dikenali lewat cookie HttpOnly, SameSite=Lax, Secure pada HTTPS. Browser/perangkat baru atau cookie dihapus berarti respons baru. Moderasi ucapan tetap berlaku.
- **Daftar ucapan publik**: ucapan yang lolos moderasi dimuat client-side per halaman 5 item lewat `listWishesAction`; `WishList` memakai `IntersectionObserver` untuk infinite scroll, dan `RsvpSection` me-refresh daftar segera setelah submit sukses. Kartu ucapan di-clamp ke tinggi tetap agar maksimal 5 kartu terlihat.
- **Token tamu**: 128-bit random (`base64url`, 22 karakter). `Referrer-Policy: no-referrer` di seluruh route agar token tidak bocor ke Maps/R2.
- **Slug immutable** setelah dibuat. Pengecualian satu kali: undangan awal dipromosikan ke `/gaby-afdhal`; `/demo-gaby-afdhal` redirect permanen sambil mempertahankan query. Media existing tetap pada namespace lama agar link gambar tidak putus.
- **Template di kode, bukan tabel**: `invitations.template_id` + `template_version` merujuk ke `src/templates/index.ts`. Menambah template tidak mengubah skema DB.
- **UI dan konten terpisah**: template `classic` mengikuti Frame 1/2 prototype, dengan CSS Module dan komponen React. Ornamen berada di `src/templates/classic/assets/` ([inventaris](src/templates/classic/assets/README.md)); foto dan informasi pasangan berasal dari konten slug yang dibuka. Prototype HTML/JS bukan runtime aplikasi. Cover meluncur vertikal 1,5 detik lalu dilepas; bagian undangan memakai scroll biasa.
- **Tanda Kasih**: semua rekening berada dalam satu kartu dengan satu judul/pengantar; setiap rekening memiliki tombol salin sendiri. Nomor memakai font Inter dan angka tabular agar mudah dibaca.
- **Nama penerima cover**: field konten opsional `recipientName` menampilkan nama penerima di cover link umum sebagai "Kepada Yth. [nama]"; jika kosong, "Tamu Undangan". Link personal `?to=` tetap menimpa nama ini.
- **Status `pending`** tidak disimpan; tamu tanpa baris `rsvps` dianggap pending.
- **Waktu acara** disimpan sebagai wall-clock lokal + zona IANA (`timezone`). Countdown dihitung di server ke epoch absolut.
- **Kuota**: RSVP dan perubahan kuota memakai transaksi write libSQL (`BEGIN IMMEDIATE`) dengan operasi async yang ditunggu. Kuota tidak bisa diturunkan di bawah jumlah yang sudah dikonfirmasi; perubahan RSVP tidak membuka kembali ucapan yang dimoderasi. Mode file lokal memakai WAL dan busy timeout 5 detik.

## Belum dikerjakan (sengaja / butuh keputusan)

- **Upload gambar dari dashboard**: belum dibuat. Seed/admin menaruh gambar di Storage; editor menerima path `/berubah/<slug>/<file>`. Musik sudah dapat diunggah sebagai file MP3.
- **Rate limiting**: belum ada di level aplikasi. Aturan WAF perlu mencakup POST RSVP pada route publik `/:idUndangan`. Respons terbatas satu baris per token, tetapi form umum dapat membuat tamu baru. Honeypot bukan pengganti rate limit WAF.
- **shadcn/ui**: dashboard masih Tailwind biasa. Jalankan `npx shadcn@latest init` bila ingin migrasi.
- Penjadwalan backup off-host dan monitoring belum otomatis; alat snapshot SQLite tersedia melalui `npm run db:backup`.

## Security

Migrasi SQLite (2026-10-31) diuji dengan better-sqlite3 13.0.3 / SQLite 3.53.4. `npm audit --omit=dev --registry=https://registry.npmjs.org` tidak menemukan vulnerability runtime. Pengujian DB mencakup file privat, penolakan path publik/symlink, constraint/FK/cascade, token invalid, upsert/moderasi, rollback penurunan kuota, backup, dan persaingan transaksi pada koneksi terpisah. [Drizzle SQLite](https://orm.drizzle.team/docs/sqlite/get-started-sqlite) dan [foreign key SQLite](https://sqlite.org/foreignkeys.html) menjadi referensi konfigurasi.

Batas minimum versi (dicek 2026-10-30 via sumber pihak ketiga; konfirmasi ulang ke advisory vendor):

| Package | Minimum | Alasan |
|---|---|---|
| next | 16.4.3 | RCE Image Optimizer SVG (CVE-2026-96889), RCE `use cache` (GHSA-673q-mjm6-r5xr), DoS Server Actions (GHSA-p3m5-59mp-jv5r). Line 15 EOL. |
| sharp | 0.35.5 | Terkait RCE SVG di atas (via `overrides`). |
| drizzle-orm | 0.45.2 | CVE-2026-39356, SQL injection via `sql.identifier()`/`.as()`. Kode ini tidak memakai identifier dinamis. |
| @supabase/auth-js | 2.69.1 | CVE-2025-48370 (transitive via supabase-js). |

Versi lain belum diverifikasi terhadap registry. Jalankan `npm audit` setelah install, lalu commit `package-lock.json`.

Temuan audit yang sudah diketahui (2026-10-30): 4 moderate dari `esbuild <=0.24.2` lewat `drizzle-kit` (dev dependency, GHSA-67mh-4wv8-2f99). Tidak masuk bundle produksi. Jangan jalankan `npm audit fix --force` karena akan menurunkan drizzle-kit ke 0.18.1.

## Kolaborasi AI (Claude Code & Codex)

Repo ini dikerjakan oleh Claude Code dan Codex.

- `AGENTS.md`: aturan bersama untuk semua agen (Codex membacanya langsung).
- `CLAUDE.md`: hanya mengimpor `AGENTS.md` untuk Claude Code.
- `docs/ai-collab/`: ruang berbagi pikiran antar-agen, berisi board status/handoff, log keputusan, dan catatan. Lihat `docs/ai-collab/README.md`.
