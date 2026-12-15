// Pemicu tugas berkala di dalam proses server itu sendiri (tanpa cron luar). Dipanggil dari instrumentation.ts
// sekali saat server menyala. Di produksi aktif otomatis; matikan dengan TUGAS_BERKALA=false.
// Alternatif/cadangan: panggil POST /transaksi/berkala dari cron server (lihat DEPLOY.md).
import config from '@payload-config'
import { getPayload } from 'payload'

import { catatJejak, jalankanTugasBerkala } from './berkala'

const SELANG_MS = 30 * 60_000
const g = globalThis as unknown as { __penjadwal?: NodeJS.Timeout }

export const penjadwalAktif = () =>
  process.env.TUGAS_BERKALA ? process.env.TUGAS_BERKALA === 'true' : process.env.NODE_ENV === 'production'

export const mulaiPenjadwal = () => {
  if (g.__penjadwal || !penjadwalAktif()) return
  let sedangJalan = false
  const jalan = async () => {
    if (sedangJalan) return
    sedangJalan = true
    try {
      const payload = await getPayload({ config })
      const hasil = await jalankanTugasBerkala(payload)
      catatJejak(hasil)
      const total = hasil.tagihanKedaluwarsa + hasil.pengingatTagihan + hasil.pengingatTerlambat + hasil.pengingatPasang + hasil.pengingatPenawaran
      if (total || hasil.galat.length) payload.logger.info({ msg: 'Tugas berkala selesai', ...hasil })
    } catch (e) {
      console.error('[tugas-berkala]', e)
    } finally {
      sedangJalan = false
    }
  }
  setTimeout(jalan, 60_000).unref()
  g.__penjadwal = setInterval(jalan, SELANG_MS)
  g.__penjadwal.unref()
}
