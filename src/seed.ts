/**
 * Isi data awal: profil Divisi Alumunium, 15 produk, dan akun demo.
 * Jalankan: npm run seed   (aman diulang — produk yang slug-nya sudah ada dilewati)
 *
 * Catatan: harga, tahun, dan beberapa teks adalah PERKIRAAN untuk contoh.
 * Ganti dengan angka asli lewat /admin.
 */
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { getPayload } from 'payload'

import config from '@payload-config'

// ---------- pilihan yang dipakai berulang ----------

const warnaKusen = [
  { nama: 'Silver (natural)', hex: '#c4c8cc', tambahanPerM2: 0 },
  { nama: 'Putih', hex: '#eceeec', tambahanPerM2: 40000 },
  { nama: 'Hitam doff', hex: '#2a2c2e', tambahanPerM2: 60000 },
  { nama: 'Coklat', hex: '#5a3e2b', tambahanPerM2: 60000 },
  { nama: 'Motif kayu', hex: '#8a5a36', tambahanPerM2: 180000 },
]

const warnaPerabot = [
  { nama: 'Silver', hex: '#c4c8cc', tambahanPerM2: 0 },
  { nama: 'Putih', hex: '#eceeec', tambahanPerM2: 40000 },
  { nama: 'Hitam', hex: '#2a2c2e', tambahanPerM2: 60000 },
  { nama: 'Champagne', hex: '#b9a27a', tambahanPerM2: 80000 },
]

const kaca5 = { nama: 'Bening', tebalMm: 5, tambahanPerM2: 0, warnaHex: '#cfe8de', opasitas: 0.22, buram: false }
const riben5 = { nama: 'Riben gelap', tebalMm: 5, tambahanPerM2: 35000, warnaHex: '#3f4f4a', opasitas: 0.6, buram: false }
const buram5 = { nama: 'Buram (sandblast)', tebalMm: 5, tambahanPerM2: 75000, warnaHex: '#e4ece9', opasitas: 0.78, buram: true }
const tempered8 = { nama: 'Tempered', tebalMm: 8, tambahanPerM2: 300000, warnaHex: '#c6e6d9', opasitas: 0.28, buram: false }
const acpPutih = { nama: 'Panel ACP putih', tebalMm: 4, tambahanPerM2: 0, warnaHex: '#f1f1ee', opasitas: 0.97, buram: true }
const acpAbu = { nama: 'Panel ACP abu', tebalMm: 4, tambahanPerM2: 0, warnaHex: '#8e959a', opasitas: 0.97, buram: true }
const acpKayu = { nama: 'Panel ACP motif kayu', tebalMm: 4, tambahanPerM2: 120000, warnaHex: '#9a6a42', opasitas: 0.97, buram: true }

const garansi = '1 tahun rangka & pemasangan'

type Produk = Record<string, unknown> & { slug: string; nama: string }

