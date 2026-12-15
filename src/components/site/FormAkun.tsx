'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'

const pesanGalat = (json: unknown, cadangan: string) => {
  const j = json as { errors?: { message?: string; data?: { errors?: { message?: string }[] } }[] } | null
  return j?.errors?.[0]?.data?.errors?.[0]?.message ?? j?.errors?.[0]?.message ?? cadangan
}

/** Hanya izinkan lanjut ke alamat di situs ini (cegah open redirect). */
const tujuanAman = (t: string | null) => (t && t.startsWith('/') && !t.startsWith('//') ? t : null)

export const FormAkun = ({ mode }: { mode: 'masuk' | 'daftar' }) => {
  const router = useRouter()
  const cari = useSearchParams()
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)

  const masuk = async (email: string, password: string) => {
    const res = await fetch('/api/users/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    const json = await res.json().catch(() => null)
    if (!res.ok) throw new Error(res.status === 401 ? 'Email atau sandi salah.' : pesanGalat(json, 'Gagal masuk.'))
    return json.user as { roles?: string[] }
  }

  const kirim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const email = String(f.get('email') ?? '').trim().toLowerCase()
    const password = String(f.get('password') ?? '')
    setSibuk(true)
    setGalat(null)
    try {
      if (mode === 'daftar') {
        const res = await fetch('/api/users', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: String(f.get('nama') ?? '').trim(),
            whatsapp: String(f.get('whatsapp') ?? '').replace(/[\s-]/g, ''),
            email,
            password,
          }),
        })
        const json = await res.json().catch(() => null)
        if (!res.ok) {
          const p = pesanGalat(json, 'Pendaftaran gagal.')
          throw new Error(/unique|already|terdaftar|sudah/i.test(p) ? 'Email ini sudah terdaftar. Silakan masuk.' : p)
        }
      }
      const user = await masuk(email, password)
      const staf = user.roles?.some((r) => r === 'admin' || r === 'developer')
      router.push(tujuanAman(cari.get('lanjut')) ?? (staf ? '/admin' : '/akun'))
      router.refresh()
    } catch (err) {
      setGalat(err instanceof TypeError ? 'Koneksi terputus. Coba lagi.' : (err as Error).message)
      setSibuk(false)
    }
  }

  return (
    <form className="form form--akun" onSubmit={kirim}>
      {mode === 'daftar' && (
        <>
          <label>
            Nama
            <input name="nama" required maxLength={80} autoComplete="name" />
          </label>
          <label>
            Nomor HP (opsional)
            <input name="whatsapp" inputMode="tel" autoComplete="tel" placeholder="0812 3456 7890" />
          </label>
        </>
      )}
      <label>
        Email
        <input name="email" type="email" required autoComplete="email" />
      </label>
      <label>
        Sandi
        <input
          name="password"
          type="password"
          required
          minLength={mode === 'daftar' ? 8 : undefined}
          autoComplete={mode === 'daftar' ? 'new-password' : 'current-password'}
        />
      </label>
      {galat && (
        <p className="galat" role="alert">
          {galat}
        </p>
      )}
      <button className="tombol tombol--penuh" disabled={sibuk}>
        {sibuk ? 'Memproses…' : mode === 'masuk' ? 'Masuk' : 'Buat akun'}
      </button>
      <p className="kecil">
        {mode === 'masuk' ? (
          <>
            Belum punya akun? <Link href="/daftar">Daftar</Link> · <Link href="/lupa-sandi">Lupa sandi?</Link>
          </>
        ) : (
          <>
            Sudah punya akun? <Link href="/masuk">Masuk</Link>
          </>
        )}
      </p>
    </form>
  )
}

export const TombolKeluar = () => {
  const router = useRouter()
  return (
    <button
      type="button"
      className="tombol tombol--garis tombol--kecil"
      onClick={async () => {
        await fetch('/api/users/logout', { method: 'POST', credentials: 'include' }).catch(() => {})
        router.push('/')
        router.refresh()
      }}
    >
      Keluar
    </button>
  )
}
