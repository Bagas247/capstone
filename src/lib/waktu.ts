// Tanggal & jam untuk tampilan dan aturan bisnis. Aman dipakai di browser maupun server.
//
// Semua tampilan dipaksa ke WIB (Asia/Jakarta, UTC+7, tanpa waktu musim panas). Tanpa ini, jam di email dan
// percakapan mengikuti zona waktu server: di Docker/VPS yang berjalan dalam UTC jam tagihan dan jadwal pasang
// akan tampil 7 jam lebih awal dari yang sebenarnya.

export const ZONA = 'Asia/Jakarta'
const OFFSET = '+07:00'
const MS_JAM = 3600_000
const MS_HARI = 24 * MS_JAM

type Waktu = string | number | Date | null | undefined

const ke = (v: Waktu): Date | null => {
  if (v === null || v === undefined || v === '') return null
  const d = v instanceof Date ? v : new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

export const tglPanjang = (v: Waktu) => {
  const d = ke(v)
  return d ? d.toLocaleDateString('id-ID', { timeZone: ZONA, day: 'numeric', month: 'long', year: 'numeric' }) : '-'
}

export const tglHariPanjang = (v: Waktu) => {
  const d = ke(v)
  return d ? d.toLocaleDateString('id-ID', { timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '-'
}

export const tglPendek = (v: Waktu) => {
  const d = ke(v)
  return d ? d.toLocaleDateString('id-ID', { timeZone: ZONA, day: 'numeric', month: 'short', year: 'numeric' }) : '-'
}

export const jamSaja = (v: Waktu) => {
  const d = ke(v)
  return d ? `${d.toLocaleTimeString('id-ID', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hour12: false }).replace(/\./g, ':')} WIB` : '-'
}

/** "Senin, 5 Januari 2026 pukul 09:30 WIB" */
export const tglJam = (v: Waktu) => {
  const d = ke(v)
  return d ? `${tglHariPanjang(d)} pukul ${jamSaja(d)}` : '-'
}

/** Versi ringkas untuk percakapan dan tabel: "5 Jan 2026, 09:30 WIB". */
export const tglJamPendek = (v: Waktu) => {
  const d = ke(v)
  return d ? `${tglPendek(d)}, ${jamSaja(d)}` : '-'
}

/** Kunci hari WIB "YYYY-MM-DD" (untuk mengelompokkan per hari dan menghitung kapasitas pemasangan). */
export const kunciHari = (v: Waktu) => {
  const d = ke(v)
  return d ? new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d) : ''
}

/** Batas awal & akhir satu hari WIB dari kunci "YYYY-MM-DD". */
export const rentangHari = (kunci: string) => ({
  dari: new Date(`${kunci}T00:00:00.000${OFFSET}`),
  sampai: new Date(`${kunci}T23:59:59.999${OFFSET}`),
})

export const awalHari = (v: Waktu = new Date()) => rentangHari(kunciHari(v)).dari
export const akhirHari = (v: Waktu = new Date()) => rentangHari(kunciHari(v)).sampai

export const tambahJam = (v: Waktu, jam: number) => new Date((ke(v) ?? new Date()).getTime() + jam * MS_JAM)
export const tambahHari = (v: Waktu, hari: number) => new Date((ke(v) ?? new Date()).getTime() + hari * MS_HARI)

/** Tambah bulan kalender (di WIB). 31 Jan + 1 bulan = 28/29 Feb, bukan 3 Mar. Jam tetap sama. */
export const tambahBulan = (v: Waktu, bulan: number) => {
  const d = ke(v) ?? new Date()
  const [t, b, h] = kunciHari(d).split('-').map(Number)
  const sisaMs = d.getTime() - rentangHari(kunciHari(d)).dari.getTime()
  const total = b - 1 + Math.round(bulan)
  const tahun = t + Math.floor(total / 12)
  const bulanBaru = ((total % 12) + 12) % 12
  const hariTerakhir = new Date(Date.UTC(tahun, bulanBaru + 1, 0)).getUTCDate()
  const kunci = `${tahun}-${String(bulanBaru + 1).padStart(2, '0')}-${String(Math.min(h, hariTerakhir)).padStart(2, '0')}`
  return new Date(rentangHari(kunci).dari.getTime() + sisaMs)
}

/** Selisih hari kalender WIB (b - a). Positif bila b setelah a. */
export const selisihHari = (a: Waktu, b: Waktu) => {
  const x = ke(a)
  const y = ke(b)
  if (!x || !y) return 0
  return Math.round((awalHari(y).getTime() - awalHari(x).getTime()) / MS_HARI)
}

/** Sisa waktu dalam kata: "2 hari lagi", "5 jam lagi", "lewat 3 hari". */
export const sisaWaktuKata = (sampai: Waktu, kini: Date = new Date()) => {
  const d = ke(sampai)
  if (!d) return ''
  const selisih = d.getTime() - kini.getTime()
  const abs = Math.abs(selisih)
  const hari = Math.floor(abs / MS_HARI)
  const jam = Math.floor(abs / MS_JAM)
  const teks = hari >= 1 ? `${hari} hari` : jam >= 1 ? `${jam} jam` : 'kurang dari 1 jam'
  return selisih >= 0 ? `${teks} lagi` : `lewat ${teks}`
}

/** Nilai untuk <input type="date"> (YYYY-MM-DD, WIB). */
export const nilaiTanggal = (v: Waktu) => kunciHari(v)

/** Awal bulan WIB dari kunci "YYYY-MM-DD" atau tanggal apa pun. */
export const awalBulan = (v: Waktu = new Date()) => {
  const [t, b] = kunciHari(v).split('-')
  return rentangHari(`${t}-${b}-01`).dari
}

export const akhirBulan = (v: Waktu = new Date()) => {
  const [t, b] = kunciHari(v).split('-').map(Number)
  const terakhir = new Date(Date.UTC(t, b, 0)).getUTCDate()
  return rentangHari(`${t}-${String(b).padStart(2, '0')}-${String(terakhir).padStart(2, '0')}`).sampai
}
