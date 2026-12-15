# Panduan Deploy (online-kan) – Divisi Alumunium

Tujuan: website berjalan di internet dengan HTTPS, pembayaran aktif, email terkirim, dan data tercadangkan.
Perkiraan waktu: 1–2 jam bila domain dan VPS sudah ada.

> **Status berkas ini:** perintah Docker/Nginx di bawah ditulis mengikuti praktik standar, tetapi **belum pernah dijalankan** di server sungguhan (mesin pengembangan tidak memiliki Docker/Nginx). Aplikasinya sendiri sudah diuji dalam mode produksi di database kosong (`npm run build` → `npm start` → `npm run test:produksi`). Jalankan satu putaran uji pesanan di server (langkah 9) sebelum membuka ke pelanggan.

## 0. Yang harus disiapkan

| Kebutuhan | Keterangan |
|---|---|
| VPS | Ubuntu 22.04/24.04, minimal 1 vCPU, 2 GB RAM, disk 20 GB |
| Domain | Arahkan **A record** domain ke IP VPS |
| Email SMTP | Gmail (App Password), atau layanan lain. **Wajib**: tanpa ini pembeli tidak menerima tautan pesanan |
| Rekening bank usaha | Untuk transfer manual |
| Akun Midtrans (opsional) | Untuk VA/e-wallet/QRIS otomatis. Boleh menyusul |

## 1. Pasang Docker, Nginx, Certbot

```bash
sudo apt update && sudo apt install -y docker.io docker-compose-v2 nginx certbot python3-certbot-nginx
sudo systemctl enable --now docker nginx
```

## 2. Salin proyek ke server

```bash
sudo mkdir -p /opt/divisi-alumunium && sudo chown $USER /opt/divisi-alumunium
# dari komputer Anda (kecuali node_modules, .next, *.db, .env):
rsync -av --exclude node_modules --exclude .next --exclude '*.db*' --exclude .env --exclude backups --exclude bukti-bayar ./ user@IP-SERVER:/opt/divisi-alumunium/
cd /opt/divisi-alumunium
```

## 3. Isi `.env`

```bash
cp .env.example .env
nano .env
```
Isi minimal: `PAYLOAD_SECRET` (buat dengan perintah di komentar berkas), `NEXT_PUBLIC_SERVER_URL=https://DOMAIN-ANDA.COM`, blok SMTP, `EMAIL_NOTIFIKASI`. Jangan isi `PEMBAYARAN_SIMULASI`. Simpan file `.env` ini di tempat aman: `PAYLOAD_SECRET` hilang = semua orang harus login ulang, dan berkas ini tidak ikut cadangan.

## 4. Jalankan

```bash
docker compose up -d --build        # build pertama ±5–10 menit
docker compose logs -f app          # tunggu "Ready"; Ctrl+C untuk keluar
```
Saat pertama jalan, **tabel database dibuat otomatis lewat migrasi** (`src/migrations`).

## 5. Buat akun pemilik + data awal

```bash
docker compose run --rm -e ADMIN_EMAIL=pemilik@domainanda.com -e ADMIN_PASSWORD='SandiKuat-Minimal10' -e ADMIN_NAME='Nama Pemilik' app npm run seed
```
Ini membuat satu akun **developer** (pemilik) dan isi awal website. Tidak ada akun demo. Setelah login di `/admin`, buat akun **admin/staf** dari *Pengaturan → Pengguna*.

## 6. HTTPS lewat Nginx

```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/divisi-alumunium
sudo sed -i 's/DOMAIN-ANDA.COM/domainanda.com/g' /etc/nginx/sites-available/divisi-alumunium
sudo ln -s /etc/nginx/sites-available/divisi-alumunium /etc/nginx/sites-enabled/
sudo certbot --nginx -d domainanda.com        # sertifikat gratis + perpanjangan otomatis
sudo nginx -t && sudo systemctl reload nginx
```
Kalau `certbot` mengeluh sertifikat belum ada saat `nginx -t`, aktifkan dulu blok port 80 saja, jalankan certbot, lalu aktifkan blok 443.
**Jangan hapus** baris `proxy_set_header X-Real-IP $remote_addr;` di konfigurasi: itu yang mencegah pemalsuan alamat IP untuk menghindari batas spam (temuan T-2). Port 3000 hanya terikat ke `127.0.0.1`, jadi tidak terbuka ke internet.

