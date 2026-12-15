import { bolehBatalPembeli } from '@/lib/bayar'
import { aksesDariBody } from '@/lib/aksi'
import { kabarkanStaf, urlAdminPenawaran } from '@/lib/notifikasi'
import { batalkanPesanan, GalatBayar } from '@/lib/pembayaran'
import { asalSah, bacaJson, batasi, galat, jawab, tangani, teks } from '@/lib/rute'

export const dynamic = 'force-dynamic'

/** Pembeli membatalkan pesanan sendiri. Hanya selama belum ada uang yang masuk. */
export const POST = tangani(async (req) => {
  if (!asalSah(req)) return galat('Permintaan ditolak.', 403)
  const terlalu = batasi(req, 'batal', 10)
  if (terlalu) return terlalu
  const body = await bacaJson(req)
  const a = await aksesDariBody(req, body)
  const p = a.penawaran

  if (p.status === 'batal') throw new GalatBayar('Pesanan ini sudah dibatalkan.')
  if (!bolehBatalPembeli(p)) {
    throw new GalatBayar('Pesanan ini sudah berjalan dan ada pembayaran yang masuk. Untuk pembatalan, kirim pesan ke tim kami lewat percakapan pesanan.')
  }
  // Tagihan yang sedang diperiksa admin tidak boleh dibatalkan diam-diam.
  const { totalDocs } = await a.payload.count({
    collection: 'pembayaran',
    where: { and: [{ penawaran: { equals: p.id } }, { status: { equals: 'verifikasi' } }] },
    overrideAccess: true,
  })
  if (totalDocs > 0) throw new GalatBayar('Ada bukti pembayaran yang sedang diperiksa. Tunggu hasilnya, atau kirim pesan ke tim kami.')

  const alasan = teks(body.alasan, 300)
  await batalkanPesanan(a.payload, p.id, `pembeli (${p.nama})`, alasan || undefined)
  await kabarkanStaf(a.payload, `Pesanan ${p.nomor} dibatalkan pembeli`, `${p.nama} membatalkan pesanan.${alasan ? `\nAlasan: ${alasan}` : ''}`, urlAdminPenawaran(p.id))
  return jawab({ ok: true })
})
