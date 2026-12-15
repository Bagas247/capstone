import { aksesDariBody } from '@/lib/aksi'
import { batalkanMidtrans } from '@/lib/midtrans'
import { ambilPengaturan, GalatBayar, mulaiMidtrans, periksaKedaluwarsa, sinkronMidtrans } from '@/lib/pembayaran'
import type { Pembayaran } from '@/payload-types'
import { asalSah, bacaJson, batasi, galat, jawab, tangani, teks } from '@/lib/rute'

export const dynamic = 'force-dynamic'

/** Pembeli memilih cara membayar satu tagihan. Mengembalikan tautan bayar (online) atau petunjuk (transfer). */
export const POST = tangani(async (req) => {
  if (!asalSah(req)) return galat('Permintaan ditolak.', 403)
  const terlalu = batasi(req, 'bayar', 30)
  if (terlalu) return terlalu
  const body = await bacaJson(req)
  const a = await aksesDariBody(req, body)
  const metode = teks(body.metode, 12)

  const { docs } = await a.payload.find({
    collection: 'pembayaran',
    where: { and: [{ nomor: { equals: teks(body.tagihan, 40) } }, { penawaran: { equals: a.penawaran.id } }] },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  let d = docs[0] as Pembayaran | undefined
  if (!d) throw new GalatBayar('Tagihan tidak ditemukan.', 404)
  if (a.penawaran.status === 'batal') throw new GalatBayar('Pesanan ini sudah dibatalkan.')

  if (d.status === 'menunggu') d = await sinkronMidtrans(a.payload, d)
  if (d.status === 'menunggu') d = await periksaKedaluwarsa(a.payload, d)
  if (d.status === 'lunas') throw new GalatBayar('Tagihan ini sudah dibayar.')
  if (d.status === 'kedaluwarsa') throw new GalatBayar('Tagihan sudah kedaluwarsa. Buat tagihan baru dari halaman pesanan.')
  if (d.status === 'verifikasi') throw new GalatBayar('Pembayaran Anda sedang diperiksa admin.')
  if (d.status !== 'menunggu' && d.status !== 'ditolak') throw new GalatBayar('Tagihan ini tidak bisa dibayar lagi. Buat tagihan baru.')

  const set = await ambilPengaturan(a.payload)

  if (metode === 'midtrans') {
    if (d.status !== 'menunggu') throw new GalatBayar('Tagihan ini harus dibayar lewat transfer ulang. Unggah bukti yang benar.')
    const url = await mulaiMidtrans(a.payload, d, a.penawaran)
    return jawab({ ok: true, redirectUrl: url })
  }

  if (metode === 'transfer') {
    if (!set.rekening.length) throw new GalatBayar('Transfer manual belum tersedia. Pakai cara bayar lain.')
    if (d.metode === 'midtrans' && d.orderIdGateway) await batalkanMidtrans(d.orderIdGateway)
    if (d.metode !== 'transfer') {
      await a.payload.update({
        collection: 'pembayaran',
        id: d.id,
        data: { metode: 'transfer', orderIdGateway: null, snapToken: null, redirectUrl: null, gatewayDibuat: null },
        overrideAccess: true,
      })
    }
    return jawab({ ok: true, transfer: true })
  }

  if (metode === 'simulasi') {
    if (!set.simulasi) throw new GalatBayar('Mode simulasi tidak aktif.', 403)
    await a.payload.update({ collection: 'pembayaran', id: d.id, data: { metode: 'simulasi' }, overrideAccess: true })
    return jawab({ ok: true, simulasi: true })
  }

  throw new GalatBayar('Pilih cara pembayaran yang tersedia.')
})
