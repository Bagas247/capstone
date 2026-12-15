'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

/** Tombol "Tanya kami" yang selalu terlihat. Membuka formulir kontak di website (bukan aplikasi pihak lain). */
export const TombolTanya = () => {
  const path = usePathname()
  if (path.startsWith('/showroom') || path.startsWith('/surat') || path.startsWith('/pesanan') || path.startsWith('/kontak')) return null
  return (
    <Link className="tanya-mengambang" href="/kontak" aria-label="Tanya kami">
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path fill="currentColor" d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-5 4v-4H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm3 5v2h10V8H7Zm0 4v2h7v-2H7Z" />
      </svg>
      <span>Tanya kami</span>
    </Link>
  )
}
