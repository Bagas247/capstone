import { aksesDariBody } from '@/lib/aksi'
import { GalatBayar } from '@/lib/pembayaran'
import { asalSah, bacaJson, batasi, galat, jawab, tangani } from '@/lib/rute'
import { terapkanUbahan, type PerubahanMasuk } from '@/lib/ubah'

export const dynamic = 'force-dynamic'

/**
 * Ubah pesanan: pembeli (pemilik akun / pemegang tautan) atau admin.
 * Data pemesan boleh diubah sampai pekerjaan selesai; isi pesanan hanya sebelum ada pembayaran masuk.
 * Harga selalu dihitung ulang di server.
 */
export const POST = tangani(async (req) => {
  if (!asalSah(req)) return galat('Permintaan ditolak.', 403)
  const terlalu = batasi(req, 'ubah', 20)
  if (terlalu) return terlalu
  const body = await bacaJson(req)
  const a = await aksesDariBody(req, body, { bolehStaf: true })

  const { kontak, items } = body as { kontak?: unknown; items?: unknown }
  if (kontak !== undefined && (typeof kontak !== 'object' || kontak === null || Array.isArray(kontak))) throw new GalatBayar('Format data pemesan tidak dikenali.')
  if (items !== undefined && !Array.isArray(items)) throw new GalatBayar('Format isi pesanan tidak dikenali.')

  const hasil = await terapkanUbahan(a, { kontak: kontak as PerubahanMasuk['kontak'], items: items as PerubahanMasuk['items'] })
  return jawab({ ok: true, ...hasil })
})
