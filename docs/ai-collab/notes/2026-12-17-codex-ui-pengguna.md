# UI undangan dan dashboard

Tombol dashboard dan undangan memakai area sentuh minimal 44 px. Navigasi dashboard dapat membungkus di layar kecil, login menyebut fungsinya, dan daftar undangan menjelaskan langkah berikutnya saat kosong. Form RSVP memakai teks 16 px dan indikator fokus untuk semua input; ketujuh tema berbagi perubahan ini. Isi, status, tamu, dan alur RSVP tidak diubah.

Saat build, Next.js 16.4.3 melaporkan advisory keamanan. `npm audit fix` memperbarui lockfile dalam rentang versi yang sudah diizinkan proyek: Next.js 16.5.2, ws 8.23.3, dan semver 7.8.6. `npm audit --omit=dev` menunjukkan nol kerentanan. Audit penuh masih menunjukkan empat temuan moderate pada esbuild development melalui drizzle-kit; perbaikannya memerlukan perubahan yang berpotensi merusak, tidak dipaksakan.

Build, typecheck, dan 33 tes lulus di salinan terisolasi. Browser memakai tujuh undangan fiktif di SQLite sementara; tidak ada data pelanggan yang dipakai atau diubah.
