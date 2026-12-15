'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

const NAMA_HALAMAN: Record<string, string> = {
  '/': 'Beranda',
  '/showroom': 'Showroom 3D',
  '/masuk': 'Halaman masuk',
  '/daftar': 'Halaman daftar',
  '/akun': 'Akun saya',
}

const ambilSid = () => {
  try {
    let sid = sessionStorage.getItem('rk_sid')
    if (!sid) {
      sid = crypto.randomUUID()
      sessionStorage.setItem('rk_sid', sid)
    }
    return sid
  } catch {
    return 'anon-' + Math.random().toString(36).slice(2)
  }
}

/** Memberi tahu server bahwa halaman ini sedang dibuka (untuk "siapa yang online" di panel admin). */
export const Detak = () => {
  const path = usePathname()

  useEffect(() => {
    const sid = ambilSid()
    const kirim = () => {
      if (document.visibilityState !== 'visible') return
      fetch('/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        keepalive: true,
        body: JSON.stringify({ sid, halaman: NAMA_HALAMAN[path] ?? path }),
      }).catch(() => {})
    }
    kirim()
    const t = setInterval(kirim, 20_000)
    document.addEventListener('visibilitychange', kirim)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', kirim)
    }
  }, [path])

  return null
}
