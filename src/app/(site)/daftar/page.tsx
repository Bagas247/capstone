import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'

import { FormAkun } from '@/components/site/FormAkun'
import { penggunaSekarang } from '@/lib/server'

export const metadata: Metadata = { title: 'Daftar' }

export default async function Daftar() {
  if (await penggunaSekarang()) redirect('/akun')
  return (
    <section className="halaman-akun">
      <h1>Buat akun pembeli</h1>
      <p>Dengan akun, semua permintaan penawaran dan statusnya tersimpan di satu tempat.</p>
      <Suspense>
        <FormAkun mode="daftar" />
      </Suspense>
    </section>
  )
}
