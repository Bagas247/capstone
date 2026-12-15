import { aksesDariBody } from '@/lib/aksi'
import { jenisDariIsi, MAKS_BYTE_BERKAS as MAKS_BYTE } from '@/lib/berkas'
import { ambilPengaturan, GalatBayar } from '@/lib/pembayaran'
import { asalSah, batasi, galat, jawab, tangani, teks } from '@/lib/rute'

export const dynamic = 'force-dynamic'

/** Pembeli mengunggah bukti transfer untuk satu tagihan; admin memeriksanya di panel. */
export const POST = tangani(async (req) => {
  if (!asalSah(req)) return galat('Permintaan ditolak.', 403)
  const terlalu = batasi(req, 'bukti', 10)
  if (terlalu) return terlalu

  const form = await req.formData().catch(() => null)
  if (!form) throw new GalatBayar('Format unggahan tidak dikenali.')
  const body = { nomor: form.get('nomor'), t: form.get('t') }
  const a = await aksesDariBody(req, body)

  const berkas = form.get('file')
  if (!(berkas instanceof File) || berkas.size === 0) throw new GalatBayar('Pilih foto atau PDF bukti transfer.')
  if (berkas.size > MAKS_BYTE) throw new GalatBayar('Ukuran file maksimal 5 MB.')
  const data = Buffer.from(await berkas.arrayBuffer())
  const jenis = jenisDariIsi(data)
  if (!jenis) throw new GalatBayar('File harus berupa foto (JPG, PNG, WEBP) atau PDF.')

  const { docs } = await a.payload.find({
    collection: 'pembayaran',
    where: { and: [{ nomor: { equals: teks(form.get('tagihan'), 40) } }, { penawaran: { equals: a.penawaran.id } }] },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const d = docs[0]
  if (!d) throw new GalatBayar('Tagihan tidak ditemukan.', 404)
  if (d.status !== 'menunggu' && d.status !== 'ditolak') {
    throw new GalatBayar(d.status === 'lunas' ? 'Tagihan ini sudah dibayar.' : d.status === 'verifikasi' ? 'Bukti Anda sedang diperiksa.' : 'Tagihan ini tidak bisa dibayar lagi. Buat tagihan baru.')
  }
  if (a.penawaran.status === 'batal') throw new GalatBayar('Pesanan ini sudah dibatalkan.')
  const set = await ambilPengaturan(a.payload)
  if (!set.rekening.length) throw new GalatBayar('Transfer manual belum tersedia.')

  const bukti = await a.payload.create({
    collection: 'bukti-bayar',
    data: { keterangan: `${d.nomor} · ${a.penawaran.nomor}` },
    file: { data, mimetype: jenis.mime, name: `bukti.${jenis.ext}`, size: data.length },
    overrideAccess: true,
  })
  await a.payload.update({
    collection: 'pembayaran',
    id: d.id,
    data: { metode: 'transfer', bukti: bukti.id, catatanPembeli: teks(form.get('catatan'), 500), status: 'verifikasi', alasanTolak: null },
    overrideAccess: true,
  })
  return jawab({ ok: true })
})
