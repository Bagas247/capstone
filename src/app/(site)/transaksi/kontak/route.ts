import { asalSah, bacaJson, batasi, galat, jawab, tangani, teks } from '@/lib/rute'
import { payloadKu } from '@/lib/server'

export const dynamic = 'force-dynamic'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Pertanyaan umum dari pengunjung (belum punya pesanan). Dijawab admin lewat email dari panel. */
export const POST = tangani(async (req) => {
  if (!asalSah(req)) return galat('Permintaan ditolak.', 403)
  const terlalu = batasi(req, 'kontak', 4)
  if (terlalu) return terlalu
  const body = await bacaJson(req)
  if (teks(body.situs)) return jawab({ ok: true }) // jebakan bot: pura-pura berhasil
  const nama = teks(body.nama, 80)
  const email = teks(body.email, 120).toLowerCase()
  const isi = teks(body.isi, 2000)
  if (!nama || !isi) return galat('Nama dan pertanyaan wajib diisi.')
  if (!EMAIL.test(email)) return galat('Alamat email belum benar.')

  const payload = await payloadKu()
  await payload.create({ collection: 'pesan-umum', data: { nama, email, isi }, overrideAccess: true })
  return jawab({ ok: true })
})
