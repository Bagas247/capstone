'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

type Jenis = 'lacak' | 'kontak' | 'lupa' | 'atur'

const kirimJson = async (path: string, body: object) => {
  const res = await fetch(path, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const j = (await res.json().catch(() => null)) as { pesan?: string; errors?: { message?: string }[]; url?: string } | null
  if (!res.ok) throw new Error(j?.pesan ?? j?.errors?.[0]?.message ?? 'Gagal. Coba lagi sebentar lagi.')
  return j ?? {}
}

/** Formulir kecil di halaman publik: lacak pesanan, kirim pertanyaan, lupa sandi, atur sandi baru. */
export const FormKecil = ({ jenis, token }: { jenis: Jenis; token?: string }) => {
  const router = useRouter()
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const [selesai, setSelesai] = useState<string | null>(null)

  const kirim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const v = (k: string) => String(f.get(k) ?? '').trim()
    setSibuk(true)
    setGalat(null)
    try {
      if (jenis === 'lacak') {
        const j = await kirimJson('/transaksi/lacak', { nomor: v('nomor'), email: v('email') })
        if (j.url) router.push(j.url)
        return
      }
      if (jenis === 'kontak') {
        await kirimJson('/transaksi/kontak', { nama: v('nama'), email: v('email'), isi: v('isi'), situs: v('situs') })
        setSelesai('Terima kasih! Pertanyaan Anda sudah masuk. Jawabannya kami kirim ke email Anda.')
        e.currentTarget.reset()
        return
      }
      if (jenis === 'lupa') {
        await kirimJson('/transaksi/lupa-sandi', { email: v('email') })
        setSelesai('Bila email itu terdaftar, tautan untuk mengatur ulang sandi sudah kami kirim. Periksa kotak masuk (dan folder spam).')
        return
      }
      const sandi = String(f.get('password') ?? '')
      if (sandi !== String(f.get('ulang') ?? '')) throw new Error('Kedua isian sandi harus sama.')
      await kirimJson('/api/users/reset-password', { token, password: sandi })
      setSelesai('Sandi sudah diganti. Silakan masuk dengan sandi baru.')
      setTimeout(() => router.push('/masuk'), 1500)
    } catch (err) {
      setGalat(err instanceof TypeError ? 'Koneksi terputus. Coba lagi.' : (err as Error).message)
    } finally {
      setSibuk(false)
    }
  }

  if (selesai) return <p className="pn__pesan" role="status">{selesai}</p>

  return (
    <form className="pn__form" onSubmit={kirim}>
      {jenis === 'lacak' && (
        <>
          <label>
            Nomor pesanan
            <input name="nomor" required placeholder="PNW-261103-D3EDF3" autoComplete="off" maxLength={40} />
          </label>
          <label>
            Email saat memesan
            <input name="email" type="email" required autoComplete="email" />
          </label>
        </>
      )}
      {jenis === 'kontak' && (
        <>
          <label>
            Nama
            <input name="nama" required maxLength={80} autoComplete="name" />
          </label>
          <label>
            Email (jawaban dikirim ke sini)
            <input name="email" type="email" required autoComplete="email" />
          </label>
          <label>
            Pertanyaan
            <textarea name="isi" required rows={5} maxLength={2000} />
          </label>
          <label className="jebakan" aria-hidden="true">
            Situs
            <input name="situs" tabIndex={-1} autoComplete="off" />
          </label>
        </>
      )}
      {jenis === 'lupa' && (
        <label>
          Email akun Anda
          <input name="email" type="email" required autoComplete="email" />
        </label>
      )}
      {jenis === 'atur' && (
        <>
          <label>
            Sandi baru (min. 8 karakter)
            <input name="password" type="password" required minLength={8} autoComplete="new-password" />
          </label>
          <label>
            Ulangi sandi baru
            <input name="ulang" type="password" required minLength={8} autoComplete="new-password" />
          </label>
        </>
      )}
      {galat && (
        <p className="pn__pesan pn__pesan--galat" role="alert">
          {galat}
        </p>
      )}
      <div>
        <button className="tombol" disabled={sibuk}>
          {sibuk ? 'Memproses…' : jenis === 'lacak' ? 'Lacak pesanan' : jenis === 'kontak' ? 'Kirim pertanyaan' : jenis === 'lupa' ? 'Kirim tautan' : 'Simpan sandi baru'}
        </button>
      </div>
    </form>
  )
}
