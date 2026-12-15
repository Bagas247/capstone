import type { Metadata } from 'next'
import Link from 'next/link'

import { FormKecil } from '@/components/site/FormKecil'

export const metadata: Metadata = { title: 'Lacak pesanan', robots: { index: false } }

export default function Lacak() {
  return (
    <section className="pn">
      <header className="pn__kepala">
        <div>
          <h1>Lacak pesanan</h1>
          <p>Masukkan nomor pesanan dan email yang dipakai saat memesan. Dari sana Anda bisa melihat status, membayar, dan berkirim pesan dengan tim kami.</p>
        </div>
      </header>
      <div className="pn__kartu">
        <FormKecil jenis="lacak" />
        <p className="kecil" style={{ marginTop: 16 }}>
          Punya akun? <Link href="/masuk?lanjut=/akun">Masuk</Link> untuk melihat semua pesanan Anda.
        </p>
      </div>
    </section>
  )
}
