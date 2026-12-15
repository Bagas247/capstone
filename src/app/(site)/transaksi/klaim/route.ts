import { aksesDariBody } from '@/lib/aksi'
import { jenisDariIsi, MAKS_BYTE_BERKAS } from '@/lib/berkas'
import { bolehKlaim, hitungGaransi, KLAIM_TERBUKA } from '@/lib/garansi'
import { GalatBayar } from '@/lib/pembayaran'
import { nomorKlaim } from '@/lib/rahasia'
import { asalSah, batasi, galat, jawab, tangani, teks } from '@/lib/rute'

export const dynamic = 'force-dynamic'

const MAKS_FOTO = 4
const MAKS_KLAIM_TERBUKA = 5

/**
 * Pembeli mengajukan klaim garansi dengan foto kerusakan. Server memastikan garansi pesanan ini memang aktif
 * (selesai dipasang, sudah lunas, dan masa berlaku produk yang dimaksud belum habis) sebelum klaim diterima.
 */
export const POST = tangani(async (req) => {
  if (!asalSah(req)) return galat('Permintaan ditolak.', 403)
  const terlalu = batasi(req, 'klaim', 5)
  if (terlalu) return terlalu

  const form = await req.formData().catch(() => null)
  if (!form) throw new GalatBayar('Format unggahan tidak dikenali.')
  const a = await aksesDariBody(req, { nomor: form.get('nomor'), t: form.get('t') })
  const p = a.penawaran

  const g = hitungGaransi({
    status: p.status,
    statusBayar: p.statusBayar,
    tanggalSelesai: p.tanggalSelesai,
    items: p.items as { namaProduk?: string | null; jaminan?: unknown }[] | null,
  })
  if (g.fase === 'menunggu-lunas') throw new GalatBayar('Garansi baru aktif setelah pesanan lunas. Selesaikan pelunasan dulu, lalu ajukan klaim.')
  if (g.fase === 'belum') throw new GalatBayar('Garansi mulai berlaku setelah pemasangan selesai dan diserahterimakan.')
  if (g.fase === 'berakhir') throw new GalatBayar('Masa garansi pesanan ini sudah berakhir.')

  const namaItem = teks(form.get('item'), 120)
  if (!namaItem || !bolehKlaim(g, namaItem)) throw new GalatBayar('Pilih produk yang masa garansinya masih berlaku.')
  const judul = teks(form.get('judul'), 120)
  const deskripsi = teks(form.get('deskripsi'), 2000)
  if (judul.length < 3) throw new GalatBayar('Tulis ringkasan masalah (minimal 3 huruf).')
  if (deskripsi.length < 10) throw new GalatBayar('Jelaskan kerusakannya dengan lebih lengkap (minimal 10 huruf).')

  const { totalDocs: terbuka } = await a.payload.count({
    collection: 'klaim-garansi',
    where: { and: [{ penawaran: { equals: p.id } }, { status: { in: [...KLAIM_TERBUKA] } }] },
    overrideAccess: true,
  })
  if (terbuka >= MAKS_KLAIM_TERBUKA) throw new GalatBayar('Masih ada beberapa klaim yang sedang ditangani. Tunggu tanggapan tim, atau tulis di percakapan pesanan.')

  const berkas = form.getAll('foto').filter((f): f is File => f instanceof File && f.size > 0)
  if (berkas.length > MAKS_FOTO) throw new GalatBayar(`Maksimal ${MAKS_FOTO} foto.`)
  const fotoSiap: { data: Buffer; mime: string; ext: string }[] = []
  for (const f of berkas) {
    if (f.size > MAKS_BYTE_BERKAS) throw new GalatBayar('Ukuran tiap foto maksimal 5 MB.')
    const data = Buffer.from(await f.arrayBuffer())
    const jenis = jenisDariIsi(data)
    if (!jenis?.gambar) throw new GalatBayar('Foto harus berformat JPG, PNG, atau WEBP.')
    fotoSiap.push({ data, mime: jenis.mime, ext: jenis.ext })
  }

  const nomor = nomorKlaim()
  const idFoto: number[] = []
  for (const f of fotoSiap) {
    const b = await a.payload.create({
      collection: 'bukti-bayar',
      data: { keterangan: `foto klaim ${nomor} · ${p.nomor}` },
      file: { data: f.data, mimetype: f.mime, name: `klaim.${f.ext}`, size: f.data.length },
      overrideAccess: true,
    })
    idFoto.push(b.id)
  }

  const klaim = await a.payload.create({
    collection: 'klaim-garansi',
    data: {
      nomor,
      penawaran: p.id,
      namaItem,
      judul,
      deskripsi,
      status: 'baru',
      foto: idFoto.map((berkas) => ({ berkas })),
    },
    overrideAccess: true,
  })
  return jawab({ ok: true, nomor: klaim.nomor })
})
