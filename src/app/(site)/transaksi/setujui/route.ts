import { bolehSetujui, hitungDp } from '@/lib/bayar'
import { aksesDariBody } from '@/lib/aksi'
import { kabarkanStaf, rp, urlAdminPenawaran } from '@/lib/notifikasi'
import { ambilPengaturan, buatTagihan, catatSistem, GalatBayar } from '@/lib/pembayaran'
import { asalSah, bacaJson, batasi, galat, jawab, tangani, teks } from '@/lib/rute'

export const dynamic = 'force-dynamic'

/** Pembeli menyetujui penawaran harga final, memilih DP atau bayar lunas, lalu sistem membuat tagihannya. */
export const POST = tangani(async (req) => {
  if (!asalSah(req)) return galat('Permintaan ditolak.', 403)
  const terlalu = batasi(req, 'setujui', 20)
  if (terlalu) return terlalu
  const body = await bacaJson(req)
  const a = await aksesDariBody(req, body)
  const p = a.penawaran

  if (!bolehSetujui(p)) {
    throw new GalatBayar(p.disetujuiPada ? 'Penawaran ini sudah Anda setujui.' : 'Penawaran belum bisa disetujui. Tunggu sampai tim mengirim harga final.')
  }
  const set = await ambilPengaturan(a.payload)
  const persen = p.persenDp ?? set.persenDp
  const dpBerlaku = persen < 100
  const pilihan = teks(body.pilihan, 10) === 'dp' && dpBerlaku ? 'dp' : 'lunas'

  await a.payload.update({
    collection: 'penawaran',
    id: p.id,
    data: { disetujuiPada: new Date().toISOString(), pilihanBayar: pilihan },
    overrideAccess: true,
  })
  const tagihan = await buatTagihan(a.payload, p.id, pilihan === 'dp' ? 'dp' : 'lunas')
  const hargaFinal = p.hargaFinal ?? 0
  await catatSistem(
    a.payload,
    p.id,
    `Anda menyetujui penawaran ${rp(hargaFinal)}. ${pilihan === 'dp' ? `DP ${persen}% (${rp(hitungDp(hargaFinal, persen))}) dibayar dulu, sisanya setelah pemasangan.` : 'Pembayaran penuh.'}`,
  )
  await kabarkanStaf(a.payload, `Penawaran ${p.nomor} disetujui pembeli`, `${p.nama} menyetujui penawaran ${rp(hargaFinal)} (${pilihan === 'dp' ? `DP ${persen}%` : 'bayar lunas'}). Menunggu pembayaran.`, urlAdminPenawaran(p.id))
  return jawab({ ok: true, tagihan: tagihan.nomor })
})
