// Aturan garansi (murni, tanpa akses database, aman di browser dan server).
//
// Garansi dihitung per cakupan, karena satu produk bisa punya masa berbeda
// (misalnya "1 tahun rangka, 6 bulan kebocoran"). Aturan bisnis yang dipakai:
//   - garansi MULAI pada tanggal serah terima (saat pesanan ditandai "Selesai dipasang");
//   - garansi baru AKTIF setelah pesanan LUNAS. Selama masih ada sisa tagihan, kartu garansi belum terbit;
//   - klaim hanya bisa diajukan selama ada cakupan yang masih berlaku.
import { akhirHari, selisihHari, tambahBulan } from './waktu'

export type Jaminan = { cakupan: string; bulan: number }

export const GARANSI_CADANGAN_BULAN = 12
const CAKUPAN_UMUM = 'Rangka & pemasangan'

const bulatBulan = (n: number) => Math.min(120, Math.max(1, Math.round(n)))

/** "12 bulan" → "1 tahun"; "18 bulan" tetap "18 bulan". */
export const labelMasa = (bulan: number) => (bulan >= 12 && bulan % 12 === 0 ? `${bulan / 12} tahun` : `${bulan} bulan`)

/**
 * Uraikan teks garansi lama ("1 tahun rangka, 6 bulan kebocoran") menjadi daftar cakupan.
 * Dipakai untuk produk yang belum diisi garansi terstruktur supaya data lama tetap terbaca benar.
 */
export const uraiGaransi = (teks: string | null | undefined, cadanganBulan = GARANSI_CADANGAN_BULAN): Jaminan[] => {
  const hasil: Jaminan[] = []
  const pola = /(\d+(?:[.,]\d+)?)\s*(tahun|thn|bulan|bln)\b\s*([^,;\n]*)/gi
  for (const m of (teks ?? '').matchAll(pola)) {
    const n = Number(m[1].replace(',', '.'))
    if (!Number.isFinite(n) || n <= 0) continue
    const bulan = bulatBulan(/^(tahun|thn)$/i.test(m[2]) ? n * 12 : n)
    const cakupan = m[3].trim().replace(/^(untuk|utk)\s+/i, '')
    hasil.push({ cakupan: cakupan ? cakupan.charAt(0).toUpperCase() + cakupan.slice(1) : CAKUPAN_UMUM, bulan })
  }
  return hasil.length ? hasil : [{ cakupan: (teks ?? '').trim() || CAKUPAN_UMUM, bulan: bulatBulan(cadanganBulan) }]
}

type SumberJaminan = { jaminan?: unknown; garansi?: string | null }

/** Daftar cakupan garansi suatu produk: yang terstruktur dulu, lalu teks lama, lalu bawaan. */
export const jaminanProduk = (p: SumberJaminan | null | undefined, cadanganBulan = GARANSI_CADANGAN_BULAN): Jaminan[] => {
  if (Array.isArray(p?.jaminan)) {
    const daftar = (p.jaminan as { cakupan?: unknown; bulan?: unknown }[])
      .map((j) => ({ cakupan: String(j?.cakupan ?? '').trim() || CAKUPAN_UMUM, bulan: Number(j?.bulan) }))
      .filter((j) => Number.isFinite(j.bulan) && j.bulan > 0)
      .map((j) => ({ cakupan: j.cakupan, bulan: bulatBulan(j.bulan) }))
    if (daftar.length) return daftar
  }
  return uraiGaransi(p?.garansi, cadanganBulan)
}

/** "1 tahun rangka & pemasangan, 6 bulan kebocoran" */
export const ringkasJaminan = (daftar: Jaminan[]) => daftar.map((j) => `${labelMasa(j.bulan)} ${j.cakupan.charAt(0).toLowerCase()}${j.cakupan.slice(1)}`).join(', ')

