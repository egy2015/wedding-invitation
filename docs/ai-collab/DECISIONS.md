# Keputusan

## 016. VPS untuk subdomain undangan (2026-11-07, codex)

**Konteks**: Pemilik meminta deployment VPS. Host `www` sudah memakai Nginx dan jaringan Docker bersama untuk situs RibuRupa; Node host v18, sedangkan aplikasi memerlukan Node >=22.18. DNS `invitation` sudah melewati Cloudflare. Sertifikat origin belum memuat subdomain sehingga Cloudflare memberi 526.
**Keputusan**: Jalankan undangan sebagai container Node 22 terpisah pada `vps_global_net`, dengan Nginx yang sudah ada hanya merutekan host `invitation.riburupa.com`. Build Next.js memakai standalone output khusus target VPS. Sertifikat Let's Encrypt terpisah memakai webroot dan alur pembaruan Certbot yang sudah ada. Turso dan Supabase produksi tetap digunakan melalui env privat pada VPS; tidak ada migrasi database atau Storage. Aktifkan `SITE_URL` dan callback Supabase setelah jalur HTTPS siap.
**Konsekuensi**: DNS subdomain harus mengarah ke VPS melalui Cloudflare, bukan CNAME Vercel lama. Vercel tetap menjadi fallback selama perpindahan; situs apex/www tidak berubah. Container perlu dibangun ulang saat kode atau env build berubah; secret tidak ikut image atau Git.

## 015. Subdomain invitation.riburupa.com (2026-11-06, codex)

**Konteks**: Pemilik meminta repo disiapkan sebagai subdomain RibuRupa dan memilih `invitation.riburupa.com`.
**Keputusan**: Aplikasi tetap pada proyek Vercel wedding-invitation, dengan SITE_URL sebagai origin tunggal untuk link/metadata/callback. SITE_URL dinormalisasi tanpa trailing slash, hanya HTTP(S), tanpa kredensial/path/query/fragment. DNS subdomain ditambahkan melalui Cloudflare sesuai CNAME proyek Vercel. URL produksi lama dipertahankan eksplisit selama persiapan; aktivasi origin baru mengikuti kesiapan DNS, TLS dan allowlist callback Supabase.
**Konsekuensi**: Tidak membutuhkan basePath, perpindahan DB/Storage, perubahan slug, atau cookie bersama domain induk. Route root tetap 404. Login pada domain baru memerlukan sesi baru. SMTP tetap konfigurasi terpisah. Panduan aktivasi dan rollback ada di docs/deploy-riburupa.md.

## 014. Admin tunggal dan petugas tamu per undangan (2026-11-06, codex)

**Konteks**: Pemilik menetapkan satu email admin yang boleh menambahkan email petugas. Petugas langsung mengelola tamu setelah login, sedangkan link undangan tetap publik.
**Keputusan**: Email admin disimpan privat dalam `ADMIN_EMAIL`, sesuai alamat yang diberikan pemilik. Supabase tetap memverifikasi login/email; izin aplikasi berada di tabel SQLite/libSQL `invitation_staff` per undangan dan email ternormalisasi. Hanya admin pemilik undangan yang dapat memberi/mencabut izin. Pemeriksaan server dilakukan pada login, setiap akses dashboard, serta setiap operasi tamu; editor/publikasi/upload musik/pembuatan undangan tetap admin saja. Metadata user bukan sumber hak akses.
**Konsekuensi**: Login menuju `/dashboard`, langsung ke form tamu bila satu undangan tersedia, atau pilihan undangan bila beberapa. Pencabutan izin berlaku pada request berikutnya, termasuk sesi yang masih login. Akun Supabase di luar daftar tidak mendapat akses aplikasi. Login tetap magic link, sehingga pengiriman ke petugas di luar tim Supabase memerlukan SMTP hosted yang sesuai. Tidak mengirim email otomatis saat admin menambahkan izin. Link undangan/RSVP publik tetap tanpa login.

## 013. Unggah dan timpa musik per undangan (2026-11-06, codex)

