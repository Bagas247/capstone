# Divisi Alumunium: Showroom 3D, Penawaran, dan Pembayaran Online

Website untuk usaha pintu, jendela, kanopi, partisi, dan railing aluminium/kaca: company profile, **showroom 3D**, permintaan penawaran, persetujuan harga, **pembayaran**, dan percakapan dengan tim. **Seluruh proses berjalan di dalam sistem**: tidak ada langkah yang harus lewat WhatsApp.

Dibangun dengan Next.js 16, Payload CMS 3 (panel admin + database), React Three Fiber (3D), dan SQLite.

## Alur pesanan (semua lewat website)

```
Pembeli atur produk di showroom 3D  →  kirim permintaan (nama + email)
        ↓  email berisi tautan halaman pesanan (bisa tanpa akun)
Admin tinjau, jadwalkan survei, tetapkan HARGA FINAL, kirim penawaran
        ↓
Pembeli buka halaman pesanan → setujui harga → pilih DP (default 50%) atau bayar lunas
        ↓
Bayar: Pembayaran online (VA bank / e-wallet / QRIS / kartu via Midtrans)  ATAU  transfer bank + unggah bukti
        ↓  online: otomatis lunas · transfer: admin periksa bukti lalu "Lunas" / "Tolak + alasan"
Pesanan otomatis jadi "Deal" → produksi → pasang → admin tandai "Selesai"
        ↓
Tagihan pelunasan terbit otomatis → pembeli bayar sisa → pesanan "Lunas"
```

Sepanjang proses, pembeli dan tim berkomunikasi lewat **percakapan di halaman pesanan** (pengganti chat WhatsApp), dan semua perubahan penting dikabari lewat **email**.

Aturan yang dijaga sistem:
- Harga final dan persen DP terkunci setelah pembeli menyetujui; satu tagihan terbuka per pesanan.
- Tagihan kedaluwarsa otomatis (default 48 jam); pembeli bisa meminta tagihan baru.
- Pembeli hanya bisa membatalkan sebelum ada uang masuk.
- Notifikasi Midtrans diverifikasi tiga lapis: tanda tangan SHA-512, konfirmasi ulang ke server Midtrans, dan kecocokan nominal.
- Bukti transfer hanya bisa dibuka admin (file privat, nama acak, isi file diperiksa, bukan hanya ekstensi).

## Akses tanpa akun

Pembeli tidak wajib mendaftar. Tautan di email (`/pesanan/<nomor>?t=<token>`) membuka pesanannya. Kalau tautan hilang: **Lacak pesanan** (`/lacak`) dengan nomor pesanan + email saat memesan. Pembeli yang punya akun melihat semua pesanannya di `/akun`. Lupa sandi: `/lupa-sandi` (tautan dikirim lewat email).

## Menjalankan di komputer sendiri

```bash
npm install --ignore-scripts   # sekali saja
cp .env.example .env           # isi PAYLOAD_SECRET (teks acak panjang)
npm run seed                   # isi data contoh + akun demo (tertulis di AKUN_DEMO.txt)
npm run dev                    # http://localhost:3000
```

- Panel admin: `http://localhost:3000/admin`
- Untuk mencoba pembayaran tanpa uang asli, isi `PEMBAYARAN_SIMULASI=true` di `.env`: muncul tombol "Simulasi" di halaman pesanan. Mode ini **otomatis mati** di produksi.
- Tanpa SMTP, isi email (termasuk tautan pesanan & reset sandi) dicetak di jendela terminal server.
- Lupa sandi sebuah akun: `npm run reset-sandi -- email@contoh.com SandiBaru123!`
- Cadangan database + foto + bukti bayar: `npm run backup` (folder `backups/`, 14 terakhir disimpan).

## Peran pengguna

| Peran | Bisa apa |
|---|---|
| **Pembeli** | Atur produk di showroom, kirim permintaan, setujui penawaran, bayar, chat dengan tim, pantau pesanan di `/akun` |
| **Admin** | Kelola produk & harga; proses pesanan (status, survei, harga final, pesan); **verifikasi bukti transfer**, catat pembayaran tunai, balas chat; dasbor "Perlu ditangani" + uang masuk |
| **Developer** (pemilik) | Semua akses admin + isi website, **pengaturan pembayaran** (rekening, DP, batas bayar), kelola akun & peran |

Peran hanya bisa diubah developer. Mendaftar sendiri selalu menghasilkan Pembeli.

## Pengaturan pembayaran

