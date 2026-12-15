import { aksesDariBody } from '@/lib/aksi'
import { kabarkanStaf, urlAdminPenawaran } from '@/lib/notifikasi'
import { catatSistem, GalatBayar } from '@/lib/pembayaran'
import { asalSah, bacaJson, batasi, galat, jawab, tangani, teks } from '@/lib/rute'
import { tglJam } from '@/lib/waktu'

export const dynamic = 'force-dynamic'

/** Pembeli menanggapi jadwal pemasangan: konfirmasi akan hadir, atau minta jadwal lain beserta alasannya. */
export const POST = tangani(async (req) => {
  if (!asalSah(req)) return galat('Permintaan ditolak.', 403)
  const terlalu = batasi(req, 'jadwal', 20)
  if (terlalu) return terlalu
  const body = await bacaJson(req)
  const a = await aksesDariBody(req, body)
  const p = a.penawaran

  if (p.status !== 'deal' || !p.jadwalPasang) throw new GalatBayar('Belum ada jadwal pemasangan yang perlu ditanggapi.')
  if (new Date(p.jadwalPasang).getTime() < Date.now() - 3600_000) throw new GalatBayar('Jadwal pemasangan ini sudah lewat.')
  const kapan = tglJam(p.jadwalPasang)
  const aksi = teks(body.aksi, 12)

  if (aksi === 'konfirmasi') {
    await a.payload.update({
      collection: 'penawaran',
      id: p.id,
      data: { jadwalPasangDikonfirmasi: new Date().toISOString(), permintaanJadwalUlang: null },
      overrideAccess: true,
    })
    await catatSistem(a.payload, p.id, `Pembeli mengonfirmasi jadwal pemasangan ${kapan}.`)
    await kabarkanStaf(a.payload, `Jadwal pasang ${p.nomor} dikonfirmasi`, `${p.nama} mengonfirmasi pemasangan ${kapan}.`, urlAdminPenawaran(p.id))
    return jawab({ ok: true })
  }

  if (aksi === 'ulang') {
    const alasan = teks(body.alasan, 500)
    if (alasan.length < 5) throw new GalatBayar('Tulis jadwal yang Anda inginkan atau alasannya (minimal 5 huruf).')
    await a.payload.update({
      collection: 'penawaran',
      id: p.id,
      data: { permintaanJadwalUlang: alasan, jadwalPasangDikonfirmasi: null },
      overrideAccess: true,
    })
    await catatSistem(a.payload, p.id, `Pembeli meminta jadwal pemasangan lain (jadwal saat ini ${kapan}): ${alasan}`)
    await kabarkanStaf(
      a.payload,
      `Permintaan jadwal pasang lain untuk ${p.nomor}`,
      `${p.nama} belum bisa pada ${kapan}.\nPermintaan: ${alasan}\n\nTetapkan jadwal baru di tab "Pemasangan & garansi".`,
      urlAdminPenawaran(p.id),
    )
    return jawab({ ok: true })
  }

  throw new GalatBayar('Pilih konfirmasi atau minta jadwal lain.')
})