**Konteks**: Pemilik meminta input file lagu melalui layanan undangan, sistem timpa, dan kontrol mute mengambang.
**Keputusan**: Editor menerima MP3 maksimal 10 MiB. Server memeriksa ownership lalu menerbitkan signed upload untuk satu objek tetap per slug di bucket publik `wedding-music`, tanpa policy tulis publik. File dikirim langsung ke Supabase agar tidak melewati batas body Vercel. URL konten tetap `/berubah/<slug>/audio/music.mp3`; route ini mengarahkan pembacaan langsung ke Storage tanpa cache aplikasi. Bucket musik terpisah agar batas MIME audio tidak memperluas izin bucket gambar. Tombol speaker mengubah mute tanpa menghentikan waktu lagu.
**Konsekuensi**: Upload pengganti langsung menimpa lagu yang dipakai link terbit; pemasangan pertama tetap perlu Simpan Draft dan Publikasikan. Lagu lama tidak dihapus sebelum upload berhasil. Path musik lama tetap kompatibel. Key admin hanya di server, termasuk konfigurasi lokal; tidak ada migrasi DB. Satu format MP3 untuk kompatibilitas browser, tanpa playlist atau histori lagu.

## 012. Satu kartu Tanda Kasih untuk beberapa rekening (2026-11-06, codex)

**Konteks**: Pemilik meminta dua rekening tidak mengulang seluruh kartu dan font nomor rekening diperjelas.
**Keputusan**: Judul dan pengantar Tanda Kasih tampil sekali; setiap rekening menjadi baris di dalam satu kartu, dipisahkan garis dan memiliki tombol salin sendiri. Angka memakai Inter dengan tabular numerals.
**Konsekuensi**: Struktur `gifts` dan editor multi-rekening tetap kompatibel; tanpa migrasi atau perubahan nomor rekening. Kartu disembunyikan bila daftar kosong.

## 011. Nama penerima pada cover undangan publik (2026-10-31, codex)

**Konteks**: Cover publik hanya menampilkan nama pasangan dan "Tamu Undangan"; pemilik ingin menaruh nama tamu/penerima di undangan.
**Keputusan**: Menambah field konten opsional `recipientName` (maks 100, default ""). Cover menampilkan nama tamu dari link personal (`?to=`) bila ada; jika tidak, fallback ke `recipientName`, lalu "Tamu Undangan". Field disimpan lewat `saveDraftAction`/`publishAction` yang sudah ada, tanpa API/DB baru.
**Konsekuensi**: Draft lama tetap valid lewat `.default("")`. Preview owner menampilkan nama penerima asli, bukan placeholder. Link personal tetap menimpa nama ini.

## 010. Daftar ucapan publik client-side dengan infinite scroll (2026-10-31, codex)

**Konteks**: Ucapan sebelumnya dirender server-side sekaligus (maks 50). Pemilik meminta maksimal 5 kartu terlihat lalu infinite scroll, dan ucapan baru langsung muncul setelah submit.
**Keputusan**: Server action `listWishesAction(slug, offset)` memuat halaman 5 item. Client `WishList` memakai `IntersectionObserver` + sentinel untuk memuat halaman berikutnya; `RsvpSection` menaikkan `refreshKey` setiap submit sukses agar ucapan baru langsung tampil. `TemplateProps.wishes` dan `listVisibleWishes` dihapus.
**Konsekuensi**: Ucapan tetap dibaca dari DB per request dan mengikuti moderasi. Kartu di-clamp ke tinggi tetap 99px (judul ellipsis, ucapan 2 baris) agar 5 kartu terlihat konsisten. Tidak ada perubahan schema DB.

## 009. Undangan produksi dan RSVP dari link umum (2026-10-31, codex)

**Konteks**: Pemilik meminta menghapus penyebutan demo/data contoh dan menjadikan konfirmasi kehadiran dinamis.
**Keputusan**: Undangan aktif dipindahkan sekali ke `/gaby-afdhal`, link lama redirect dengan query tetap. Seed baru hanya menginisialisasi undangan tanpa tamu/ucapan/rekening contoh dan tidak menimpa konten existing. Form publik menerima nama dan RSVP; token acak server disimpan pada cookie HttpOnly per undangan agar browser yang sama memperbarui responsnya. Link personal tetap memakai token dan kuota yang ditetapkan owner.
**Konsekuensi**: Nama publik adalah isian tamu, bukan identitas terverifikasi. Cookie hilang/perangkat berbeda membuat respons baru; tidak menggabungkan tamu berdasarkan nama. Ucapan dibaca dari DB dan mengikuti moderasi owner. Validasi input, pemeriksaan status published, transaksi, dan ownership dashboard tetap berlaku. Media lama dipertahankan pada namespace existing agar tidak memutus gambar. Ini pengecualian satu kali atas slug immutable; slug undangan lain tidak berubah. Proteksi volumetrik tetap memerlukan WAF.

