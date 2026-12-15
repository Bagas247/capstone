// Aturan jadwal pemasangan (murni, bisa diuji tanpa database).
import { tglPanjang } from './waktu'

/** Pemasangan hanya dijadwalkan setelah ada pembayaran masuk (status "Deal / produksi"). */
export const STATUS_BISA_JADWAL_PASANG = ['deal']

type MasukanJadwal = {
  jadwal: Date
  status: string | null | undefined
  /** Jumlah pesanan LAIN yang sudah dijadwalkan pada hari (WIB) yang sama. */
  jumlahLainHariItu: number
  /** Batas pekerjaan per hari; 0 = tanpa batas. */
  kapasitas: number
  kini?: Date
}

/** Mengembalikan pesan galat (bahasa Indonesia) bila jadwal tidak boleh dipakai, atau null bila sah. */
export const periksaJadwalPasang = ({ jadwal, status, jumlahLainHariItu, kapasitas, kini = new Date() }: MasukanJadwal): string | null => {
  if (Number.isNaN(jadwal.getTime())) return 'Tanggal pemasangan tidak valid.'
  if (!STATUS_BISA_JADWAL_PASANG.includes(status ?? '')) {
    return 'Jadwal pemasangan baru bisa ditetapkan setelah pesanan berstatus "Deal / produksi" (DP sudah diterima).'
  }
  if (jadwal.getTime() < kini.getTime() - 3600_000) return 'Jadwal pemasangan tidak boleh di masa lalu.'
  if (kapasitas > 0 && jumlahLainHariItu >= kapasitas) {
    return `Jadwal ${tglPanjang(jadwal)} sudah penuh (${jumlahLainHariItu} dari ${kapasitas} pekerjaan). Pilih tanggal lain, atau naikkan kapasitas di Pengaturan layanan.`
  }
  return null
}
