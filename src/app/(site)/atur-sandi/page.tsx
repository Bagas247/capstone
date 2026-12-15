import type { Metadata } from 'next'
import Link from 'next/link'

import { FormKecil } from '@/components/site/FormKecil'

export const metadata: Metadata = { title: 'Atur sandi baru', robots: { index: false } }

export default async function AturSandi({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams
  return (
    <section className="pn">
      <header className="pn__kepala">
        <div>
          <h1>Atur sandi baru</h1>
        </div>
      </header>
      <div className="pn__kartu">
        {token ? (
          <FormKecil jenis="atur" token={token} />
        ) : (
          <p>
            Tautan tidak lengkap. <Link href="/lupa-sandi">Minta tautan baru</Link>.
          </p>
        )}
      </div>
    </section>
  )
}