const produk: Produk[] = [
  // ----- jendela / kusen -----
  {
    nama: 'Kusen Aluminium dan Kaca',
    slug: 'kusen-aluminium-kaca',
    kategori: 'Kusen & jendela',
    slotRuangan: 'jendela',
    urutan: 1,
    ringkasan: 'Kusen jendela dan bovenlicht untuk rumah, ruko, dan kantor.',
    deskripsi:
      'Kusen aluminium profil 3 atau 4 inci, dipasang langsung di lubang dinding. Bisa jendela mati, casement, geser, atau jungkit, dengan pilihan kaca bening sampai buram.',
    hargaDasarPerM2: 650000,
    hargaMinimum: 450000,
    model: [
      { nama: 'Jendela mati (fix)', bentuk: 'jendela-mati', tambahanPerM2: 0 },
      { nama: 'Casement 1 daun', bentuk: 'jendela-casement-1', tambahanPerM2: 100000 },
      { nama: 'Casement 2 daun', bentuk: 'jendela-casement-2', tambahanPerM2: 130000 },
      { nama: 'Jendela geser', bentuk: 'jendela-sliding', tambahanPerM2: 90000 },
      { nama: 'Jungkit', bentuk: 'jendela-jungkit', tambahanPerM2: 110000 },
    ],
    warna: warnaKusen,
    kaca: [kaca5, riben5, buram5, tempered8],
    aksesoris: [
      { nama: 'Kasa nyamuk', harga: 200000 },
      { nama: 'Hak angin stainless', harga: 60000 },
      { nama: 'Kunci jendela tambahan', harga: 45000 },
    ],
    ukuran: { lebarMin: 40, lebarMax: 300, lebarDefault: 120, tinggiMin: 40, tinggiMax: 200, tinggiDefault: 120 },
    ukuranStandar: [
      { label: 'Jendela kamar mandi', lebar: 60, tinggi: 60 },
      { label: 'Jendela kamar', lebar: 120, tinggi: 120 },
      { label: 'Jendela ruang tamu', lebar: 180, tinggi: 150 },
    ],
    fitur: [{ teks: 'Profil 3 inci atau 4 inci' }, { teks: 'Karet & sealant anti rembes' }],
    garansi,
    estimasiPengerjaan: '5–7 hari kerja',
  },

  // ----- pintu (semua tampil di posisi pintu) -----
  {
    nama: 'Daun Pintu Aluminium',
    slug: 'daun-pintu-aluminium',
    kategori: 'Pintu',
    slotRuangan: 'pintu',
    urutan: 2,
    ringkasan: 'Pintu utama dan pintu samping dengan rangka aluminium dan kaca.',
    deskripsi: 'Daun pintu aluminium kokoh untuk rumah dan ruko. Bisa 1 atau 2 daun, setengah kaca setengah panel, atau kaca penuh.',
    hargaDasarPerM2: 900000,
    hargaMinimum: 1500000,
    model: [
      { nama: 'Swing 1 daun', bentuk: 'pintu-swing-1', tambahanPerM2: 0 },
      { nama: 'Swing 2 daun', bentuk: 'pintu-swing-2', tambahanPerM2: 80000 },
      { nama: 'Bawah panel, atas kaca', bentuk: 'pintu-panel', tambahanPerM2: 100000 },
    ],
    warna: warnaKusen,
    kaca: [kaca5, riben5, buram5, tempered8],
    aksesoris: [
      { nama: 'Handle tarik stainless 45 cm', harga: 250000 },
      { nama: 'Kunci tanam + silinder', harga: 225000 },
      { nama: 'Door closer', harga: 375000 },
    ],
    ukuran: { lebarMin: 70, lebarMax: 200, lebarDefault: 90, tinggiMin: 180, tinggiMax: 260, tinggiDefault: 210 },
    ukuranStandar: [
      { label: '1 daun', lebar: 90, tinggi: 210 },
      { label: '2 daun', lebar: 140, tinggi: 210 },
    ],
    fitur: [{ teks: 'Profil pintu tebal, tidak mudah melendut' }],
    garansi,
    estimasiPengerjaan: '7–10 hari kerja',
  },
  {
    nama: 'Pintu Kaca',
    slug: 'pintu-kaca',
    kategori: 'Pintu',
    slotRuangan: 'pintu',
    urutan: 3,
    ringkasan: 'Pintu kaca tempered untuk toko, kantor, dan rumah modern.',
    deskripsi: 'Kaca tempered dengan rangka tipis atau fitting, terlihat lapang dan terang. Cocok untuk muka toko dan ruang kantor.',
    hargaDasarPerM2: 1250000,
    hargaMinimum: 2500000,
    model: [
      { nama: '1 daun', bentuk: 'pintu-swing-1', tambahanPerM2: 0 },
      { nama: '2 daun', bentuk: 'pintu-swing-2', tambahanPerM2: 100000 },
    ],
    warna: warnaKusen.slice(0, 3),
    kaca: [
      { ...tempered8, tambahanPerM2: 0 },
      { nama: 'Tempered', tebalMm: 10, tambahanPerM2: 180000, warnaHex: '#c3e3d6', opasitas: 0.3, buram: false },
      { nama: 'Tempered riben', tebalMm: 8, tambahanPerM2: 60000, warnaHex: '#3f4f4a', opasitas: 0.6, buram: false },
    ],
    aksesoris: [
      { nama: 'Handle tarik stainless 60 cm', harga: 325000 },
      { nama: 'Floor hinge', harga: 1250000 },
      { nama: 'Kunci lantai', harga: 275000 },
    ],
    ukuran: { lebarMin: 70, lebarMax: 200, lebarDefault: 90, tinggiMin: 190, tinggiMax: 260, tinggiDefault: 215 },
    ukuranStandar: [
      { label: '1 daun', lebar: 90, tinggi: 215 },
      { label: 'Muka toko 2 daun', lebar: 160, tinggi: 220 },
    ],
    fitur: [{ teks: 'Kaca tempered, jauh lebih kuat dari kaca biasa' }],
    garansi: '1 tahun fitting & pemasangan',
    estimasiPengerjaan: '7–10 hari kerja',
  },
  {
    nama: 'Pintu Aluminium Composite Panel',
    slug: 'pintu-acp',
    kategori: 'Pintu',
    slotRuangan: 'pintu',
    urutan: 4,
    ringkasan: 'Pintu panel ACP penuh, rapat dan privat. Cocok untuk kamar dan gudang.',
    deskripsi: 'Daun pintu rangka aluminium dilapis Aluminium Composite Panel. Tahan air, tidak lapuk, dan tidak dimakan rayap.',
    hargaDasarPerM2: 1050000,
    hargaMinimum: 1700000,
    model: [
      { nama: 'Panel penuh', bentuk: 'pintu-solid', tambahanPerM2: 0 },
      { nama: 'Panel + kaca atas', bentuk: 'pintu-panel', tambahanPerM2: 60000 },
    ],
    warna: warnaKusen,
    kaca: [acpPutih, acpAbu, acpKayu],
    aksesoris: [
      { nama: 'Handle + kunci', harga: 225000 },
      { nama: 'Lubang angin (jalusi)', harga: 150000 },
    ],
    ukuran: { lebarMin: 60, lebarMax: 120, lebarDefault: 80, tinggiMin: 180, tinggiMax: 240, tinggiDefault: 205 },
    ukuranStandar: [
      { label: 'Pintu kamar', lebar: 80, tinggi: 205 },
      { label: 'Pintu gudang', lebar: 90, tinggi: 210 },
    ],
    fitur: [{ teks: 'Tahan air dan anti rayap' }],
    garansi,
    estimasiPengerjaan: '7–10 hari kerja',
  },
  {
    nama: 'Pintu Sliding',
    slug: 'pintu-sliding',
    kategori: 'Pintu',
    slotRuangan: 'pintu',
    urutan: 5,
    ringkasan: 'Pintu geser dan pintu lipat untuk teras, taman, dan ruko.',
    deskripsi: 'Pintu geser hemat ruang dengan rel atas-bawah, atau pintu lipat yang bisa dibuka penuh untuk bukaan lebar.',
    hargaDasarPerM2: 1000000,
    hargaMinimum: 2200000,
    model: [
      { nama: 'Geser 2 daun', bentuk: 'pintu-sliding', tambahanPerM2: 0 },
      { nama: 'Lipat (folding) 4 daun', bentuk: 'pintu-lipat', tambahanPerM2: 300000 },
    ],
    warna: warnaKusen,
    kaca: [kaca5, riben5, buram5, tempered8],
    aksesoris: [
      { nama: 'Kunci pengait sliding', harga: 150000 },
      { nama: 'Kasa nyamuk geser', harga: 450000 },
    ],
    ukuran: { lebarMin: 120, lebarMax: 400, lebarDefault: 180, tinggiMin: 190, tinggiMax: 260, tinggiDefault: 215 },
    ukuranStandar: [
      { label: 'Ke taman', lebar: 180, tinggi: 215 },
      { label: 'Teras lebar', lebar: 300, tinggi: 220 },
    ],
    fitur: [{ teks: 'Roda bearing, geser halus dan tidak berisik' }],
    garansi,
    estimasiPengerjaan: '7–12 hari kerja',
  },
  {
    nama: 'Pintu Kawat Nyamuk',
    slug: 'pintu-kawat-nyamuk',
    kategori: 'Pintu',
    slotRuangan: 'pintu',
    urutan: 6,
    ringkasan: 'Pintu kasa supaya udara masuk tapi nyamuk tidak.',
    deskripsi: 'Dipasang di depan pintu utama atau pintu dapur. Kasa bisa diganti kalau sobek.',
    hargaDasarPerM2: 420000,
    hargaMinimum: 650000,
    model: [
      { nama: 'Swing', bentuk: 'pintu-swing-1', tambahanPerM2: 0 },
      { nama: 'Geser', bentuk: 'pintu-sliding', tambahanPerM2: 80000 },
    ],
    warna: warnaKusen.slice(0, 4),
    kaca: [
      { nama: 'Kasa fiber abu', tambahanPerM2: 0, warnaHex: '#5d6468', opasitas: 0.45, buram: true },
      { nama: 'Kasa stainless', tambahanPerM2: 90000, warnaHex: '#8a9196', opasitas: 0.5, buram: true },
    ],
    aksesoris: [{ nama: 'Engsel per (tutup sendiri)', harga: 85000 }],
    ukuran: { lebarMin: 60, lebarMax: 180, lebarDefault: 85, tinggiMin: 180, tinggiMax: 240, tinggiDefault: 205 },
    ukuranStandar: [{ label: 'Pintu depan', lebar: 85, tinggi: 205 }],
    fitur: [{ teks: 'Kasa bisa diganti tanpa bongkar rangka' }],
    garansi: '6 bulan rangka & pemasangan',
    estimasiPengerjaan: '3–5 hari kerja',
  },
  {
    nama: 'Pintu Spandrel',
    slug: 'pintu-spandrel',
    kategori: 'Pintu',
    slotRuangan: 'pintu',
    urutan: 7,
    ringkasan: 'Pintu kaca berlapis warna di belakangnya, mengkilap dan tidak tembus pandang.',
    deskripsi: 'Kaca spandrel diberi lapisan cat di sisi belakang, jadi tampak mewah seperti kaca tapi tetap privat.',
    hargaDasarPerM2: 1150000,
    hargaMinimum: 1900000,
    model: [
      { nama: '1 daun', bentuk: 'pintu-solid', tambahanPerM2: 0 },
      { nama: '2 daun', bentuk: 'pintu-swing-2', tambahanPerM2: 90000 },
    ],
    warna: warnaKusen.slice(0, 3),
    kaca: [
      { nama: 'Spandrel hitam', tebalMm: 5, tambahanPerM2: 0, warnaHex: '#1e2225', opasitas: 0.96, buram: false },
      { nama: 'Spandrel putih', tebalMm: 5, tambahanPerM2: 0, warnaHex: '#f3f3f1', opasitas: 0.96, buram: false },
      { nama: 'Spandrel abu', tebalMm: 5, tambahanPerM2: 0, warnaHex: '#6c7377', opasitas: 0.96, buram: false },
    ],
    aksesoris: [{ nama: 'Handle + kunci', harga: 225000 }],
    ukuran: { lebarMin: 70, lebarMax: 180, lebarDefault: 90, tinggiMin: 180, tinggiMax: 250, tinggiDefault: 210 },
    ukuranStandar: [{ label: '1 daun', lebar: 90, tinggi: 210 }],
    fitur: [{ teks: 'Permukaan kaca mudah dibersihkan' }],
    garansi,
    estimasiPengerjaan: '7–10 hari kerja',
  },
  {
    nama: 'Pintu Kamar Mandi',
    slug: 'pintu-kamar-mandi',
    kategori: 'Pintu',
    slotRuangan: 'pintu',
    urutan: 8,
    ringkasan: 'Pintu kamar mandi aluminium, tahan air dan tidak lapuk.',
    deskripsi: 'Pengganti pintu kayu atau PVC yang cepat rusak. Bisa panel ACP penuh atau dengan kaca buram di bagian atas.',
    hargaDasarPerM2: 750000,
    hargaMinimum: 1100000,
    model: [
      { nama: 'Panel penuh', bentuk: 'pintu-solid', tambahanPerM2: 0 },
      { nama: 'Panel + kaca buram atas', bentuk: 'pintu-panel', tambahanPerM2: 50000 },
    ],
    warna: warnaKusen.slice(0, 4),
    kaca: [acpPutih, { ...buram5, tambahanPerM2: 0 }, acpAbu],
    aksesoris: [
      { nama: 'Kunci kamar mandi (slot)', harga: 95000 },
      { nama: 'Lubang angin (jalusi)', harga: 150000 },
    ],
    ukuran: { lebarMin: 60, lebarMax: 90, lebarDefault: 70, tinggiMin: 180, tinggiMax: 220, tinggiDefault: 200 },
    ukuranStandar: [{ label: 'Standar', lebar: 70, tinggi: 200 }],
    fitur: [{ teks: 'Tidak lapuk walau sering basah' }],
    garansi,
    estimasiPengerjaan: '3–5 hari kerja',
  },

  // ----- kaca dalam ruangan -----
  {
    nama: 'Partisi Kaca',
    slug: 'partisi-kaca',
    kategori: 'Kaca',
    slotRuangan: 'partisi',
    urutan: 9,
    ringkasan: 'Sekat ruangan kantor, toko, dan rumah dari kaca.',
    deskripsi: 'Partisi berangka aluminium atau tanpa rangka. Ruangan tetap terang tapi terpisah.',
    hargaDasarPerM2: 850000,
    hargaMinimum: 1500000,
    model: [
      { nama: 'Berangka aluminium', bentuk: 'partisi-rangka', tambahanPerM2: 0 },
      { nama: 'Tanpa rangka', bentuk: 'partisi-frameless', tambahanPerM2: 250000 },
    ],
    warna: warnaKusen.slice(0, 3),
    kaca: [kaca5, buram5, tempered8, { nama: 'Tempered buram', tebalMm: 8, tambahanPerM2: 380000, warnaHex: '#e4ece9', opasitas: 0.8, buram: true }],
    aksesoris: [{ nama: 'Stiker sandblast motif', harga: 250000 }],
    ukuran: { lebarMin: 60, lebarMax: 600, lebarDefault: 200, tinggiMin: 100, tinggiMax: 300, tinggiDefault: 240 },
    ukuranStandar: [{ label: 'Sekat kantor', lebar: 300, tinggi: 240 }],
    fitur: [{ teks: 'Bisa ditambah pintu di tengah partisi' }],
    garansi,
    estimasiPengerjaan: '5–10 hari kerja',
  },
  {
    nama: 'Kaca Shower',
    slug: 'kaca-shower',
    kategori: 'Kaca',
    slotRuangan: 'partisi',
    urutan: 10,
    ringkasan: 'Sekat area mandi dari kaca tempered, kamar mandi tetap kering.',
    deskripsi: 'Kaca tempered 8–10 mm dengan engsel dan handle stainless. Bisa model pintu atau sekat tetap.',
    hargaDasarPerM2: 1300000,
    hargaMinimum: 2300000,
    model: [
      { nama: 'Sekat + pintu', bentuk: 'partisi-shower', tambahanPerM2: 0 },
      { nama: 'Sekat tetap', bentuk: 'partisi-frameless', tambahanPerM2: 0 },
    ],
    warna: [
      { nama: 'Stainless', hex: '#c4c8cc', tambahanPerM2: 0 },
      { nama: 'Hitam doff', hex: '#2a2c2e', tambahanPerM2: 75000 },
      { nama: 'Gold', hex: '#b8975a', tambahanPerM2: 150000 },
    ],
    kaca: [
      { ...tempered8, tambahanPerM2: 0 },
      { nama: 'Tempered', tebalMm: 10, tambahanPerM2: 180000, warnaHex: '#c3e3d6', opasitas: 0.3, buram: false },
      { nama: 'Tempered buram', tebalMm: 8, tambahanPerM2: 120000, warnaHex: '#e4ece9', opasitas: 0.8, buram: true },
    ],
    aksesoris: [
      { nama: 'Handle shower stainless', harga: 300000 },
      { nama: 'Karet anti bocor', harga: 150000 },
    ],
    ukuran: { lebarMin: 60, lebarMax: 200, lebarDefault: 100, tinggiMin: 180, tinggiMax: 220, tinggiDefault: 200 },
    ukuranStandar: [{ label: 'Standar', lebar: 100, tinggi: 200 }],
    fitur: [{ teks: 'Fitting stainless anti karat' }],
    garansi: '1 tahun fitting & pemasangan',
    estimasiPengerjaan: '5–7 hari kerja',
  },

  // ----- luar ruangan -----
  {
    nama: 'Kanopi',
    slug: 'kanopi',
    kategori: 'Kanopi',
    slotRuangan: 'kanopi',
    urutan: 11,
    ringkasan: 'Atap teras dan carport, dari polikarbonat sampai kaca tempered.',
    deskripsi: 'Rangka hollow galvanis dicat, atap pilihan. Teras jadi teduh dan tetap terang.',
    hargaDasarPerM2: 450000,
    hargaMinimum: 2000000,
    labelTinggi: 'Panjang',
    model: [
      { nama: 'Datar miring', bentuk: 'kanopi-datar', tambahanPerM2: 0 },
      { nama: 'Lengkung', bentuk: 'kanopi-lengkung', tambahanPerM2: 80000 },
    ],
    warna: warnaKusen.slice(0, 3),
    kaca: [
      { nama: 'Polikarbonat', tebalMm: 4, tambahanPerM2: 0, warnaHex: '#dfe9e4', opasitas: 0.5, buram: true },
      { nama: 'Alderon (UPVC)', tebalMm: 1.5, tambahanPerM2: 90000, warnaHex: '#e9e7e1', opasitas: 0.97, buram: true },
      { nama: 'Kaca tempered', tebalMm: 8, tambahanPerM2: 450000, warnaHex: '#c6e6d9', opasitas: 0.28, buram: false },
    ],
    aksesoris: [
      { nama: 'Talang air', harga: 300000 },
      { nama: 'Lampu LED bawah kanopi', harga: 350000 },
    ],
    ukuran: { lebarMin: 150, lebarMax: 1000, lebarDefault: 400, tinggiMin: 100, tinggiMax: 500, tinggiDefault: 250 },
    ukuranStandar: [
      { label: 'Teras kecil', lebar: 300, tinggi: 150 },
      { label: 'Carport 1 mobil', lebar: 300, tinggi: 500 },
    ],
    fitur: [{ teks: 'Kemiringan diatur supaya air tidak menggenang' }],
    garansi: '1 tahun rangka, 6 bulan kebocoran',
    estimasiPengerjaan: '7–10 hari kerja',
  },

  // ----- perabot aluminium (tampil di dalam ruangan) -----
  {
    nama: 'Kitchen Set Aluminium',
    slug: 'kitchen-set-aluminium',
    kategori: 'Perabot',
    slotRuangan: 'perabot',
    urutan: 12,
    ringkasan: 'Kabinet dapur atas-bawah, tahan air dan tidak dimakan rayap.',
    deskripsi:
      'Rangka aluminium dengan pintu ACP atau kaca. Cocok untuk dapur yang lembap. Isi tinggi lebih dari 150 cm untuk sekalian kabinet atas.',
    hargaDasarPerM2: 1500000,
    hargaMinimum: 3000000,
    model: [{ nama: 'Kabinet dapur', bentuk: 'perabot-kitchen', tambahanPerM2: 0 }],
    warna: warnaPerabot,
    kaca: [acpPutih, acpAbu, acpKayu, { ...riben5, tambahanPerM2: 50000 }],
    aksesoris: [
      { nama: 'Meja granit (per meter)', harga: 900000 },
      { nama: 'Rak piring stainless', harga: 450000 },
      { nama: 'Handle tanam per pintu', harga: 35000 },
    ],
    ukuran: { lebarMin: 100, lebarMax: 500, lebarDefault: 240, tinggiMin: 80, tinggiMax: 230, tinggiDefault: 220 },
    ukuranStandar: [
      { label: 'Kabinet bawah saja', lebar: 200, tinggi: 85 },
      { label: 'Atas + bawah', lebar: 240, tinggi: 220 },
    ],
    fitur: [{ teks: 'Tidak lapuk, aman untuk area basah' }],
    garansi,
    estimasiPengerjaan: '10–14 hari kerja',
  },
  {
    nama: 'Lemari Aluminium',
    slug: 'lemari-aluminium',
    kategori: 'Perabot',
    slotRuangan: 'perabot',
    urutan: 13,
    ringkasan: 'Lemari pakaian, lemari arsip, dan lemari kamar mandi.',
    deskripsi: 'Lemari rangka aluminium dengan pintu ACP, kaca riben, atau kaca buram. Ukuran menyesuaikan ruangan.',
    hargaDasarPerM2: 1350000,
    hargaMinimum: 2200000,
    model: [{ nama: 'Lemari pintu engsel', bentuk: 'perabot-lemari', tambahanPerM2: 0 }],
    warna: warnaPerabot,
    kaca: [acpPutih, acpKayu, { ...riben5, tambahanPerM2: 50000 }, { ...buram5, tambahanPerM2: 60000 }],
    aksesoris: [
      { nama: 'Kunci lemari', harga: 50000 },
      { nama: 'Gantungan baju stainless', harga: 120000 },
    ],
    ukuran: { lebarMin: 50, lebarMax: 240, lebarDefault: 120, tinggiMin: 80, tinggiMax: 230, tinggiDefault: 190 },
    ukuranStandar: [
      { label: '2 pintu', lebar: 100, tinggi: 180 },
      { label: '3 pintu', lebar: 150, tinggi: 200 },
    ],
    fitur: [{ teks: 'Tidak dimakan rayap' }],
    garansi,
    estimasiPengerjaan: '7–10 hari kerja',
  },
  {
    nama: 'Rak Sepatu Aluminium',
    slug: 'rak-sepatu-aluminium',
    kategori: 'Perabot',
    slotRuangan: 'perabot',
    urutan: 14,
    ringkasan: 'Rak sepatu tertutup dengan pintu kaca atau ACP.',
    deskripsi: 'Rak bersusun dengan pintu supaya sepatu tidak berdebu. Tinggi dan jumlah susun mengikuti ukuran.',
    hargaDasarPerM2: 1100000,
    hargaMinimum: 850000,
    model: [{ nama: 'Rak pintu engsel', bentuk: 'perabot-rak', tambahanPerM2: 0 }],
    warna: warnaPerabot,
    kaca: [{ ...riben5, tambahanPerM2: 0 }, { ...kaca5 }, acpPutih],
    aksesoris: [{ nama: 'Laci tambahan', harga: 175000 }],
    ukuran: { lebarMin: 50, lebarMax: 200, lebarDefault: 90, tinggiMin: 50, tinggiMax: 180, tinggiDefault: 100 },
    ukuranStandar: [
      { label: 'Kecil', lebar: 60, tinggi: 80 },
      { label: 'Sedang', lebar: 90, tinggi: 100 },
    ],
    fitur: [{ teks: 'Rak bisa dilepas untuk dibersihkan' }],
    garansi: '6 bulan rangka',
    estimasiPengerjaan: '5–7 hari kerja',
  },
  {
    nama: 'Aquarium',
    slug: 'aquarium',
    kategori: 'Perabot',
    slotRuangan: 'perabot',
    urutan: 15,
    ringkasan: 'Aquarium kaca custom dengan list aluminium dan meja.',
    deskripsi: 'Ukuran bebas sesuai tempat. Tebal kaca disesuaikan dengan tinggi air supaya aman. Tinggi yang diisi = tinggi tangki.',
    hargaDasarPerM2: 1400000,
    hargaMinimum: 550000,
    model: [{ nama: 'Aquarium + meja aluminium', bentuk: 'perabot-aquarium', tambahanPerM2: 0 }],
    warna: warnaPerabot.slice(0, 3),
    kaca: [
      { ...kaca5, tambahanPerM2: 0 },
      { nama: 'Bening', tebalMm: 8, tambahanPerM2: 250000, warnaHex: '#cfe8de', opasitas: 0.2, buram: false },
      { nama: 'Bening', tebalMm: 10, tambahanPerM2: 450000, warnaHex: '#cfe8de', opasitas: 0.2, buram: false },
    ],
    aksesoris: [
      { nama: 'Meja/kaki aluminium', harga: 650000 },
      { nama: 'Tutup atas + lampu', harga: 225000 },
    ],
    ukuran: { lebarMin: 30, lebarMax: 200, lebarDefault: 80, tinggiMin: 25, tinggiMax: 80, tinggiDefault: 45 },
    ukuranStandar: [
      { label: '60 cm', lebar: 60, tinggi: 40 },
      { label: '80 cm', lebar: 80, tinggi: 45 },
      { label: '120 cm', lebar: 120, tinggi: 55 },
    ],
    fitur: [{ teks: 'Lem silikon khusus aquarium' }],
    garansi: '6 bulan kebocoran',
    estimasiPengerjaan: '3–5 hari kerja',
  },
]

