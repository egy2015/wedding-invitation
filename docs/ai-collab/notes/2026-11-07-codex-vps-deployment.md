# VPS invitation.riburupa.com — 7 November 2026

Branch: `codex/vps-deployment`, dari `d99215c`.

Pemeriksaan host `www`: KVM Ubuntu, Docker Compose v2.37.3, Nginx container `global_nginx` memakai port 80/443 dan jaringan `vps_global_net`. Situs utama serta beberapa subdomain memiliki virtual host terpisah. Node host v18, sedangkan image `node:22-alpine` tersedia. RAM 1 GiB + swap 2 GiB; disk 20 GiB, sekitar 2,4–4 GiB tersisa selama pekerjaan. Tidak ada `.env.production.local` undangan di VPS.

DNS `invitation` kini diproksi Cloudflare ke VPS. Awalnya HTTPS memberi 526 karena sertifikat origin yang ada tidak memuat subdomain. Uji ACME HTTP-01 berhasil, lalu Certbot menerbitkan sertifikat khusus `invitation.riburupa.com` yang berlaku hingga 4 Februari 2027. Cron root harian sudah menjalankan `/root/scripts/renew-ssl.sh` dan reload Nginx setelah renewal. Virtual host khusus disalin dari `deploy/nginx-invitation.conf` ke `/root/vps-infra/nginx/conf.d/invitation.conf`; `nginx -t` dan reload lulus. HTTPS subdomain sekarang 502 hanya karena upstream belum berjalan. Situs utama tetap 200.

Kode deployment: `compose.vps.yml` membangun image Next.js standalone Node 22 lewat BuildKit secret env, menjalankan user non-root, hanya `expose` port 3000 pada jaringan Docker internal, healthcheck `/login`, batas memori 512 MiB plus swap. `next.config.ts` memilih standalone hanya saat `DEPLOY_TARGET=vps`, sehingga alur Vercel lama tetap kompatibel. Tidak ada migrasi Turso/Storage atau perubahan data produksi.

Validasi dengan env tiruan di `/tmp`: Docker build berhasil, `npm run typecheck` lulus, `npm test` lulus 28/28, Compose config lulus, image runtime `/login` 200 dan `/` 404. `/home` pada uji tiruan memberi 500 karena tidak ada kredensial Turso dan user non-root tidak dapat membuat DB lokal, sesuai tujuan isolasi uji; verifikasi 404 perlu diulang dengan env produksi. Container uji dihentikan. Pemilik menyatakan callback baru telah ditambahkan ke Supabase; login belum diuji.

Handoff: minta pemilik menaruh env Turso/Supabase dan ADMIN_EMAIL produksi pada `.env.production.local` mode 0600. Setelah itu periksa kunci env tanpa mencetak nilai, build ulang dengan Compose, jalankan hanya service undangan, uji `/login`, `/gaby-afdhal`, `/`, `/home`, media, RSVP, login admin/petugas. SITE_URL VPS diaktifkan setelah HTTPS/callback siap. Site URL Supabase dapat diganti sesudah login domain baru berhasil; pertahankan callback Vercel lama untuk rollback. Jangan mengubah DNS apex/www, Compose situs utama, atau data Turso/Storage.

Update sesi lanjut: Pemilik menyediakan `.env.production` dengan mode awal 0644; berkas dipindahkan menjadi `.env.production.local` mode 0600. Turso/URL Supabase/admin/SITE_URL ada, dan query baca Turso berhasil. `SUPABASE_PUBLISHABLE_KEY` dan `SUPABASE_SECRET_KEY` ada sebagai nama tetapi nilainya kosong. Build produksi dibatalkan; dua kunci ini masih diperlukan sebelum service diaktifkan. Tidak ada migrasi atau perubahan data.
