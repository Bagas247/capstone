import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'

import { FormUbah, type ItemAwal } from '@/components/site/FormUbah'
import type { ProdukData } from '@/lib/harga'
import { cariPesanan, muatPesanan } from '@/lib/pesanan'
import { ambilProduk, payloadKu } from '@/lib/server'
import type { Penawaran } from '@/payload-types'

export const metadata: Metadata = { title: 'Ubah pesanan', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

export default async function HalamanUbah({
  params,
  searchParams,
}: {
  params: Promise<{ nomor: string }>
  searchParams: Promise<{ t?: string }>
}) {
  const { nomor } = await params
  const { t } = await searchParams
  const a = await cariPesanan(decodeURIComponent(nomor), t, await headers())
  if (!a) notFound()

  const data = await muatPesanan(a, { sinkron: false })
  const katalog = await ambilProduk()
  const peta = new Map<string, ProdukData>(katalog.map((p) => [String(p.id), p]))

  // Item yang sudah dipesan tetap bisa diubah walau produknya kini disembunyikan dari katalog.
  const awal: ItemAwal[] = []
  for (const it of (a.penawaran.items ?? []) as NonNullable<Penawaran['items']>) {
    const id = typeof it.produk === 'object' && it.produk ? it.produk.id : (it.produk as number)
    if (!peta.has(String(id))) {
      const p = await (await payloadKu()).findByID({ collection: 'produk', id, depth: 1, overrideAccess: true }).catch(() => null)
      if (p) peta.set(String(id), p as unknown as ProdukData)
    }
    awal.push({ produkId: id, konfigurasi: (it.konfigurasi ?? {}) as ItemAwal['konfigurasi'] })
  }

  return (
    <FormUbah
      data={{
        nomor: data.nomor,
        status: data.status,
        nama: data.nama,
        whatsapp: data.whatsapp,
        alamat: data.alamat,
        catatan: data.catatan,
        hargaFinal: data.hargaFinal,
        disetujui: data.disetujui,
        bisaUbahItem: data.bisaUbahItem,
        bisaUbahKontak: data.bisaUbahKontak,
        revisi: data.revisi,
      }}
      produk={[...peta.values()]}
      katalogId={katalog.map((p) => p.id)}
      awal={awal}
      token={t ?? null}
      peran={a.peran}
    />
  )
}
