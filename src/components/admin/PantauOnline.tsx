'use client'

import React, { useEffect, useState } from 'react'

type Kehadiran = {
  sid: string
  nama: string
  peran: string
  halaman: string
  perangkat: string
  terakhir: number
  mulai: number
}

const peranLabel: Record<string, string> = {
  developer: 'Developer',
  admin: 'Admin',
  customer: 'Pembeli',
  tamu: 'Tamu',
}

const lamanya = (ms: number) => {
  const m = Math.floor(ms / 60000)
  if (m < 1) return '< 1 menit'
  if (m < 60) return `${m} menit`
  return `${Math.floor(m / 60)} jam ${m % 60} menit`
}

export const PantauOnline: React.FC = () => {
  const [data, setData] = useState<Kehadiran[] | null>(null)
  const [baru, setBaru] = useState<number | null>(null)
  const [galat, setGalat] = useState<string | null>(null)

  useEffect(() => {
    let hidup = true
    const ambil = async () => {
      try {
        const [r1, r2] = await Promise.all([
          fetch('/presence', { credentials: 'include', cache: 'no-store' }),
          fetch('/api/penawaran?where[status][equals]=baru&limit=0&depth=0', { credentials: 'include' }),
        ])
        if (!hidup) return
        if (r1.ok) {
          setData((await r1.json()).online)
          setGalat(null)
        } else setGalat('Data pengunjung tidak bisa dimuat.')
        if (r2.ok) setBaru((await r2.json()).totalDocs)
      } catch {
        if (hidup) setGalat('Koneksi ke server terputus. Mencoba lagi…')
      }
    }
    ambil()
    const t = setInterval(ambil, 10_000)
    return () => {
      hidup = false
      clearInterval(t)
    }
  }, [])

  const sekarang = Date.now()
  const login = data?.filter((d) => d.peran !== 'tamu').length ?? 0

  return (
    <div style={{ marginBottom: 32 }}>
      <h2 style={{ marginBottom: 12 }}>Keadaan website sekarang</h2>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        {[
          ['Sedang online', data ? data.length : '…'],
          ['Login', data ? login : '…'],
          ['Tamu', data ? data.length - login : '…'],
          ['Penawaran baru', baru ?? '…'],
        ].map(([label, nilai]) => (
          <div
            key={String(label)}
            style={{
              padding: '12px 16px',
              border: '1px solid var(--theme-elevation-150)',
              borderRadius: 6,
              minWidth: 140,
            }}
          >
            <div style={{ fontSize: 28, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{nilai}</div>
            <div style={{ opacity: 0.7 }}>{label}</div>
          </div>
        ))}
      </div>
      {galat && <p style={{ color: 'var(--theme-error-500)' }}>{galat}</p>}
      {data && data.length === 0 && <p style={{ opacity: 0.7 }}>Belum ada pengunjung lain yang membuka website.</p>}
      {data && data.length > 0 && (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', opacity: 0.7 }}>
              <th style={{ padding: '6px 8px' }}>Siapa</th>
              <th style={{ padding: '6px 8px' }}>Peran</th>
              <th style={{ padding: '6px 8px' }}>Sedang membuka</th>
              <th style={{ padding: '6px 8px' }}>Perangkat</th>
              <th style={{ padding: '6px 8px' }}>Lama</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.sid} style={{ borderTop: '1px solid var(--theme-elevation-100)' }}>
                <td style={{ padding: '6px 8px' }}>{d.nama}</td>
                <td style={{ padding: '6px 8px' }}>{peranLabel[d.peran] ?? d.peran}</td>
                <td style={{ padding: '6px 8px' }}>{d.halaman}</td>
                <td style={{ padding: '6px 8px' }}>{d.perangkat}</td>
                <td style={{ padding: '6px 8px' }}>{lamanya(sekarang - d.mulai)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
