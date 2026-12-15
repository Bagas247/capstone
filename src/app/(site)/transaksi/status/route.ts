import { cariPesanan, muatPesanan, tandaiDibaca } from '@/lib/pesanan'
import { galat, jawab, tangani } from '@/lib/rute'

export const dynamic = 'force-dynamic'

/** Data terbaru satu pesanan (dipakai untuk menyegarkan halaman pesanan dan percakapan di panel admin). */
export const GET = tangani(async (req) => {
  const u = new URL(req.url)
  const a = await cariPesanan(u.searchParams.get('nomor') ?? '', u.searchParams.get('t'), req.headers)
  if (!a) return galat('Pesanan tidak ditemukan.', 404)
  const data = await muatPesanan(a, { sinkron: u.searchParams.get('sinkron') === '1' })
  if (u.searchParams.get('baca') === '1') await tandaiDibaca(a)
  return jawab(data)
})