Firewall: `sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable`.

## 7. Atur pembayaran di panel

Login `https://domainanda.com/admin` → *Pengaturan → Pengaturan pembayaran*:
- Isi **rekening** (bank, nomor, atas nama). Tanpa ini dan tanpa Midtrans, pembeli melihat "Cara pembayaran belum diatur" (dasbor admin juga menampilkan peringatan kuning sampai pengaturan lengkap).
- Atur persen DP default (50%) dan batas waktu bayar (48 jam).

**Midtrans (opsional):**
1. Dashboard Midtrans → Settings → Access Keys → salin *Server Key*.
2. Settings → Configuration → **Payment Notification URL**: `https://domainanda.com/transaksi/midtrans`.
3. Di `.env`: `MIDTRANS_SERVER_KEY=...`. Awali dengan kunci **Sandbox** + `MIDTRANS_PRODUCTION=false`, uji satu pembayaran, baru ganti ke kunci **Production** + `MIDTRANS_PRODUCTION=true`.
4. `docker compose up -d` (restart agar env terbaca).

## 8. Cadangan harian

```bash
chmod +x deploy/cadangan.sh
crontab -e
# tambahkan:  0 2 * * * /opt/divisi-alumunium/deploy/cadangan.sh >> /var/log/cadangan-divisi.log 2>&1
```
Cadangan (database, foto, bukti bayar) tersimpan di `data/backups`, 14 terakhir. **Salin juga ke luar server** (rclone ke Google Drive, atau unduh berkala). Simpan `.env` terpisah.

**Memulihkan:** `docker compose down`, ganti `data/db/kaca.db`, `data/media`, `data/desain`, `data/bukti-bayar` dengan isi folder cadangan yang dipilih, lalu `docker compose up -d`.

## 9. Uji di server sebelum dibuka ke pelanggan

1. Buka beranda lewat `https://` (gembok hijau) dan showroom 3D.
2. Buat permintaan dengan email Anda sendiri. **Email tautan pesanan harus masuk** (cek folder spam; kalau tidak ada, SMTP belum benar: lihat `docker compose logs app`).
3. Di panel: tetapkan harga final, kirim penawaran.
4. Buka tautan di email → setujui → bayar (transfer: unggah foto dummy; Midtrans: bayar di Sandbox).
5. Verifikasi di panel; cek status berubah ke **Deal** dan email "pembayaran diterima" masuk.
6. Coba **Lupa sandi** dengan akun uji.
7. Hapus pesanan uji dari panel (developer).

## 10. Memperbarui website

```bash
cd /opt/divisi-alumunium
# salin kode baru (rsync seperti langkah 2), lalu:
docker compose up -d --build        # migrasi baru dijalankan otomatis saat start
```
Bila Anda (atau developer) mengubah struktur koleksi/field, buat migrasi di komputer pengembang **sebelum** mengirim: `npm run migrasi:buat -- nama-perubahan`, uji, dan sertakan folder `src/migrations`. Jangan mengandalkan mode dev (`push`) untuk server live.

## Status temuan keamanan dokumen UTS

| Temuan | Status |
|---|---|
| T-1 pembeli bisa menautkan penawaran ke akun orang lain | **Selesai**: `pelanggan` dipaksa dari sesi login (diuji di `test:alur`). |
| T-2 pembatas spam bisa dilewati dengan header IP palsu | **Selesai di kode**: `X-Real-IP` dari Nginx diutamakan. Syarat: Nginx seperti `deploy/nginx.conf`. |
| T-3 HTTPS | **Siap**: HSTS di produksi + `deploy/nginx.conf` + Certbot. Aktif setelah langkah 6. |
| T-4 dependensi rentan | **Sebagian**: Next.js dan sharp sudah dinaikkan, kritis/tinggi di runtime beres. Tersisa advisory pada rantai Lexical→`happy-dom` (hanya terpicu saat mem-parse HTML tak tepercaya di server; aplikasi ini tidak melakukannya) dan `esbuild`/`drizzle-kit` (alat dev). Naikkan Payload ke versi terbaru bila perlu dan jalankan semua uji. |
| T-5 perubahan belum di-commit | **Belum**: Git belum terpasang di komputer pengembang. Lakukan `git init` + commit sebelum penyerahan (sudah ada `.gitignore` yang menutup `.env`, database, dan bukti bayar). |