/** Daftar cakupan dari JSON yang tersimpan di item pesanan (snapshot saat pesanan dibuat). */
export const jaminanItem = (v: unknown): Jaminan[] => jaminanProduk({ jaminan: v })

export type FaseGaransi = 'belum' | 'menunggu-lunas' | 'aktif' | 'berakhir' | 'batal'

export type BarisGaransi = {
  item: string
  cakupan: string
  bulan: number
  berakhir: string | null
  aktif: boolean
  sisaHari: number | null
}

export type RingkasGaransi = {
  fase: FaseGaransi
  mulai: string | null
  berakhirTerakhir: string | null
  baris: BarisGaransi[]
  adaYangAktif: boolean
}

type ItemGaransi = { namaProduk?: string | null; jaminan?: unknown }

type MasukanGaransi = {
  status?: string | null
  statusBayar?: string | null
  tanggalSelesai?: string | Date | null
  items?: ItemGaransi[] | null
  kini?: Date
}

/** Hitung status garansi satu pesanan. Tanggal berakhir selalu dihitung dari tanggal serah terima. */
export const hitungGaransi = ({ status, statusBayar, tanggalSelesai, items, kini = new Date() }: MasukanGaransi): RingkasGaransi => {
  const mulai = tanggalSelesai ? new Date(tanggalSelesai) : null
  const sah = !!mulai && !Number.isNaN(mulai.getTime())

  const baris: BarisGaransi[] = []
  for (const it of items ?? []) {
    for (const j of jaminanItem(it.jaminan)) {
      const akhir = sah ? akhirHari(tambahBulan(mulai as Date, j.bulan)) : null
      const aktif = !!akhir && kini.getTime() <= akhir.getTime()
      baris.push({
        item: it.namaProduk ?? 'Produk',
        cakupan: j.cakupan,
        bulan: j.bulan,
        berakhir: akhir ? akhir.toISOString() : null,
        aktif,
        sisaHari: akhir && aktif ? Math.max(0, selisihHari(kini, akhir)) : null,
      })
    }
  }

  const berakhirTerakhir = baris.reduce<string | null>((maks, b) => (b.berakhir && (!maks || b.berakhir > maks) ? b.berakhir : maks), null)
  let fase: FaseGaransi
  if (status === 'batal') fase = 'batal'
  else if (status !== 'selesai' || !sah) fase = 'belum'
  else if (statusBayar !== 'lunas') fase = 'menunggu-lunas'
  else fase = baris.some((b) => b.aktif) ? 'aktif' : 'berakhir'

  return { fase, mulai: sah ? (mulai as Date).toISOString() : null, berakhirTerakhir, baris, adaYangAktif: fase === 'aktif' }
}

export const LABEL_FASE_GARANSI: Record<FaseGaransi, string> = {
  belum: 'Belum mulai',
  'menunggu-lunas': 'Menunggu pelunasan',
  aktif: 'Garansi aktif',
  berakhir: 'Garansi berakhir',
  batal: 'Dibatalkan',
}

export type StatusKlaim = 'baru' | 'ditinjau' | 'dijadwalkan' | 'selesai' | 'ditolak'

export const LABEL_STATUS_KLAIM: Record<StatusKlaim, string> = {
  baru: 'Baru masuk',
  ditinjau: 'Sedang ditinjau',
  dijadwalkan: 'Perbaikan dijadwalkan',
  selesai: 'Selesai ditangani',
  ditolak: 'Tidak dapat diproses',
}

/** Klaim yang masih perlu ditangani tim. */
export const KLAIM_TERBUKA: StatusKlaim[] = ['baru', 'ditinjau', 'dijadwalkan']

/** Klaim baru hanya bisa diajukan saat garansi aktif dan item yang dimaksud masih punya cakupan berlaku. */
export const bolehKlaim = (g: RingkasGaransi, namaItem?: string) =>
  g.fase === 'aktif' && g.baris.some((b) => b.aktif && (!namaItem || b.item === namaItem))