1. **Rekening bank**: Panel → *Pengaturan → Pengaturan pembayaran* (developer). Wajib diisi bila memakai transfer manual. Rekening contoh pada data uji **harus diganti**.
2. **Pembayaran online (opsional)**: daftar di Midtrans, isi `MIDTRANS_SERVER_KEY` di `.env`, lalu daftarkan *Payment Notification URL* di dashboard Midtrans: `https://DOMAIN-ANDA/transaksi/midtrans`. Mulai dari kunci Sandbox (`MIDTRANS_PRODUCTION=false`); ganti ke kunci Production dan `MIDTRANS_PRODUCTION=true` saat siap menerima uang sungguhan.
3. **Email**: isi `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, dan `EMAIL_NOTIFIKASI` (alamat tim yang menerima kabar pesanan baru, bukti transfer, dan pesan pembeli). **Wajib saat live**: tanpa SMTP tidak ada email yang terkirim, jadi pembeli tidak menerima tautan pesanan.

Detail variabel ada di `.env.example`.

## Mengganti data contoh

Semua lewat `/admin`:
1. **Isi website & profil perusahaan** (developer): nama, logo, judul, tentang, statistik, keunggulan, tahapan kerja, FAQ, syarat surat penawaran, kontak.
2. **Produk & Harga**: harga dasar per m², harga minimum, model, warna, kaca, batas ukuran, aksesoris, foto proyek. Centang "Tampilkan di website".
3. **Galeri proyek** & **Testimoni**: baru muncul di beranda setelah diisi. Isi testimoni hanya dengan ulasan asli pembeli.

## Online-kan (deploy)

Panduan lengkap langkah demi langkah (Docker + Nginx + HTTPS + cadangan): **[DEPLOY.md](DEPLOY.md)**.

Ringkasnya: VPS (bukan hosting serverless, karena SQLite, unggahan, dan pembatas laju hidup di server), domain dengan HTTPS, SMTP, dan rekening/Midtrans yang sudah diisi.

## Pengujian

| Perintah | Isi | Butuh server jalan? |
|---|---|---|
| `npm test` | 19 uji unit: aturan DP/sisa/status, tanda tangan & status Midtrans, anti-pemalsuan IP, perlindungan CSRF | tidak |
| `npm run test:uji` | 19 uji tim (rumus harga dengan data asli, hak akses, keamanan database) | tidak |
| `npm run test:alur` | ±60 pemeriksaan alur pesanan → persetujuan → bayar (simulasi & transfer) → chat → batal | `npm run dev` (+ `PEMBAYARAN_SIMULASI=true`) |
| `npm run test:midtrans` | Jalur Midtrans dengan server Midtrans tiruan, termasuk serangan | situs dengan kunci uji, lihat komentar di berkasnya |
| `npm run test:lupa-sandi` | Reset sandi lewat email | `npm run dev` + `LOG_SERVER` |
| `npm run test:e2e` | 3 skenario di browser asli (Playwright) | `npm run dev` |
| `npm run test:produksi` | Uji server produksi di DB kosong (migrasi, HSTS, simulasi mati, akses terkunci) | `npm start` di DB uji |

Skrip alur membuat pesanan uji: jalankan hanya terhadap database lokal/uji.

## Struktur kode

```
src/
  payload.config.ts          konfigurasi panel admin, database, email
  access.ts                  aturan peran
  migrations/                migrasi database (dijalankan otomatis di produksi)
  collections/               Produk, Penawaran, Pembayaran, Pesan, PesanUmum, BuktiBayar, Desain, Proyek, Testimoni, Users, Media
  globals/                   Perusahaan (isi website), PengaturanBayar
  lib/harga.ts               rumus harga (dipakai browser & server)
  lib/bayar.ts               aturan DP / sisa / status tagihan (murni, bisa diuji)
  lib/pembayaran.ts          layanan tagihan: buat, kedaluwarsa, sinkron, efek status
  lib/midtrans.ts            penghubung Midtrans Snap
  lib/pesanan.ts             akses & data halaman pesanan (staf / pemilik / tamu bertoken)
  lib/notifikasi.ts          email ke pembeli dan tim
  app/(site)/                halaman publik: beranda, showroom, pesanan, lacak, kontak, akun, surat
  app/(site)/transaksi/      endpoint: setujui, tagih, bayar, bukti, midtrans (webhook), pesan, batal, status, lacak, kontak, lupa-sandi
  components/showroom/       ruangan 3D, panel atur produk, daftar pesanan
  components/site/           PanelPesanan (pembayaran + chat), formulir kecil
  components/admin/          dasbor admin, percakapan, tautan surat
  seed.ts                    data contoh; ADMIN_EMAIL/ADMIN_PASSWORD membuat akun pemilik untuk deploy
tests/                       unit (int/), alur HTTP & browser (e2e/)
deploy/                      nginx.conf, cadangan.sh
```
