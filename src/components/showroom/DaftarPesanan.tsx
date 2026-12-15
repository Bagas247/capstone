'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import type { ItemDaftar } from '@/lib/daftar'
import { hitungHarga, ringkasKonfigurasi, rupiah, type ProdukData } from '@/lib/harga'

import type { Pemesan } from './Panel'

type Props = {
  daftar: ItemDaftar[]
  bySlug: Map<string, ProdukData>
  onEdit: (uid: string) => void
  onHapus: (uid: string) => void
  onJumlah: (uid: string, jumlah: number) => void
  onTutup: () => void
  onTambahLain: () => void
  onTerkirim: () => void
  pemesan: Pemesan | null
  ambilGambar: () => Promise<Blob | null>
}

type Hasil = { nomor: string; token: string; estimasi: number; email: string }

const pesanGalat = (json: unknown, cadangan: string) => {
  const j = json as { errors?: { message?: string; data?: { errors?: { message?: string }[] } }[] } | null
  return j?.errors?.[0]?.data?.errors?.[0]?.message ?? j?.errors?.[0]?.message ?? cadangan
}

export const DaftarPesanan = ({
  daftar,
  bySlug,
  onEdit,
  onHapus,
  onJumlah,
  onTutup,
  onTambahLain,
  onTerkirim,
  pemesan,
  ambilGambar,
}: Props) => {
  const [tahap, setTahap] = useState<'daftar' | 'form' | 'selesai'>('daftar')
  const [kirim, setKirim] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const [hasil, setHasil] = useState<Hasil | null>(null)
  const judulRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    judulRef.current?.focus({ preventScroll: true })
  }, [tahap])

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && tahap !== 'selesai' && onTutup()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onTutup, tahap])

  const baris = daftar
    .map((i) => {
      const p = bySlug.get(i.slug)
      return p ? { ...i, p, r: hitungHarga(p, i.konfigurasi) } : null
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
  const total = baris.reduce((s, b) => s + b.r.total, 0)

  const ajukan = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setKirim(true)
    setGalat(null)
    try {
      // 1. Gambar desain (opsional — kalau gagal, permintaan tetap dikirim)
      let desain: number | undefined
      const gambar = await ambilGambar()
      if (gambar) {
        const fd = new FormData()
        fd.append('file', gambar, 'desain.jpg')
        fd.append('_payload', JSON.stringify({ alt: 'Desain dari showroom 3D' }))
        const up = await fetch('/api/desain', { method: 'POST', body: fd, credentials: 'include' }).catch(() => null)
        if (up?.ok) desain = (await up.json()).doc?.id
      }

      // 2. Permintaan penawaran
      const res = await fetch('/api/penawaran', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: baris.map((b) => ({ produk: b.p.id, konfigurasi: b.konfigurasi })),
          nama: String(f.get('nama') ?? '').trim(),
          email: String(f.get('email') ?? '').trim().toLowerCase(),
          whatsapp: String(f.get('whatsapp') ?? '').replace(/[\s-]/g, '') || undefined,
          alamat: String(f.get('alamat') ?? '').trim(),
          catatan: String(f.get('catatan') ?? '').trim(),
          situs: String(f.get('situs') ?? ''),
          ...(desain ? { desain } : {}),
        }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(pesanGalat(json, 'Permintaan belum terkirim. Coba lagi.'))
      setHasil({
        nomor: json.doc.nomor,
        token: json.doc.token,
        estimasi: json.doc.estimasi,
        email: json.doc.email ?? String(f.get('email') ?? ''),
      })
      setTahap('selesai')
      onTerkirim()
    } catch (err) {
      setGalat(err instanceof TypeError ? 'Koneksi terputus. Periksa internet Anda lalu kirim lagi.' : (err as Error).message)
    } finally {
      setKirim(false)
    }
  }

  const urlSurat = hasil ? `/surat/${encodeURIComponent(hasil.nomor)}?t=${encodeURIComponent(hasil.token)}` : ''
  const urlPesanan = hasil ? `/pesanan/${encodeURIComponent(hasil.nomor)}?t=${encodeURIComponent(hasil.token)}` : ''

  const judul = tahap === 'daftar' ? 'Daftar pesanan' : tahap === 'form' ? 'Data pemesan' : 'Permintaan terkirim'

  return (
    <aside className="panel" aria-labelledby="judul-daftar">
      <div className="panel__kepala">
        <div>
          <p className="panel__kategori">
            {tahap === 'selesai' ? hasil?.nomor : `${baris.length} item`}
          </p>
          <h2 id="judul-daftar" ref={judulRef} tabIndex={-1}>
            {judul}
          </h2>
        </div>
        <button type="button" className="panel__tutup" onClick={onTutup} aria-label="Tutup daftar pesanan">
          ×
        </button>
      </div>

      {tahap === 'daftar' && (
        <div className="panel__isi">
          {baris.length === 0 ? (
            <div>
              <p>Daftar pesanan masih kosong. Pilih produk di ruangan, atur ukurannya, lalu tekan “Tambah ke daftar pesanan”.</p>
              <button type="button" className="tombol tombol--garis" onClick={onTambahLain}>
                Pilih produk
              </button>
            </div>
          ) : (
            <ol className="daftar-item">
              {baris.map((b) => (
                <li key={b.uid}>
                  <div className="daftar-item__atas">
                    <strong>{b.p.nama}</strong>
                    <span className="angka">{rupiah(b.r.total)}</span>
                  </div>
                  <pre className="ringkasan ringkasan--tabel">
                    {ringkasKonfigurasi(b.p, b.konfigurasi).split('\n').slice(1, -1).join('\n')}
                  </pre>
                  <div className="daftar-item__aksi">
                    <div className="jumlah jumlah--kecil">
                      <button
                        type="button"
                        onClick={() => onJumlah(b.uid, b.konfigurasi.jumlah - 1)}
                        disabled={b.konfigurasi.jumlah <= 1}
                        aria-label={`Kurangi jumlah ${b.p.nama}`}
                      >
                        −
                      </button>
                      <output>{b.konfigurasi.jumlah}</output>
                      <button type="button" onClick={() => onJumlah(b.uid, b.konfigurasi.jumlah + 1)} aria-label={`Tambah jumlah ${b.p.nama}`}>
                        +
                      </button>
                    </div>
                    <button type="button" className="tautan-tombol" onClick={() => onEdit(b.uid)}>
                      Ubah
                    </button>
                    <button type="button" className="tautan-tombol tautan-tombol--hapus" onClick={() => onHapus(b.uid)}>
                      Hapus
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {baris.length > 0 && (
            <button type="button" className="tombol tombol--garis tombol--penuh" onClick={onTambahLain}>
              Tambah produk lain
            </button>
          )}
        </div>
      )}

      {tahap === 'form' && (
        <form id="form-penawaran" className="panel__isi form" onSubmit={ajukan}>
          <label>
            Nama
            <input name="nama" required maxLength={80} defaultValue={pemesan?.nama ?? ''} autoComplete="name" />
          </label>
          <label>
            Email
            <input name="email" type="email" required autoComplete="email" defaultValue={pemesan?.email ?? ''} placeholder="nama@email.com" />
            <span className="kecil">Kabar penawaran, tagihan, dan balasan tim dikirim ke sini.</span>
          </label>
          <label>
            Nomor HP (opsional)
            <input
              name="whatsapp"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0812 3456 7890"
              pattern="(\+?62|0)8[0-9\s\-]{7,16}"
              title="Nomor HP Indonesia, contoh 0812 3456 7890"
              defaultValue={pemesan?.whatsapp ?? ''}
            />
          </label>
          <label>
            Lokasi pemasangan
            <input name="alamat" maxLength={200} placeholder="Kecamatan / kota" autoComplete="address-level2" />
          </label>
          <label>
            Catatan
            <textarea name="catatan" rows={3} maxLength={1000} placeholder="Misal: lantai 2, perlu terpasang sebelum tanggal 20" />
          </label>
          {/* jebakan bot: tidak terlihat oleh manusia */}
          <label className="jebakan" aria-hidden="true">
            Situs
            <input name="situs" tabIndex={-1} autoComplete="off" />
          </label>
          <p className="kecil">Gambar ruangan 3D Anda ikut terkirim supaya tim kami langsung paham maksudnya.</p>
          {!pemesan && (
            <p className="kecil">
              Punya akun? <Link href="/masuk?lanjut=/showroom">Masuk</Link> supaya status penawaran bisa dipantau.
            </p>
          )}
          {galat && (
            <p className="galat" role="alert">
              {galat}
            </p>
          )}
        </form>
      )}

      {tahap === 'selesai' && hasil && (
        <div className="panel__isi">
          <p>
            Nomor permintaan Anda <strong className="angka">{hasil.nomor}</strong>. Tim kami akan meninjaunya dan memberi kabar di halaman pesanan
            serta ke email <strong>{hasil.email}</strong>: jadwal survei, harga final, lalu tagihan pembayaran.
          </p>
          <p>
            Estimasi total <strong className="angka">{rupiah(hasil.estimasi)}</strong>. Harga final mengikuti hasil ukur di lokasi.
          </p>
          <p className="kecil">Simpan nomor pesanan ini. Tanpa akun pun Anda bisa membukanya lagi lewat menu “Lacak pesanan”.</p>
          <div className="tumpuk">
            <a className="tombol tombol--penuh" href={urlPesanan}>
              Buka halaman pesanan saya
            </a>
            <a className="tombol tombol--garis tombol--penuh" href={urlSurat} target="_blank" rel="noopener noreferrer">
              Lihat surat penawaran
            </a>
            {pemesan && (
              <Link href="/akun" className="tombol tombol--garis tombol--penuh">
                Semua pesanan di akun saya
              </Link>
            )}
          </div>
        </div>
      )}

      {tahap !== 'selesai' && baris.length > 0 && (
        <div className="panel__kaki">
          <div className="rincian rincian--diam">
            <div className="rincian__baris">
              <span>Estimasi total</span>
              <strong className="angka">{rupiah(total)}</strong>
            </div>
          </div>
          {tahap === 'daftar' ? (
            <button type="button" className="tombol tombol--penuh" onClick={() => setTahap('form')}>
              Minta penawaran
            </button>
          ) : (
            <div className="panel__dua">
              <button type="button" className="tombol tombol--garis" onClick={() => setTahap('daftar')} disabled={kirim}>
                Kembali
              </button>
              <button type="submit" form="form-penawaran" className="tombol" disabled={kirim}>
                {kirim ? 'Mengirim…' : 'Kirim permintaan'}
              </button>
            </div>
          )}
        </div>
      )}
    </aside>
  )
}
