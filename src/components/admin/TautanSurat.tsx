'use client'

import { useFormFields } from '@payloadcms/ui'

/** Tombol di halaman detail pesanan: buka surat penawaran (cetak / PDF) dan halaman pesanan yang dilihat pembeli. */
export const TautanSurat = () => {
  const nomor = useFormFields(([f]) => f.nomor?.value as string | undefined)
  const token = useFormFields(([f]) => f.token?.value as string | undefined)
  const email = useFormFields(([f]) => f.email?.value as string | undefined)
  if (!nomor || !token) return null

  const q = `?t=${encodeURIComponent(token)}`
  const surat = `/surat/${encodeURIComponent(nomor)}${q}`
  const pesanan = `/pesanan/${encodeURIComponent(nomor)}${q}`
  const lengkap = typeof window !== 'undefined' ? `${window.location.origin}${pesanan}` : pesanan

  const gaya: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '8px 14px',
    border: '1px solid var(--theme-elevation-250)',
    borderRadius: 4,
    textDecoration: 'none',
    color: 'var(--theme-text)',
    background: 'var(--theme-elevation-50)',
    cursor: 'pointer',
    font: 'inherit',
  }

  return (
    <div style={{ margin: '4px 0 24px' }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <a href={surat} target="_blank" rel="noopener noreferrer" style={gaya}>
          Buka surat penawaran (cetak / PDF)
        </a>
        <a href={pesanan} target="_blank" rel="noopener noreferrer" style={gaya}>
          Lihat halaman pesanan pembeli
        </a>
        <button type="button" style={gaya} onClick={() => navigator.clipboard?.writeText(lengkap)}>
          Salin tautan pesanan
        </button>
      </div>
      <p style={{ opacity: 0.7, margin: '8px 0 0', fontSize: 13 }}>
        Pembeli menerima tautan ini lewat email{email ? ` (${email})` : ''}. Status, tagihan, dan pesan otomatis dikabarkan ke sana.
      </p>
    </div>
  )
}
