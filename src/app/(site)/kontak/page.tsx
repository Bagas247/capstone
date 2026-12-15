import type { Metadata } from 'next'

import { FormKecil } from '@/components/site/FormKecil'
import { ambilPerusahaan } from '@/lib/server'

export const metadata: Metadata = { title: 'Hubungi kami' }

export default async function Kontak() {
  const p = await ambilPerusahaan()
  return (
    <section className="pn">
      <header className="pn__kepala">
        <div>
          <h1>Ada pertanyaan?</h1>
          <p>Tulis di sini. Admin kami membalas lewat email. Sudah punya pesanan? Tanyakan langsung di halaman pesanan Anda supaya tercatat bersama pesanannya.</p>
        </div>
      </header>
      <div className="pn__kartu">
        <FormKecil jenis="kontak" />
      </div>
      <div className="pn__kartu">
        <h2>Bengkel &amp; jam buka</h2>
        {p.kontak?.alamat && <p>{p.kontak.alamat}</p>}
        {p.kontak?.jamBuka && <p>{p.kontak.jamBuka}</p>}
        {p.kontak?.telepon && <p>Telepon: {p.kontak.telepon}</p>}
        {p.kontak?.mapsUrl && (
          <p>
            <a href={p.kontak.mapsUrl} target="_blank" rel="noopener noreferrer">
              Lihat di Google Maps
            </a>
          </p>
        )}
      </div>
    </section>
  )
}
