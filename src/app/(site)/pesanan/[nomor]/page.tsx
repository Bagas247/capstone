import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'

import { PanelPesanan } from '@/components/site/PanelPesanan'
import { cariPesanan, muatPesanan, tandaiDibaca } from '@/lib/pesanan'

export const metadata: Metadata = { title: 'Pesanan saya', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

export default async function HalamanPesanan({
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

  const data = await muatPesanan(a, { sinkron: true })
  if (a.peran !== 'staf') await tandaiDibaca(a)

  return <PanelPesanan awal={{ ...data, belumDibaca: data.belumDibaca }} nomor={data.nomor} token={t ?? null} peran={a.peran} />
}