const perusahaan = {
  nama: 'Divisi Alumunium',
  namaPendek: 'Divisi Alumunium',
  tahunBerdiri: 2015,
  areaLayanan: 'Ciledug, Tangerang, dan Jakarta Selatan',
  judulHero: 'Spesialis aluminium dan kusen. Dari pintu, jendela, kanopi, sampai kitchen set.',
  subjudulHero:
    'Pilih model, warna, kaca, dan ukurannya langsung di ruangan 3D. Harga perkiraan muncul saat itu juga, lalu kami datang untuk survei dan ukur.',
  tentang:
    'Divisi Alumunium adalah bengkel aluminium dan kaca di Paninggilan Utara, Ciledug. Kami mengerjakan kusen, pintu, partisi, kanopi, sampai perabot seperti kitchen set, lemari, rak sepatu, dan aquarium.\nSemua dibuat di bengkel sendiri sesuai ukuran lokasi, jadi pas di lubang dinding. Bentuk yang tidak ada di daftar juga bisa dibuat, kirim saja foto dan ukurannya.',
  statistik: [
    { angka: '15', label: 'jenis pesanan' },
    { angka: 'Gratis', label: 'survei area Ciledug' },
    { angka: '3–14 hari', label: 'lama pengerjaan' },
    { angka: '1 tahun', label: 'garansi pemasangan' },
  ],
  keunggulan: [
    { judul: 'Dibuat sesuai ukuran lokasi', teks: 'Setiap pesanan diukur di tempat sebelum dipotong, jadi pas dan rapi.' },
    { judul: 'Harga jelas dari awal', teks: 'Perkiraan harga di website memakai daftar harga yang sama dengan yang kami pakai saat menawar.' },
    { judul: 'Dekat dan cepat', teks: 'Bengkel kami di Ciledug, jadi survei, pemasangan, dan perbaikan bisa cepat ditangani.' },
  ],
  prosesKerja: [
    { judul: 'Pilih di showroom 3D', teks: 'Atur model, warna, kaca, dan ukuran, lalu kirim permintaan penawaran.' },
    { judul: 'Survei dan ukur', teks: 'Kami datang ke lokasi untuk mengukur dan memastikan detail pemasangan.' },
    { judul: 'Dibuat di bengkel', teks: 'Rangka dipotong dan dirakit sesuai ukuran yang sudah disepakati.' },
    { judul: 'Pasang dan serah terima', teks: 'Dipasang, dicek bersama, lalu garansi mulai berjalan.' },
  ],
  faq: [
    { tanya: 'Apakah survei dan ukur dikenakan biaya?', jawab: 'Survei gratis untuk area Ciledug dan sekitarnya. Di luar itu, ongkos transport dibicarakan dulu lewat percakapan di halaman pesanan.' },
    { tanya: 'Kenapa harga di website disebut perkiraan?', jawab: 'Harga dihitung dari ukuran yang Anda isi. Setelah diukur di lokasi, harga final bisa sedikit berubah mengikuti ukuran asli dan kondisi dinding.' },
    { tanya: 'Berapa uang muka yang harus dibayar?', jawab: 'Uang muka 50% saat Anda menyetujui harga final di halaman pesanan, sisanya dibayar setelah pemasangan selesai dan dicek bersama. Bisa juga bayar lunas sekaligus. Semua pembayaran lewat website: transfer bank dengan unggah bukti, atau pembayaran online (VA bank, e-wallet, QRIS).' },
    { tanya: 'Berapa lama pengerjaannya?', jawab: 'Antara 3 sampai 14 hari kerja tergantung jenis barang. Lama pengerjaan tiap produk tertulis di showroom.' },
    { tanya: 'Apa saja yang ditanggung garansi?', jawab: 'Kerusakan rangka, engsel, rel, dan kebocoran akibat pemasangan. Kaca pecah karena benturan dari luar tidak termasuk.' },
    { tanya: 'Bisa pesan bentuk yang tidak ada di daftar?', jawab: 'Bisa. Tulis kebutuhan dan ukuran kasar lewat formulir pertanyaan atau di catatan permintaan penawaran, kami hitungkan harganya.' },
  ],
  syaratPenawaran: [
    'Harga di atas adalah perkiraan berdasarkan ukuran yang diisi pemesan. Harga final ditetapkan setelah survei dan ukur di lokasi.',
    'Penawaran berlaku 14 hari sejak tanggal surat.',
    'Uang muka 50% dibayar lewat website setelah Anda menyetujui harga final (atau bayar lunas); pelunasan setelah pemasangan selesai. Tagihan berlaku sesuai batas waktu yang tertera.',
    'Harga sudah termasuk pemasangan di area Ciledug dan sekitarnya, belum termasuk bongkar dan perbaikan dinding.',
    'Garansi berlaku sesuai keterangan tiap produk sejak tanggal serah terima.',
  ].join('\n'),
  penandatangan: 'Divisi Alumunium',
  jabatanPenandatangan: 'Pemilik',
  kontak: {
    whatsapp: '6285694844171',
    telepon: '0878-7716-1187',
    email: '',
    alamat: 'Jl. H. Mencong RT 001/RW 013, Paninggilan Utara, Ciledug, Kota Tangerang',
    jamBuka: 'Senin–Sabtu, 08.00–17.00',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Jl.+H.+Mencong+Paninggilan+Utara+Ciledug+Tangerang',
  },
}

