// Uji unit & integrasi: rumus harga, hak akses, pembatas laju, kode desain.
// Jalankan dari root proyek: npm run test:uji  (kaca.db dibuka read-only)
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'

import { hitungHarga, normalisasi, type ProdukData } from '../src/lib/harga.ts'
import { punyaPeran, isStaf, isDeveloper, stafSaja, developerSaja, stafAtauDiriSendiri, developerAtauDiriSendiri, fieldDeveloperSaja } from '../src/access.ts'
import { bolehLewat, ipDari } from '../src/lib/batas.ts'
import { kodeDesain, bacaKodeDesain } from '../src/lib/daftar.ts'

const DB = process.env.DB ?? './kaca.db'
const db = new DatabaseSync(DB, { readOnly: true })

const muatProduk = (id: number): ProdukData => {
  const p = db.prepare('select * from produk where id = ?').get(id) as Record<string, any>
  const anak = (t: string, kol: string) =>
    db.prepare(`select id, ${kol} from produk_${t} where _parent_id = ? order by _order`).all(id) as any[]
  return {
    id: p.id, nama: p.nama, slug: p.slug,
    hargaDasarPerM2: p.harga_dasar_per_m2, hargaMinimum: p.harga_minimum,
    ukuran: { lebarMin: p.ukuran_lebar_min, lebarMax: p.ukuran_lebar_max, lebarDefault: p.ukuran_lebar_default,
      tinggiMin: p.ukuran_tinggi_min, tinggiMax: p.ukuran_tinggi_max, tinggiDefault: p.ukuran_tinggi_default },
    model: anak('model', 'nama, bentuk, tambahan_per_m2 as tambahanPerM2'),
    warna: anak('warna', 'nama, hex, tambahan_per_m2 as tambahanPerM2'),
    kaca: anak('kaca', 'nama, tebal_mm as tebalMm, tambahan_per_m2 as tambahanPerM2'),
    aksesoris: anak('aksesoris', 'nama, harga'),
  } as ProdukData
}

// Hitungan manual (rumus disepakati dengan pemilik, logbook minggu 5):
// harga/unit = max(luas × (dasar + tambahan model + warna + kaca), harga minimum) + aksesoris; total = harga/unit × jumlah
const manual = (dasar: number, tambahan: number[], luas: number, minimum: number, aks: number[], jumlah: number) =>
  (Math.max(Math.round(luas * (dasar + tambahan.reduce((a, b) => a + b, 0))), minimum) + aks.reduce((a, b) => a + b, 0)) * jumlah

describe('UJ-H: rumus harga (lib/harga.ts) dengan data produk asli dari kaca.db', () => {
  const pintu = muatProduk(2) // Daun Pintu Aluminium: 900.000/m², min 1.500.000
  const kanopi = muatProduk(11) // Kanopi: 450.000/m², min 2.000.000
  const m = (p: ProdukData, i: number) => p.model![i].id!
  const w = (p: ProdukData, i: number) => p.warna![i].id!
  const k = (p: ProdukData, i: number) => p.kaca![i].id!
  const a = (p: ProdukData, i: number) => p.aksesoris![i].id!

  test('UJ-H01 pintu 90×210 standar = Rp1.701.000', () => {
    const r = hitungHarga(pintu, { modelId: m(pintu, 0), warnaId: w(pintu, 0), kacaId: k(pintu, 0), lebar: 90, tinggi: 210, jumlah: 1 })
    assert.equal(r.luasM2, 1.89)
    assert.equal(r.total, manual(900000, [0, 0, 0], 1.89, 1500000, [], 1))
    assert.equal(r.total, 1701000)
  })
  test('UJ-H02 pintu swing 2 daun hitam doff 150×210 = Rp3.276.000', () => {
    const r = hitungHarga(pintu, { modelId: m(pintu, 1), warnaId: w(pintu, 2), kacaId: k(pintu, 0), lebar: 150, tinggi: 210, jumlah: 1 })
    assert.equal(r.total, manual(900000, [80000, 60000, 0], 3.15, 1500000, [], 1))
    assert.equal(r.total, 3276000)
  })
  test('UJ-H03 harga minimum dipakai untuk ukuran kecil (70×180)', () => {
    const r = hitungHarga(pintu, { modelId: m(pintu, 0), warnaId: w(pintu, 0), kacaId: k(pintu, 0), lebar: 70, tinggi: 180, jumlah: 1 })
    assert.equal(r.minimumDipakai, true)
    assert.equal(r.total, 1500000)
  })
  test('UJ-H04 aksesoris & jumlah: kanopi 400×250 + lampu LED × 2 = Rp9.700.000', () => {
    const r = hitungHarga(kanopi, { modelId: m(kanopi, 0), warnaId: w(kanopi, 0), kacaId: k(kanopi, 0), aksesorisIds: [a(kanopi, 1)], lebar: 400, tinggi: 250, jumlah: 2 })
    assert.equal(r.total, manual(450000, [0, 0, 0], 10, 2000000, [350000], 2))
    assert.equal(r.total, 9700000)
  })
  test('UJ-H05 ukuran di luar batas dijepit ke batas produk (lebar 5000 → 200 cm)', () => {
    const r = normalisasi(pintu, { lebar: 5000, tinggi: 10, jumlah: 1 })
    assert.equal(r.lebar, 200)
    assert.equal(r.tinggi, 180)
  })
  test('UJ-H06 nilai negatif / bukan angka tidak menghasilkan harga negatif', () => {
    const r = hitungHarga(pintu, { lebar: -100, tinggi: Number.NaN, jumlah: -5 } as any)
    assert.ok(r.total > 0)
    assert.equal(normalisasi(pintu, { lebar: 90, tinggi: 210, jumlah: -5 }).jumlah, 1)
    assert.equal(normalisasi(pintu, { lebar: 90, tinggi: 210, jumlah: 99999 }).jumlah, 500)
  })
  test('UJ-H07 id aksesoris palsu dari browser dibuang', () => {
    const r = hitungHarga(pintu, { aksesorisIds: ['id-palsu'], lebar: 90, tinggi: 210, jumlah: 1 })
    assert.equal(r.hargaAksesoris, 0)
  })
  test('UJ-H08 harga di database = hitung ulang (bukti server tidak percaya harga dari browser)', () => {
    const rows = db.prepare('select produk_id, konfigurasi, harga_satuan, subtotal from penawaran_items').all() as any[]
    assert.ok(rows.length > 0)
    for (const row of rows) {
      const r = hitungHarga(muatProduk(row.produk_id), JSON.parse(row.konfigurasi))
      assert.equal(r.hargaPerUnit, row.harga_satuan)
      assert.equal(r.total, row.subtotal)
    }
  })
})

