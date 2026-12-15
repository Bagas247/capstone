import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'

import { FormAkun } from '@/components/site/FormAkun'
import { penggunaSekarang } from '@/lib/server'

export const metadata: Metadata = { title: 'Masuk' }

export default async function Masuk() {
  const user = await penggunaSekarang()
  if (user) redirect(user.roles?.some((r) => r === 'admin' || r === 'developer') ? '/admin' : '/akun')
  return (
    <section className="halaman-akun">
      <h1>Masuk</h1>
      <p>Untuk pembeli, admin, dan developer. Admin dan developer langsung diarahkan ke panel pengelolaan.</p>
      <Suspense>
        <FormAkun mode="masuk" />
      </Suspense>
    </section>
  )
}
