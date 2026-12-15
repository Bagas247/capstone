// Tugas yang harus berjalan sendiri tanpa ada orang yang membuka halaman:
//  1. tagihan yang lewat batas ditandai kedaluwarsa (setelah dicek ke Midtrans bila bayar online);
//  2. pengingat ke pembeli sebelum tagihan jatuh tempo;
//  3. pengingat pelunasan yang terlambat (bertahap: +1, +4, +8, +15 hari) dan kabar ke tim;
//  4. pengingat pemasangan 24 jam sebelum jadwal (ke pembeli dan tim);
//  5. pengingat penawaran harga final yang hampir habis masa berlakunya.
// Aman dijalankan berulang: setiap pengingat tercatat di database supaya tidak terkirim dua kali.
import type { Payload } from 'payload'

import { sisaTagihan, STATUS_TERBUKA, type JenisBayar, LABEL_JENIS } from './bayar'
import { kabarkanPembeli, kabarkanStaf, rp, urlAdminPenawaran } from './notifikasi'
import { ambilPengaturan, periksaKedaluwarsa } from './pembayaran'
import { selisihHari, tambahJam, tglJam } from './waktu'

const o = { overrideAccess: true as const }

/** Selisih hari terlambat pada saat pengingat ke-n (indeks = pengingatKe - 1) dikirim. */
export const JADWAL_TERLAMBAT_HARI = [1, 4, 8, 15] as const

export type HasilBerkala = {
  tagihanKedaluwarsa: number
  pengingatTagihan: number
  pengingatTerlambat: number
  pengingatPasang: number
  pengingatPenawaran: number
  galat: string[]
  selesaiPada: string
}

const idDari = (v: number | { id: number }) => (typeof v === 'object' ? v.id : v)