describe('UJ-A: hak akses berbasis peran (access.ts)', () => {
  const dev = { id: 1, roles: ['developer'] }
  const admin = { id: 2, roles: ['admin'] }
  const pembeli = { id: 3, roles: ['customer'] }
  const req = (user: any) => ({ req: { user } }) as any

  test('UJ-A01 pemeriksa peran', () => {
    assert.equal(isStaf(admin), true)
    assert.equal(isStaf(pembeli), false)
    assert.equal(isDeveloper(admin), false)
    assert.equal(punyaPeran(null, 'admin'), false)
  })
  test('UJ-A02 stafSaja (ubah harga/produk, ubah status penawaran): tolak pembeli & tamu', () => {
    assert.equal(stafSaja(req(admin)), true)
    assert.equal(stafSaja(req(dev)), true)
    assert.equal(stafSaja(req(pembeli)), false)
    assert.equal(stafSaja(req(null)), false)
  })
  test('UJ-A03 developerSaja (hapus penawaran, isi website, hapus akun): tolak admin', () => {
    assert.equal(developerSaja(req(dev)), true)
    assert.equal(developerSaja(req(admin)), false)
    assert.equal(developerSaja(req(pembeli)), false)
  })
  test('UJ-A04 pembeli hanya dapat membaca akunnya sendiri', () => {
    assert.deepEqual(stafAtauDiriSendiri(req(pembeli)), { id: { equals: 3 } })
    assert.equal(stafAtauDiriSendiri(req(null)), false)
    assert.deepEqual(developerAtauDiriSendiri(req(admin)), { id: { equals: 2 } })
  })
  test('UJ-A05 kolom peran hanya bisa diisi developer (cegah daftar sebagai developer)', () => {
    assert.equal(fieldDeveloperSaja(req(pembeli)), false)
    assert.equal(fieldDeveloperSaja(req(null)), false)
    assert.equal(fieldDeveloperSaja(req(dev)), true)
  })
})

describe('UJ-K: anti-spam & tautan desain', () => {
  test('UJ-K01 pembatas laju: permintaan ke-7 dalam 10 menit ditolak', () => {
    const kunci = `penawaran:uji-${Date.now()}`
    const hasil = Array.from({ length: 7 }, () => bolehLewat(kunci, 6, 10 * 60_000))
    assert.deepEqual(hasil, [true, true, true, true, true, true, false])
  })
  test('UJ-K02 IP diambil dari X-Real-IP proxy; X-Forwarded-For palsu diabaikan (T-2)', () => {
    assert.equal(ipDari(new Headers({ 'x-real-ip': '10.0.0.5', 'x-forwarded-for': '6.6.6.6, 1.1.1.1' })), '10.0.0.5')
    assert.equal(ipDari(new Headers({ 'x-forwarded-for': '6.6.6.6, 1.1.1.1' })), '1.1.1.1')
  })
  test('UJ-K03 kode "bagikan desain" bolak-balik sama, input aneh ditolak', () => {
    const p = muatProduk(2)
    const konf = { modelId: p.model![1].id!, warnaId: p.warna![2].id!, kacaId: p.kaca![0].id!, aksesorisIds: [p.aksesoris![0].id!], lebar: 150, tinggi: 210, jumlah: 2 }
    const kode = kodeDesain(p, konf)
    assert.deepEqual(bacaKodeDesain(p, kode), konf)
    assert.equal(bacaKodeDesain(p, "<script>alert(1)</script>"), null)
  })
})

describe('UJ-S: keamanan data tersimpan (kaca.db)', () => {
  test('UJ-S01 kata sandi disimpan sebagai hash PBKDF2 + salt, bukan teks biasa', () => {
    const cols = (db.prepare("pragma table_info('users')").all() as any[]).map((c) => c.name)
    assert.ok(!cols.includes('password'))
    const users = db.prepare('select salt, hash from users').all() as any[]
    for (const u of users) {
      assert.match(u.hash, /^pbkdf2-sha256/)
      assert.equal(u.salt.length, 64)
    }
  })
  test('UJ-S02 setiap penawaran punya token akses surat acak (≥22 karakter)', () => {
    const rows = db.prepare('select token from penawaran').all() as any[]
    for (const r of rows) assert.ok(r.token && r.token.length >= 22)
  })
  test('UJ-S03 constraint UNIQUE ada pada email pengguna & slug produk', () => {
    const idx = (db.prepare("select name from sqlite_master where type='index' and sql like '%UNIQUE%'").all() as any[]).map((r) => r.name)
    assert.ok(idx.includes('users_email_idx'))
    assert.ok(idx.includes('produk_slug_idx'))
  })
})