const sandiAcak = () => crypto.randomBytes(9).toString('base64url')

const jalankan = async () => {
  const payload = await getPayload({ config })

  const fileAkun = process.env.AKUN_PEMILIK_JSON
  const akunDemo: string[] = []
  const pengguna = await payload.count({ collection: 'users', overrideAccess: true })
  const emailPemilik = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const sandiPemilik = process.env.ADMIN_PASSWORD
  if (pengguna.totalDocs === 0 && emailPemilik && sandiPemilik) {
    // Jalur deploy: buat satu akun pemilik asli, TANPA akun demo.
    if (sandiPemilik.length < 10) throw new Error('ADMIN_PASSWORD minimal 10 karakter.')
    await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: { name: process.env.ADMIN_NAME?.trim() || 'Pemilik', email: emailPemilik, password: sandiPemilik, roles: ['developer'] },
    })
    payload.logger.info(`Akun pemilik dibuat: ${emailPemilik}. Buat akun admin/staf dari Panel > Pengguna.`)
  } else if (pengguna.totalDocs === 0) {
    if (fileAkun && fs.existsSync(fileAkun)) {
      const lama = JSON.parse(fs.readFileSync(fileAkun, 'utf8'))
      const dev = await payload.create({
        collection: 'users',
        overrideAccess: true,
        data: { name: lama.name, email: lama.email, password: sandiAcak(), roles: ['developer'] },
      })
      // Kembalikan sandi lama (hash + salt) supaya pemilik tetap login dengan sandi yang sama.
      await payload.db.updateOne({
        collection: 'users',
        where: { id: { equals: dev.id } },
        data: { hash: lama.hash, salt: lama.salt },
      })
      akunDemo.push(`Developer : ${lama.email} (sandi lama Anda)`)
    }
    const admin = { email: 'admin@divisialumunium.test', password: sandiAcak() }
    await payload.create({ collection: 'users', overrideAccess: true, data: { name: 'Admin Toko', ...admin, roles: ['admin'] } })
    akunDemo.push(`Admin     : ${admin.email} / ${admin.password}`)
    const pembeli = { email: 'pembeli@divisialumunium.test', password: sandiAcak() }
    await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: { name: 'Budi Pembeli', whatsapp: '081234567890', ...pembeli, roles: ['customer'] },
    })
    akunDemo.push(`Pembeli   : ${pembeli.email} / ${pembeli.password}`)
    fs.writeFileSync(
      path.resolve(process.cwd(), 'AKUN_DEMO.txt'),
      `Akun demo website (ganti sandinya setelah login)\n\n${akunDemo.join('\n')}\n`,
    )
    payload.logger.info('Akun dibuat, lihat AKUN_DEMO.txt')
  }

  await payload.updateGlobal({ slug: 'perusahaan', data: perusahaan, overrideAccess: true })
  // Aturan bayar bawaan. Rekening sengaja KOSONG: isi rekening asli di Panel > Pengaturan > Pengaturan pembayaran.
  await payload.updateGlobal({ slug: 'pengaturan-bayar', data: { persenDp: 50, batasBayarJam: 48 }, overrideAccess: true })

  for (const p of produk) {
    const ada = await payload.find({ collection: 'produk', where: { slug: { equals: p.slug } }, limit: 1, overrideAccess: true })
    if (ada.docs.length) continue
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await payload.create({ collection: 'produk', data: p as any, overrideAccess: true })
    payload.logger.info(`Produk dibuat: ${p.nama}`)
  }

  payload.logger.info('Seed selesai.')
  process.exit(0)
}

jalankan().catch((e) => {
  console.error(e)
  process.exit(1)
})
