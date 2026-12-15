// Aturan pembayaran yang dipakai bersama oleh server dan browser (tanpa akses database di sini,
// supaya mudah diuji dan tidak bisa berbeda antara tampilan dan server). Aman dipakai di browser.

export type JenisBayar = 'dp' | 'pelunasan' | 'lunas'
export type StatusBayar = 'menunggu' | 'verifikasi' | 'lunas' | 'ditolak' | 'gagal' | 'kedaluwarsa' | 'batal'
export type MetodeBayar = 'midtrans' | 'transfer' | 'simulasi' | 'manual'
export type RingkasBayar = 'belum' | 'dp' | 'lunas'

export const LABEL_JENIS: Record<JenisBayar, string> = {
  dp: 'Uang muka (DP)',
  pelunasan: 'Pelunasan',
  lunas: 'Pembayaran penuh',
}

export const LABEL_STATUS_BAYAR: Record<StatusBayar, string> = {
  menunggu: 'Menunggu pembayaran',
  verifikasi: 'Menunggu verifikasi admin',
  lunas: 'Lunas',
  ditolak: 'Bukti ditolak',
  gagal: 'Gagal',
  kedaluwarsa: 'Kedaluwarsa',
  batal: 'Dibatalkan',
}

export const LABEL_METODE: Record<MetodeBayar, string> = {
  midtrans: 'Pembayaran online (VA, e-wallet, QRIS, kartu)',
  transfer: 'Transfer bank manual',
  simulasi: 'Simulasi (hanya uji coba)',
  manual: 'Dicatat admin (tunai / transfer)',
}

export const LABEL_RINGKAS_BAYAR: Record<RingkasBayar, string> = {
  belum: 'Belum dibayar',
  dp: 'DP terbayar',
  lunas: 'Lunas',
}

/** Status tagihan yang masih bisa dibayar / diproses. */
export const STATUS_TERBUKA: StatusBayar[] = ['menunggu', 'verifikasi', 'ditolak']
/** Status penawaran yang masih boleh dibatalkan sendiri oleh pembeli (sebelum ada uang masuk). */
export const STATUS_BISA_BATAL_PEMBELI = ['baru', 'dihubungi', 'survei', 'dikirim']

export const BATAS_PERSEN_DP = { min: 10, max: 100 }

const bulat = (n: number) => Math.round(Number.isFinite(n) ? n : 0)

/** Jepit persen DP ke batas wajar (default 50%). */
export const persenDpAman = (v: unknown, cadangan = 50) => {
  const n = Number(v)
  const nilai = Number.isFinite(n) && n > 0 ? n : cadangan
  return Math.min(BATAS_PERSEN_DP.max, Math.max(BATAS_PERSEN_DP.min, Math.round(nilai)))
}

/** Jumlah uang muka dari harga final. Persen 100 berarti tidak ada pembagian (bayar penuh). */
export const hitungDp = (hargaFinal: number, persen: number) => {
  const total = Math.max(0, bulat(hargaFinal))
  return Math.min(total, bulat((total * persenDpAman(persen)) / 100))
}

/** Sisa yang belum dibayar. Tidak pernah negatif. */
export const sisaTagihan = (hargaFinal: number, totalDibayar: number) =>
  Math.max(0, bulat(hargaFinal) - bulat(totalDibayar))

export const ringkasBayar = (hargaFinal: number, totalDibayar: number): RingkasBayar => {
  const dibayar = bulat(totalDibayar)
  if (dibayar <= 0) return 'belum'
  return hargaFinal > 0 && dibayar >= bulat(hargaFinal) ? 'lunas' : 'dp'
}

/** Jumlah yang boleh ditagih untuk satu jenis pembayaran. */
export const jumlahTagihan = (jenis: JenisBayar, hargaFinal: number, totalDibayar: number, persenDp: number) => {
  const sisa = sisaTagihan(hargaFinal, totalDibayar)
  if (jenis === 'dp') return Math.min(sisa, hitungDp(hargaFinal, persenDp))
  return sisa
}

export const tenggatDari = (jam: number, dari = new Date()) =>
  new Date(dari.getTime() + Math.max(1, Math.min(24 * 14, Math.round(jam || 48))) * 3600_000)

export const sudahLewat = (tenggat: string | Date | null | undefined, kini = new Date()) =>
  !!tenggat && new Date(tenggat).getTime() < kini.getTime()

/** Penawaran yang sudah dikirim tetapi melewati masa berlakunya (pembeli harus minta diperbarui). */
export const penawaranKedaluwarsa = (
  p: { status?: string | null; disetujuiPada?: string | null; berlakuSampai?: string | Date | null },
  kini = new Date(),
) => p.status === 'dikirim' && !p.disetujuiPada && sudahLewat(p.berlakuSampai, kini)

