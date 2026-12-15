import type { Metadata } from 'next'
import { Suspense } from 'react'

import { Showroom } from '@/components/showroom/Showroom'
import { ambilProduk, penggunaSekarang } from '@/lib/server'

export const metadata: Metadata = {
  title: 'Showroom 3D',
  description: 'Atur model, warna, kaca, dan ukuran pintu, jendela, kanopi, partisi, dan railing. Harga perkiraan langsung muncul.',
}

export default async function HalamanShowroom() {
  const [produk, user] = await Promise.all([ambilProduk(), penggunaSekarang()])

  if (!produk.length) {
    return (
      <section className="kosong">
        <h1>Showroom belum berisi produk</h1>
        <p>Tambahkan produk dari panel admin, menu Produk &amp; Harga, lalu centang “Tampilkan di website”.</p>
      </section>
    )
  }

  return (
    <Suspense>
      <Showroom
        produk={produk}
        pemesan={user ? { nama: user.name ?? '', whatsapp: user.whatsapp ?? '', email: user.email ?? '' } : null}
      />
    </Suspense>
  )
}
