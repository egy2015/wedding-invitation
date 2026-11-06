# Deployment undangan di VPS RibuRupa

Target: **https://invitation.riburupa.com**. Undangan publik berada di `/<slug>` (misalnya `/gaby-afdhal`); `/` dan `/home` sengaja 404. Login berada di `/login`.

## Status 7 November 2026

- VPS `www` sudah menjalankan Nginx Docker bersama di port 80/443. Situs `riburupa.com`/`www` dan subdomain lain memiliki virtual host terpisah.
- DNS `invitation.riburupa.com` sudah melewati Cloudflare menuju VPS: tantangan HTTP-01 Certbot berhasil. Sertifikat origin Let's Encrypt khusus subdomain berlaku hingga 4 Februari 2027 dan dicakup oleh cron pembaruan harian `/root/scripts/renew-ssl.sh`.
- Virtual host khusus `invitation.riburupa.com` sudah dipasang di `/root/vps-infra/nginx/conf.d/invitation.conf`; `nginx -t` dan reload lulus. HTTPS Cloudflare ke origin aktif.
- Container `wedding_invitation_app` sudah berjalan dan sehat dengan `SITE_URL=https://invitation.riburupa.com`. Env privat mode 0600 lengkap; koneksi baca Turso, Auth health Supabase, dan akses baca admin Storage berhasil. Tanpa migrasi, seed, atau perubahan data.
- Dari luar, `/login` dan `/gaby-afdhal` memberi 200; `/` dan `/home` 404; dashboard anonim menuju `/login`. Gambar, audio, dan aset statis memberi 200. Callback dengan error kembali ke login domain baru. Situs utama dan Vercel lama tetap 200. Login email admin/petugas belum diverifikasi; custom SMTP belum dikonfirmasi.

## Topologi

`Cloudflare → global_nginx (sertifikat origin) → wedding_invitation_app:3000` pada jaringan Docker `vps_global_net`. Compose undangan berada di repo ini (`compose.vps.yml`); tidak mengubah Compose situs utama. Build memakai Node 22 dan output standalone Next.js. Port aplikasi hanya terbuka di jaringan Docker, tidak di host publik.

Turso tetap menyimpan undangan, tamu, RSVP, dan akses petugas. Supabase tetap menangani Auth serta Storage gambar dan musik. **Jangan jalankan seed, migrasi, atau impor data hanya untuk pindah host.** `SQLITE_PATH` tidak digunakan ketika `TURSO_DATABASE_URL` dan `TURSO_AUTH_TOKEN` tersedia.

## 1. Sediakan env privat

Buat `/root/wedding-invitation/.env.production.local` dengan izin `0600`, tidak masuk Git. Isi dari konfigurasi produksi yang sudah berlaku:

```dotenv
TURSO_DATABASE_URL=libsql://...
TURSO_AUTH_TOKEN=...
SUPABASE_URL=https://....supabase.co
SUPABASE_PUBLISHABLE_KEY=...
SUPABASE_SECRET_KEY=...
ADMIN_EMAIL=...
SITE_URL=https://invitation.riburupa.com
```

`SUPABASE_SECRET_KEY` (atau alias `SUPABASE_SERVICE_ROLE_KEY`) diperlukan untuk upload musik dari dashboard. Aplikasi menerima `SUPABASE_PUBLISHABLE_KEY` sebagai alias kunci publik Auth. Jangan menaruh env dalam Compose, Dockerfile, log, atau dokumen. Docker BuildKit menerima berkas env sebagai secret mount; image hasil build tidak menyimpan berkas tersebut. Env yang sama dipasok ke proses runtime oleh Compose. Periksa nama dan izin berkas tanpa menampilkan nilai: `stat -c '%a %n' .env.production.local`.

## 2. Siapkan callback Supabase

Pada proyek Supabase hosted → **Authentication → URL Configuration**, tambahkan `https://invitation.riburupa.com/auth/callback` ke Redirect URLs. Pemilik mengonfirmasi callback ini telah ditambahkan pada 7 November 2026; keberhasilan login masih perlu diuji. Setelah HTTPS dan login di domain baru teruji, jadikan `https://invitation.riburupa.com` sebagai Site URL. Pertahankan callback lama `https://wedding-invitation-lovat-theta.vercel.app/auth/callback` selama masa rollback.

Magic link harus dimulai dan diselesaikan pada domain yang sama karena verifier PKCE ada di cookie browser. Pengiriman magic link ke petugas di luar tim Supabase memerlukan custom SMTP; statusnya belum dikonfirmasi. Domain web dan sertifikatnya tidak menggantikan konfigurasi SMTP.

## 3. Build dan jalankan

Setelah env dan callback siap, dari `/root/wedding-invitation`:

```bash
docker compose -f compose.vps.yml config --quiet
docker compose -f compose.vps.yml build
docker compose -f compose.vps.yml up -d
docker compose -f compose.vps.yml ps
```

Build awal pada VPS 1 GiB RAM dan disk 20 GiB memerlukan ruang sementara; periksa `df -h /` sebelum build. Cache Docker yang tidak dipakai boleh dibersihkan dengan `docker builder prune`, tanpa menyentuh image/container aktif. Jangan menjalankan `docker compose down` dari `/root/vps-infra`.

## 4. Verifikasi cutover

```bash
curl -I https://invitation.riburupa.com/login
curl -I https://invitation.riburupa.com/gaby-afdhal
curl -I https://invitation.riburupa.com/
curl -I https://riburupa.com/
docker compose -f compose.vps.yml ps
```

Harapkan `/login` dan slug terbit 200, `/` 404, situs utama tetap 200, container sehat. Uji gambar dan musik, link personal `?to=`, RSVP, login admin serta petugas, dan kembali dari `/auth/callback`. Pastikan link salin dashboard dan Open Graph memakai subdomain baru. Cookie Vercel lama tidak berpindah ke subdomain, sehingga pengunjung login lagi; RSVP dari link umum pada browser baru dapat menjadi respons baru.

Pantau log tanpa mencetak env: `docker compose -f compose.vps.yml logs --tail=100 invitation`. Pada deploy kode berikutnya, build ulang image dan jalankan `up -d` hanya pada Compose undangan. Jika nilai env yang dipakai saat build berubah, gunakan `docker compose -f compose.vps.yml build --no-cache invitation` karena isi BuildKit secret tidak menjadi kunci cache.

## DNS dan rollback

Cloudflare saat ini mem-proxy `invitation` menuju VPS. Jangan mengubah record apex, `www`, MX, atau record subdomain lain. Jika perlu kembali ke Vercel, arahkan hanya record `invitation` ke CNAME proyek Vercel `63d20240d6610afa.vercel-dns-017.com` dengan **DNS only**, pastikan domain proyek Vercel tervalidasi dan HTTPS aktif, lalu kembalikan Site URL Supabase dan `SITE_URL` Production Vercel ke `https://wedding-invitation-lovat-theta.vercel.app` jika sebelumnya diubah. Callback lama harus tetap terdaftar. Hentikan hanya container undangan setelah cutover rollback berhasil. Data Turso dan objek Storage tetap sama.
