import type { Metadata } from 'next'
import Link from 'next/link'

import { FormKecil } from '@/components/site/FormKecil'

export const metadata: Metadata = { title: 'Lupa sandi', robots: { index: false } }

export default function LupaSandi() {
  return (
    <section className="pn">
      <header className="pn__kepala">
        <div>
          <h1>Lupa sandi</h1>
          <p>Masukkan email akun Anda. Kami kirim tautan untuk membuat sandi baru.</p>
        </div>
      </header>
      <div className="pn__kartu">
        <FormKecil jenis="lupa" />
        <p className="kecil" style={{ marginTop: 16 }}>
          Ingat sandinya? <Link href="/masuk">Masuk</Link>
        </p>
      </div>
    </section>
  )
}
