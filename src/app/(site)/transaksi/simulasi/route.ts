import { aksesDariBody } from '@/lib/aksi'
import { GalatBayar, simulasiAktif } from '@/lib/pembayaran'
import { asalSah, bacaJson, batasi, galat, jawab, tangani, teks } from '@/lib/rute'

export const dynamic = 'force-dynamic'

/**
 * Menyelesaikan pembayaran palsu untuk uji coba/demo (tanpa uang sungguhan).
 * Hanya aktif bila PEMBAYARAN_SIMULASI=true DAN bukan mode produksi.
 */
export const POST = tangani(async (req) => {
  if (!simulasiAktif()) return galat('Tidak tersedia.', 404)
  if (!asalSah(req)) return galat('Permintaan ditolak.', 403)
  const terlalu = batasi(req, 'simulasi', 30)
  if (terlalu) return terlalu
  const body = await bacaJson(req)
  const a = await aksesDariBody(req, body)

  const { docs } = await a.payload.find({
    collection: 'pembayaran',
    where: { and: [{ nomor: { equals: teks(body.tagihan, 40) } }, { penawaran: { equals: a.penawaran.id } }] },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const d = docs[0]
  if (!d || d.metode !== 'simulasi' || d.status !== 'menunggu') throw new GalatBayar('Tagihan tidak bisa disimulasikan.')

  const berhasil = teks(body.hasil, 10) !== 'gagal'
  await a.payload.update({
    collection: 'pembayaran',
    id: d.id,
    data: berhasil
      ? { status: 'lunas', dibayarPada: new Date().toISOString(), diverifikasiOleh: 'Simulasi (tanpa uang sungguhan)', metodeDetail: 'simulasi' }
      : { status: 'gagal', metodeDetail: 'simulasi' },
    overrideAccess: true,
  })
  return jawab({ ok: true })
})
