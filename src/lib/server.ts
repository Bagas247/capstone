import 'server-only'

import config from '@payload-config'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import { cache } from 'react'

import type { ProdukData } from '@/lib/harga'
import type { Perusahaan, User } from '@/payload-types'

export const payloadKu = () => getPayload({ config })

export const penggunaSekarang = cache(async (): Promise<User | null> => {
  const payload = await payloadKu()
  const { user } = await payload.auth({ headers: await headers() })
  return (user as User | null) ?? null
})

export const ambilPerusahaan = cache(async (): Promise<Perusahaan> => {
  const payload = await payloadKu()
  return payload.findGlobal({ slug: 'perusahaan', depth: 0 })
})

export const ambilProduk = cache(async (): Promise<ProdukData[]> => {
  const payload = await payloadKu()
  const res = await payload.find({
    collection: 'produk',
    where: { tampil: { equals: true } },
    sort: 'urutan',
    depth: 1,
    limit: 100,
  })
  return res.docs as unknown as ProdukData[]
})