## 008. SITE_URL dari domain Vercel bila belum diisi (2026-10-31, codex)

**Konteks**: Build Vercel gagal saat memuat layout karena integrasi Supabase tidak menyediakan SITE_URL.
**Keputusan**: SITE_URL eksplisit tetap utama. Pada Vercel Production, fallback memakai VERCEL_PROJECT_PRODUCTION_URL lalu VERCEL_URL; environment lain memakai VERCEL_URL agar preview tidak mengarah ke produksi. Domain sistem ditambahkan skema HTTPS. Di luar Vercel, SITE_URL tetap wajib diisi.
**Konsekuensi**: Redirect Auth, tautan tamu, dan metadata tetap berasal dari konfigurasi tepercaya, bukan header request. URL salah/localhost tetap ditolak di Vercel. Callback Supabase harus sesuai domain efektif; kredensial Turso tetap diperlukan terpisah.

## 007. Aplikasi penuh di Vercel dengan SQLite remote dan media persisten (2026-10-31, codex)

**Konteks**: Keputusan terakhir pemilik adalah aplikasi penuh di Vercel dengan layanan remote. Path media yang diminta tetap `/berubah/<idUndangan>`.
**Keputusan**: Runtime memakai Drizzle/libSQL: file SQLite privat untuk development, Turso melalui TLS/token privat untuk Vercel. Transaksi write libSQL memakai BEGIN IMMEDIATE, guard ownership tetap berlaku. Supabase hosted menangani Auth dan Storage. Media konten disimpan di bucket `wedding-assets/berubah/<slug>/...`, disajikan melalui route GET/HEAD pada path aplikasi yang sama. Konten menyimpan path relatif; ornamen UI tetap ikut build. Tidak menambah endpoint upload anonim.
**Konsekuensi**: Vercel menolak fallback ke SQLite lokal bila token/URL remote belum tersedia. Migration/seed mendukung env produksi terpisah; backup lokal tidak dianggap backup Turso. Foto dan DB tidak bergantung filesystem deployment. Route media menolak traversal/file executable, meneruskan media dari host Supabase yang dikonfigurasi tanpa mengirim secret key. Akun/layanan hosted perlu dikonfigurasi sebelum deploy.

## 006. Seed prototype lengkap melalui asset server (2026-10-31, codex)

**Konteks**: Pemilik meminta push ke repo GitHub, seed semua teks/foto, dan mencoba Vercel.
**Keputusan**: Seed khusus `demo-gaby-afdhal` memakai teks prototype dan 30 foto galeri, serta foto kutipan dan peta sebagai konten URL opsional. Batas galeri naik menjadi 30. File foto disajikan storage aset; ornamen tetap milik template. Seed membuat contoh tamu/ucapan dengan token acak, tidak menghapus tamu/respons yang ada, dan membuat backup sebelum memperbarui demo. Rekening tetap contoh; musik tidak dibuat karena tidak ada berkas sumber.
**Konsekuensi**: Tambahan field berada dalam JSON konten, tanpa perubahan tabel. Konten lama tetap tampil melalui fallback. Vercel memerlukan SQLite remote dan Auth/storage publik; SQLite lokal tidak dipindah ke filesystem sementara. Perubahan provider menunggu keputusan pemilik dan akses layanan.

## 005. Purge stack database lama setelah cutover (2026-10-31, codex)

**Konteks**: Setelah migrasi SQLite berhasil, pemilik meminta menghapus yang tidak lagi dipakai.
**Keputusan**: Hapus importer PostgreSQL sekali pakai, package postgres, migration/snapshot PostgreSQL lama, variabel koneksi lamanya, dan dependency motion yang tidak diimpor kode. Migration SQLite, backup, test, serta prototype acuan tetap diperlukan. Supabase Auth/storage masih aktif sehingga package/config layanannya dipertahankan.
**Konsekuensi**: Repo hanya menyediakan alur DB SQLite; migration PostgreSQL lama masih ada dalam riwayat Git. Alat impor sekali pakai dihapus setelah data terverifikasi. Database SQLite dan backup tetap disimpan; tidak melakukan drop/reset layanan Supabase yang dipakai login/media.