export const jalankanTugasBerkala = async (payload: Payload, kini = new Date()): Promise<HasilBerkala> => {
  const hasil: HasilBerkala = { tagihanKedaluwarsa: 0, pengingatTagihan: 0, pengingatTerlambat: 0, pengingatPasang: 0, pengingatPenawaran: 0, galat: [], selesaiPada: '' }
  const catatGalat = (tugas: string, e: unknown) => {
    const pesan = e instanceof Error ? e.message : String(e)
    hasil.galat.push(`${tugas}: ${pesan}`)
    payload.logger.error({ err: e, msg: `Tugas berkala gagal: ${tugas}` })
  }
  const set = await ambilPengaturan(payload)
  const iso = kini.toISOString()

  // 1. Tagihan kedaluwarsa
  try {
    const lewat = await payload.find({
      collection: 'pembayaran',
      where: { and: [{ status: { equals: 'menunggu' } }, { tenggat: { less_than: iso } }] },
      limit: 200,
      depth: 0,
      ...o,
    })
    for (const d of lewat.docs) {
      try {
        const baru = await periksaKedaluwarsa(payload, d)
        if (baru.status === 'kedaluwarsa') hasil.tagihanKedaluwarsa++
      } catch (e) {
        catatGalat(`kedaluwarsa ${d.nomor}`, e)
      }
    }
  } catch (e) {
    catatGalat('kedaluwarsa', e)
  }

  // 2. Pengingat sebelum jatuh tempo
  try {
    const hampir = await payload.find({
      collection: 'pembayaran',
      where: {
        and: [
          { status: { equals: 'menunggu' } },
          { tenggat: { greater_than: iso } },
          { tenggat: { less_than_equal: tambahJam(kini, set.pengingatJam).toISOString() } },
          { or: [{ pengingatKe: { equals: 0 } }, { pengingatKe: { exists: false } }] },
        ],
      },
      limit: 200,
      depth: 0,
      ...o,
    })
    for (const d of hampir.docs) {
      try {
        const p = await payload.findByID({ collection: 'penawaran', id: idDari(d.penawaran as number | { id: number }), depth: 0, ...o })
        if (p.status === 'batal') continue
        const label = `${LABEL_JENIS[d.jenis as JenisBayar]} ${d.nomor} (${rp(d.jumlah)})`
        await kabarkanPembeli(
          payload,
          { nomor: p.nomor, token: p.token, email: p.email, nama: p.nama },
          `Pengingat: tagihan ${p.nomor} jatuh tempo`,
          `Tagihan ${label} jatuh tempo ${tglJam(d.tenggat)}.\nBayar sebelum waktu itu supaya pesanan Anda tetap berjalan tanpa perlu membuat tagihan baru.`,
        )
        await payload.update({ collection: 'pembayaran', id: d.id, data: { pengingatKe: 1, pengingatPada: iso }, ...o })
        hasil.pengingatTagihan++
      } catch (e) {
        catatGalat(`pengingat ${d.nomor}`, e)
      }
    }
  } catch (e) {
    catatGalat('pengingat tagihan', e)
  }

  // 3. Pelunasan yang terlambat
  try {
    const telat = await payload.find({
      collection: 'pembayaran',
      where: { and: [{ jenis: { equals: 'pelunasan' } }, { status: { equals: 'kedaluwarsa' } }, { pengingatKe: { less_than: 5 } }] },
      limit: 200,
      depth: 0,
      ...o,
    })
    for (const d of telat.docs) {
      try {
        const penawaranId = idDari(d.penawaran as number | { id: number })
        const p = await payload.findByID({ collection: 'penawaran', id: penawaranId, depth: 0, ...o })
        const sisa = sisaTagihan(p.hargaFinal ?? 0, p.totalDibayar ?? 0)
        const lain = await payload.count({
          collection: 'pembayaran',
          where: { and: [{ penawaran: { equals: penawaranId } }, { id: { not_equals: d.id } }, { status: { in: [...STATUS_TERBUKA] } }] },
          ...o,
        })
        // Sudah lunas / batal / sedang diurus lewat tagihan lain: tidak perlu diingatkan lagi.
        if (p.status === 'batal' || sisa <= 0 || lain.totalDocs > 0) {
          await payload.update({ collection: 'pembayaran', id: d.id, data: { pengingatKe: 99 }, ...o })
          continue
        }
        const ke = Math.max(d.pengingatKe ?? 0, 1) // 1..4 = pengingat terlambat ke-n
        const ambang = JADWAL_TERLAMBAT_HARI[ke - 1]
        const terlambat = selisihHari(d.tenggat, kini)
        if (ambang === undefined || terlambat < ambang) continue

        await kabarkanPembeli(
          payload,
          { nomor: p.nomor, token: p.token, email: p.email, nama: p.nama },
          `Pelunasan ${p.nomor} sudah jatuh tempo`,
          `Pelunasan pesanan Anda sebesar ${rp(sisa)} jatuh tempo ${terlambat} hari lalu (${tglJam(d.tenggat)}).\nBuka halaman pesanan dan pilih "Bayar sisa sekarang" untuk membuat tagihan baru. Bila ada kendala, tulis di percakapan pesanan.`,
        )
        if (ke === 1 || ke === 4) {
          await kabarkanStaf(
            payload,
            `Pelunasan ${p.nomor} terlambat ${terlambat} hari (${rp(sisa)})`,
            `${p.nama} belum melunasi ${rp(sisa)}. Pengingat ke-${ke} sudah dikirim ke pembeli.${ke === 4 ? '\nIni pengingat terakhir otomatis: hubungi pembeli langsung.' : ''}`,
            urlAdminPenawaran(p.id),
          )
        }
        await payload.update({ collection: 'pembayaran', id: d.id, data: { pengingatKe: ke + 1, pengingatPada: iso }, ...o })
        hasil.pengingatTerlambat++
      } catch (e) {
        catatGalat(`terlambat ${d.nomor}`, e)
      }
    }
  } catch (e) {
    catatGalat('pelunasan terlambat', e)
  }

  // 4. Pengingat pemasangan (24 jam sebelum jadwal)
  try {
    const dekat = await payload.find({
      collection: 'penawaran',
      where: {
        and: [
          { status: { equals: 'deal' } },
          { jadwalPasang: { greater_than: iso } },
          { jadwalPasang: { less_than_equal: tambahJam(kini, 24).toISOString() } },
          { pengingatPasangPada: { exists: false } },
        ],
      },
      limit: 100,
      depth: 0,
      ...o,
    })
    for (const p of dekat.docs) {
      try {
        const info = { nomor: p.nomor, token: p.token, email: p.email, nama: p.nama }
        const kapan = tglJam(p.jadwalPasang)
        await kabarkanPembeli(
          payload,
          info,
          `Pengingat: pemasangan ${p.nomor} besok`,
          `Pemasangan dijadwalkan ${kapan}${p.timPasang ? ` oleh ${p.timPasang}` : ''}.\nMohon pastikan lokasi sudah siap${p.alamat ? ` (${p.alamat})` : ''} dan ada yang menerima tim kami.${p.jadwalPasangDikonfirmasi ? '' : '\nJadwal ini belum Anda konfirmasi: konfirmasi atau ajukan jadwal lain lewat halaman pesanan.'}`,
        )
        await kabarkanStaf(
          payload,
          `Pemasangan besok: ${p.nomor}`,
          `${p.nama}${p.alamat ? `, ${p.alamat}` : ''}${p.whatsapp ? `, ${p.whatsapp}` : ''}\n${kapan}${p.timPasang ? ` · ${p.timPasang}` : ''}\n${p.jadwalPasangDikonfirmasi ? 'Sudah dikonfirmasi pembeli.' : 'BELUM dikonfirmasi pembeli.'}`,
          urlAdminPenawaran(p.id),
        )
        await payload.update({ collection: 'penawaran', id: p.id, data: { pengingatPasangPada: iso }, ...o })
        hasil.pengingatPasang++
      } catch (e) {
        catatGalat(`pasang ${p.nomor}`, e)
      }
    }
  } catch (e) {
    catatGalat('pengingat pasang', e)
  }

  // 5. Penawaran yang hampir habis masa berlakunya
  try {
    const hampirHabis = await payload.find({
      collection: 'penawaran',
      where: {
        and: [
          { status: { equals: 'dikirim' } },
          { disetujuiPada: { exists: false } },
          { berlakuSampai: { greater_than: iso } },
          { berlakuSampai: { less_than_equal: tambahJam(kini, 48).toISOString() } },
          { pengingatBerlakuPada: { exists: false } },
        ],
      },
      limit: 100,
      depth: 0,
      ...o,
    })
    for (const p of hampirHabis.docs) {
      try {
        await kabarkanPembeli(
          payload,
          { nomor: p.nomor, token: p.token, email: p.email, nama: p.nama },
          `Penawaran ${p.nomor} hampir habis masa berlakunya`,
          `Penawaran harga final ${rp(p.hargaFinal ?? 0)} berlaku sampai ${tglJam(p.berlakuSampai)}.\nSetujui sebelum waktu itu, atau minta perpanjangan lewat percakapan pesanan.`,
        )
        await payload.update({ collection: 'penawaran', id: p.id, data: { pengingatBerlakuPada: iso }, ...o })
        hasil.pengingatPenawaran++
      } catch (e) {
        catatGalat(`penawaran ${p.nomor}`, e)
      }
    }
  } catch (e) {
    catatGalat('pengingat penawaran', e)
  }

  hasil.selesaiPada = new Date().toISOString()
  return hasil
}

/** Jejak terakhir tugas berkala berjalan (di memori proses; dipakai dasbor untuk memberi peringatan). */
type Jejak = { terakhir: string; hasil: HasilBerkala }
const g = globalThis as unknown as { __berkala?: Jejak }
export const catatJejak = (hasil: HasilBerkala) => {
  g.__berkala = { terakhir: hasil.selesaiPada, hasil }
}
export const jejakTerakhir = () => g.__berkala ?? null
