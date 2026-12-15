import type { Metadata, Viewport } from 'next'
import { Archivo } from 'next/font/google'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { Detak } from '@/components/site/Detak'
import { TombolTanya } from '@/components/site/TombolTanya'
import { Logo } from '@/components/site/Logo'
import { ambilPerusahaan, penggunaSekarang } from '@/lib/server'
import './site.css'
import './site-tambahan.css'
import './pesanan.css'

const archivo = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-archivo',
  display: 'swap',
})

export const dynamic = 'force-dynamic'

const SITUS = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'

export async function generateMetadata(): Promise<Metadata> {
  const p = await ambilPerusahaan()
  const judul = `${p.nama} · Pintu, jendela, kanopi & kaca aluminium`
  return {
    metadataBase: new URL(SITUS),
    title: { default: judul, template: `%s · ${p.namaPendek ?? p.nama}` },
    description: p.subjudulHero ?? undefined,
    openGraph: { type: 'website', locale: 'id_ID', siteName: p.nama, title: judul, description: p.subjudulHero ?? undefined },
    alternates: { canonical: '/' },
  }
}

export const viewport: Viewport = { themeColor: '#eef0ef' }

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [p, user] = await Promise.all([ambilPerusahaan(), penggunaSekarang()])
  const staf = user?.roles?.some((r) => r === 'admin' || r === 'developer')
  const logo = typeof p.logo === 'object' && p.logo?.url ? p.logo.url : null
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'HomeAndConstructionBusiness',
    name: p.nama,
    url: SITUS,
    telephone: p.kontak?.telepon || undefined,
    email: p.kontak?.email || undefined,
    address: p.kontak?.alamat ? { '@type': 'PostalAddress', streetAddress: p.kontak.alamat, addressCountry: 'ID' } : undefined,
    areaServed: p.areaLayanan || undefined,
    foundingDate: p.tahunBerdiri ? String(p.tahunBerdiri) : undefined,
    openingHours: p.kontak?.jamBuka || undefined,
  }

  return (
    <html lang="id" className={archivo.variable}>
      <body>
        <a className="lewati" href="#isi">
          Lewati ke isi
        </a>
        <header className="kepala">
          <Link href="/" className="kepala__logo" aria-label={`${p.nama}, ke beranda`}>
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" height={28} className="kepala__gambar-logo" />
            ) : (
              <Logo />
            )}
            <span>{p.namaPendek ?? p.nama}</span>
          </Link>
          <nav className="kepala__nav" aria-label="Navigasi utama">
            <Link href="/#produk">Produk</Link>
            <Link href="/#cara-kerja">Cara kerja</Link>
            <Link href="/lacak">Lacak pesanan</Link>
            <Link href="/#kontak">Kontak</Link>
            {user ? (
              <Link href={staf ? '/admin' : '/akun'}>{staf ? 'Panel admin' : 'Akun saya'}</Link>
            ) : (
              <Link href="/masuk">Masuk</Link>
            )}
            <Link href="/showroom" className="tombol tombol--kecil">
              Buka showroom 3D
            </Link>
          </nav>
        </header>
        <main id="isi">{children}</main>
        <TombolTanya />
        <Detak />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      </body>
    </html>
  )
}
