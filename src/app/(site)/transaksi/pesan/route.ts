import { aksesDariBody } from '@/lib/aksi'
import { GalatBayar } from '@/lib/pembayaran'
import { asalSah, bacaJson, batasi, galat, jawab, tangani, teks } from '@/lib/rute'

export const dynamic = 'force-dynamic'

/** Kirim pesan di percakapan pesanan: pembeli (pemilik/tautan rahasia) atau tim penjualan (login admin). */
export const POST = tangani(async (req) => {
  if (!asalSah(req)) return galat('Permintaan ditolak.', 403)
  const terlalu = batasi(req, 'pesan', 30)
  if (terlalu) return terlalu
  const body = await bacaJson(req)
  const a = await aksesDariBody(req, body, { bolehStaf: true })

  const isi = teks(body.isi, 2000)
  if (!isi) throw new GalatBayar('Tulis pesannya dulu.')
  const staf = a.peran === 'staf'

  const dibuat = await a.payload.create({
    collection: 'pesan',
    data: {
      penawaran: a.penawaran.id,
      dari: staf ? 'staf' : 'pembeli',
      nama: staf ? (a.user?.name ?? a.user?.email ?? 'Tim penjualan') : a.penawaran.nama,
      isi,
      dibacaStaf: staf,
      dibacaPembeli: !staf,
    },
    overrideAccess: true,
  })
  return jawab({ ok: true, id: dibuat.id })
})
