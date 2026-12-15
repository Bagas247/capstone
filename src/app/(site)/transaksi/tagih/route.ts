import { aksesDariBody } from '@/lib/aksi'
import { ambilPengaturan, buatTagihan, GalatBayar } from '@/lib/pembayaran'
import { asalSah, bacaJson, batasi, galat, jawab, tangani } from '@/lib/rute'
import { sisaTagihan, type JenisBayar } from '@/lib/bayar'

export const dynamic = 'force-dynamic'

/**
 * Buat tagihan baru: pelunasan sisa setelah DP, atau tagihan pengganti yang kedaluwarsa.
 * Jenisnya ditentukan server dari status pembayaran, bukan dari browser.
 */
export const POST = tangani(async (req) => {
  if (!asalSah(req)) return galat('Permintaan ditolak.', 403)
  const terlalu = batasi(req, 'tagih', 20)
  if (terlalu) return terlalu
  const a = await aksesDariBody(req, await bacaJson(req))
  const p = a.penawaran
  if (!p.disetujuiPada) throw new GalatBayar('Setujui penawaran dulu sebelum membayar.')
  if (sisaTagihan(p.hargaFinal ?? 0, p.totalDibayar ?? 0) <= 0) throw new GalatBayar('Pesanan ini sudah lunas.')

  const set = await ambilPengaturan(a.payload)
  const belumAdaUang = (p.totalDibayar ?? 0) <= 0
  const jenis: JenisBayar = !belumAdaUang ? 'pelunasan' : p.pilihanBayar === 'dp' && (p.persenDp ?? set.persenDp) < 100 ? 'dp' : 'lunas'
  const t = await buatTagihan(a.payload, p.id, jenis)
  return jawab({ ok: true, tagihan: t.nomor })
})