/** Status yang bisa dipilih pembeli setelah penawaran dikirim. */
export const bolehSetujui = (
  p: { status?: string | null; hargaFinal?: number | null; disetujuiPada?: string | null; berlakuSampai?: string | Date | null },
  kini = new Date(),
) => p.status === 'dikirim' && Number(p.hargaFinal) > 0 && !p.disetujuiPada && !penawaranKedaluwarsa(p, kini)

export const bolehBatalPembeli = (p: { status?: string | null; totalDibayar?: number | null }) =>
  STATUS_BISA_BATAL_PEMBELI.includes(p.status ?? '') && !(Number(p.totalDibayar) > 0)

/**
 * Isi pesanan (produk, ukuran, warna, kaca, jumlah) hanya boleh diubah sebelum ada uang masuk dan selama
 * tidak ada bukti transfer yang sedang diperiksa admin. Mengubahnya membatalkan persetujuan harga lama.
 */
export const bolehUbahItem = (p: { status?: string | null; totalDibayar?: number | null }, adaVerifikasi = false) =>
  STATUS_BISA_BATAL_PEMBELI.includes(p.status ?? '') && !(Number(p.totalDibayar) > 0) && !adaVerifikasi

/** Data pemesan (nama, HP, alamat, catatan) masih boleh dilengkapi sampai pekerjaan selesai. */
export const bolehUbahKontak = (p: { status?: string | null }) => !['selesai', 'batal'].includes(p.status ?? '')

/** Waktu standar sistem pembayaran. Nilai nyata dibaca dari Pengaturan pembayaran. */
export const WAKTU_BAWAAN = {
  batasBayarJam: 48, // DP atau bayar penuh: sejak tagihan dibuat
  batasPelunasanHari: 7, // pelunasan: sejak pekerjaan diserahterimakan
  masaBerlakuPenawaranHari: 14, // penawaran harga final: sejak dikirim
  pengingatJam: 24, // pengingat dikirim sekian jam sebelum jatuh tempo
} as const

export type AturanWaktu = { batasBayarJam: number; batasPelunasanHari: number }

/** Jatuh tempo suatu tagihan: DP/bayar penuh dalam hitungan jam, pelunasan dalam hitungan hari. */
export const tenggatTagihan = (jenis: JenisBayar, aturan: AturanWaktu, dari = new Date()) =>
  jenis === 'pelunasan'
    ? new Date(dari.getTime() + Math.max(1, Math.min(60, Math.round(aturan.batasPelunasanHari || WAKTU_BAWAAN.batasPelunasanHari))) * 24 * 3600_000)
    : tenggatDari(aturan.batasBayarJam, dari)

export type TahapBayar = {
  kode: JenisBayar
  judul: string
  jumlah: number
  keterangan: string
  terbayar: boolean
}

/**
 * Rencana pembayaran yang ditampilkan ke pembeli: kapan harus membayar berapa.
 * Belum memilih = tampilkan rencana standar (DP lalu pelunasan) bila DP < 100%.
 */
export const rencanaBayar = (
  hargaFinal: number,
  persenDp: number,
  pilihan: 'dp' | 'lunas' | null | undefined,
  totalDibayar: number,
  aturan: AturanWaktu,
): TahapBayar[] => {
  const total = Math.max(0, bulat(hargaFinal))
  if (total <= 0) return []
  const dibayar = bulat(totalDibayar)
  const persen = persenDpAman(persenDp)
  const bagi = persen < 100 && pilihan !== 'lunas'
  if (!bagi) {
    return [
      {
        kode: 'lunas',
        judul: 'Pembayaran penuh',
        jumlah: total,
        keterangan: `Dibayar sekali setelah Anda menyetujui penawaran, paling lambat ${aturan.batasBayarJam} jam sejak tagihan dibuat.`,
        terbayar: dibayar >= total,
      },
    ]
  }
  const dp = hitungDp(total, persen)
  return [
    {
      kode: 'dp',
      judul: `Uang muka (DP ${persen}%)`,
      jumlah: dp,
      keterangan: `Dibayar setelah Anda menyetujui penawaran, paling lambat ${aturan.batasBayarJam} jam sejak tagihan dibuat. Produksi dimulai setelah DP diterima.`,
      terbayar: dibayar >= dp,
    },
    {
      kode: 'pelunasan',
      judul: 'Pelunasan',
      jumlah: total - dp,
      keterangan: `Dibayar setelah pemasangan selesai dan diserahterimakan, paling lambat ${aturan.batasPelunasanHari} hari kemudian. Garansi berlaku penuh setelah lunas.`,
      terbayar: dibayar >= total,
    },
  ]
}