## 004. SQLite untuk data aplikasi (2026-10-31, codex)

**Konteks**: Pemilik meminta mengganti database dengan SQLite dan menjaga keamanan.
**Keputusan**: Data undangan/tamu/RSVP memakai SQLite melalui Drizzle dan better-sqlite3. Supabase tetap untuk Auth; storage foto tidak berubah. File DB disimpan di direktori privat di luar public, diabaikan Git, dengan foreign keys, WAL, busy timeout, dan transaksi sinkron `BEGIN IMMEDIATE` untuk perubahan kuota/RSVP. Semua akses dashboard tetap melewati guard ownership/auth. Skema SQLite dan migration baru dihasilkan Drizzle; migration PostgreSQL lama tetap disimpan sebagai riwayat.
**Konsekuensi**: Deployment memerlukan Node.js dan disk persisten lokal pada satu host, bukan filesystem sementara/serverless. FK ke `auth.users` tidak tersedia lintas database: owner UUID tetap diverifikasi oleh Supabase Auth dan filter ownership aplikasi; penghapusan akun Auth memerlukan penghapusan data aplikasi tersendiri. Impor data lama dilakukan dari snapshot baca-saja PostgreSQL ke SQLite kosong, mempertahankan UUID, slug, token, dan timestamp tanpa menghapus sumber. Backup harus memakai API SQLite agar konsisten dengan WAL.

## 003. URL publik dan pemisahan konten/template (2026-10-31, codex)

**Konteks**: Pemilik meminta `/:idUndangan` dan 404 pada `/`. Halaman demo root sebelumnya mencampur foto contoh dengan dekorasi UI.
**Keputusan**: `idUndangan` adalah slug publik immutable yang sudah ada; UUID tetap untuk dashboard. Route publik hanya membaca konten published dan memilih UI lewat `templateId`. `/` serta slug tidak ditemukan menampilkan 404 “Undangan tidak ditemukan”. Link lama `/invite/:slug` diarahkan ke URL baru dengan token personal tetap dipertahankan.
**Konsekuensi**: Link dashboard, pembagian undangan, dan invalidasi RSVP mengikuti URL baru. Nama route internal dicadangkan ketika membuat slug. Dekorasi berada di `src/templates/classic/assets/`; foto pasangan/galeri, peta dan rekening berasal dari konten undangan. Tidak ada impor runtime dari `prototype/` atau form RSVP simulasi. Template dipakai bersama halaman publik dan preview pemilik.

Keputusan desain inti ada di `README.md` → "Keputusan desain". Entri di bawah adalah keputusan baru atau perubahan sesudahnya.

Format:

```
## NNN. Judul (YYYY-MM-DD, agen)
Konteks / Keputusan / Konsekuensi
```

## 001. Aturan agen di AGENTS.md, CLAUDE.md hanya mengimpor (2026-10-30, claude)

**Konteks**: Repo dikerjakan oleh Claude Code (membaca `CLAUDE.md`) dan Codex (membaca `AGENTS.md`). Blok `nextjs-agent-rules` di `AGENTS.md` ditulis ulang oleh `next dev`.
**Keputusan**: Aturan bersama ditulis di `AGENTS.md`, di luar blok Next.js. `CLAUDE.md` hanya berisi `@AGENTS.md`.
**Konsekuensi**: Satu sumber aturan untuk kedua agen. `next dev` tidak menimpa bagian di luar penanda (`upsertManagedBlock` hanya mengganti isi di antara marker).

## 002. Foto bingkai & judul cover sebagai konten, bukan aset statis (2026-10-30, claude)

**Konteks**: Cover Figma berisi foto pasangan dalam heksagon dan judul "MAIMBAU BARALEK" (khas Minang).
**Keputusan**: Keduanya jadi field konten opsional (`coverPortraitUrl`, `coverTitle`) dengan `.default("")`. Template jatuh ke `coverImageUrl` dan "Maimbau Baralek" jika kosong. Hanya bouquet dan glow yang menjadi aset statis template (`src/templates/classic/assets/`).
**Konsekuensi**: Tidak perlu migrasi DB (konten berupa jsonb). Draft lama tetap valid. `templateVersion` tidak dinaikkan karena belum ada undangan yang di-publish.

