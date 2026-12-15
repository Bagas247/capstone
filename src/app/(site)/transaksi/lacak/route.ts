import { asalSah, bacaJson, batasi, galat, jawab, tangani, teks } from '@/lib/rute'
import { payloadKu } from '@/lib/server'

export const dynamic = 'force-dynamic'

/**
 * Lacak pesanan tanpa akun: nomor pesanan + email yang dipakai saat memesan.
 * Dibatasi ketat per alamat IP karena nomor pesanan memuat kode acak pendek.
 */
export const POST = tangani(async (req) => {
  if (!asalSah(req)) return galat('Permintaan ditolak.', 403)
  const terlalu = batasi(req, 'lacak', 8)
  if (terlalu) return terlalu
  const body = await bacaJson(req)
  const nomor = teks(body.nomor, 60).toUpperCase()
  const email = teks(body.email, 120).toLowerCase()
  const gagal = () => galat('Nomor pesanan atau email tidak cocok.', 404)
  if (!nomor || !email) return gagal()

  const payload = await payloadKu()
  const { docs } = await payload.find({
    collection: 'penawaran',
    where: { nomor: { equals: nomor } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const p = docs[0]
  if (!p || !p.token || (p.email ?? '').toLowerCase() !== email) return gagal()
  return jawab({ ok: true, url: `/pesanan/${encodeURIComponent(p.nomor ?? '')}?t=${encodeURIComponent(p.token)}` })
})