## 003. Lepas dari Supabase/Turso: self-hosted di server RibuRupa + 7 template dari CMS (2026-12-16, claude)

**Konteks**: Pemilik meminta 7 template yang bisa diatur dari CMS RibuRupa dan akses data dipindah ke server RibuRupa (laptop server). Saat dikerjakan, project Supabase sudah hilang (DNS `*.supabase.co` proyek tidak resolve), sehingga login magic link dan foto/lagu di produksi tidak berfungsi.
**Keputusan**:
- Data Turso diimpor ke SQLite lokal (`scripts/import-hosted.ts`). `owner_id` berubah dari UUID Supabase menjadi email admin.
- Auth diganti magic link sendiri lewat email webhook RibuRupa.
- Storage diganti file lokal (`data/assets`). Foto undangan dipulihkan dari `prototype/assets` (`scripts/restore-assets.ts`). Lagu hilang dan harus diunggah ulang oleh pemilik.
- Template: satu layout + 7 tema. CMS hanya mengatur metadata/warna, id template tetap di kode.
- Satu koneksi libsql per proses (lewat `globalThis`). Backup lewat endpoint snapshot, tidak boleh membuka file live dari proses lain.
**Konsekuensi**:
- Dependensi `@supabase/*` dan Vercel dihapus, dan `TURSO_*` hanya dipakai skrip impor.
- Ganti template langsung berlaku di undangan terbit (tanpa versi).
- Ditemukan dan diperbaiki: `better-sqlite3` + libsql dalam satu proses menghapus WAL milik libsql (SQLITE_IOERR); perbandingan `Date` di `where` Drizzle tidak andal pada build produksi, sehingga sekarang memakai milidetik eksplisit.

## 004. Banyak admin dengan cakupan undangan + login Google (2026-12-16, claude)

**Konteks**: Pemilik ingin akun super admin bisa menunjuk admin baru dengan cakupan 1, beberapa, atau semua undangan, termasuk izin mengelola (mencabut) admin lain. Email belum bisa terkirim (SMTP menolak pengirim), sehingga magic link tidak bisa dipakai.
**Keputusan**:
- Super admin tetap dari env `ADMIN_EMAIL`.
- Admin tambahan disimpan di tabel `admins` (`all_invitations`, `can_manage_admins`), dengan cakupan per undangan di `admin_invitations` (cascade).
- `getOwnedInvitation()` sekarang berarti "admin yang boleh mengelola undangan ini", bukan lagi pemilik `owner_id`. `owner_id` hanya mencatat pembuat.
- Login Google memakai OAuth client portal RibuRupa. Klaim `id_token` dicek setelah penukaran code di server, tanpa membuat akun RibuRupa.
**Konsekuensi**:
- Super admin melihat semua undangan, termasuk yang dibuat admin lain.
- Admin terbatas otomatis mendapat akses ke undangan yang dia buat.
- Admin yang boleh kelola admin bisa memberi cakupan "semua" (dianggap orang tepercaya).

## 005. Arsip otomatis 30 hari setelah acara (2026-12-16, claude)

**Konteks**: Undangan punya masa pakai. Pemilik ingin aset dihapus setelah hari H + 30 hari dan diganti satu screenshot sebagai arsip, dengan halaman arsip publik dan data tamu tetap disimpan.
**Keputusan**:
- Hari H = acara terakhir antara akad dan resepsi, termasuk jam selesai, menurut zona waktu acara.
- Hanya undangan terbit yang diarsipkan.
- Screenshot diambil di server dengan Chrome headless lewat CDP (Node bawaan, tanpa dependensi), dari halaman render internal tanpa sampul.
- App menandai arsip lebih dulu, lalu menghapus file. File yang masih dirujuk undangan lain tidak dihapus.
- Cron berjalan setelah backup harian, sehingga file asli masih ada di backup 30 hari.
**Konsekuensi**:
- Arsip tidak bisa dibatalkan dari dashboard: edit, publish, ganti template, dan unggah ditolak.
- Pemulihan hanya dari backup.
