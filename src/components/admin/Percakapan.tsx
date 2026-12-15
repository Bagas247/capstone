'use client'

import { useDocumentInfo, useFormFields } from '@payloadcms/ui'
import { useCallback, useEffect, useRef, useState } from 'react'

type Pesan = { id: number; dari: 'pembeli' | 'staf' | 'sistem'; nama: string; isi: string; waktu: string }

const waktu = (iso: string) => new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** Percakapan dengan pembeli di halaman detail pesanan (pengganti chat WhatsApp). Tersegarkan otomatis. */
export const Percakapan = () => {
  const { id } = useDocumentInfo()
  const nomor = useFormFields(([f]) => f.nomor?.value as string | undefined)
  const token = useFormFields(([f]) => f.token?.value as string | undefined)
  const [pesan, setPesan] = useState<Pesan[]>([])
  const [isi, setIsi] = useState('')
  const [kirim, setKirim] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const dasar = useRef<HTMLDivElement>(null)
  const jumlahTerakhir = useRef(0)

  const muat = useCallback(async () => {
    if (!nomor || !token) return
    const res = await fetch(`/transaksi/status?nomor=${encodeURIComponent(nomor)}&t=${encodeURIComponent(token)}&baca=1`, { credentials: 'include' }).catch(() => null)
    if (res?.ok) setPesan(((await res.json()) as { pesan: Pesan[] }).pesan)
  }, [nomor, token])

  useEffect(() => {
    muat()
    const t = setInterval(() => !document.hidden && muat(), 6000)
    return () => clearInterval(t)
  }, [muat])

  useEffect(() => {
    if (pesan.length !== jumlahTerakhir.current) {
      jumlahTerakhir.current = pesan.length
      dasar.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [pesan])

  if (!id) return <p style={{ opacity: 0.7 }}>Percakapan tersedia setelah pesanan tersimpan.</p>

  // Bukan <form>: komponen ini sudah berada di dalam form dokumen Payload (form bersarang tidak sah di HTML).
  const kirimPesan = async () => {
    if (!isi.trim() || !nomor || !token) return
    setKirim(true)
    setGalat(null)
    const res = await fetch('/transaksi/pesan', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nomor, t: token, isi }),
    }).catch(() => null)
    setKirim(false)
    if (res?.ok) {
      setIsi('')
      muat()
    } else {
      setGalat(((await res?.json().catch(() => null)) as { pesan?: string } | null)?.pesan ?? 'Pesan belum terkirim.')
    }
  }

  return (
    <div>
      <p style={{ opacity: 0.7, marginBottom: 12 }}>
        Balasan Anda tampil di halaman pesanan pembeli dan dikirim juga ke emailnya. Kejadian otomatis (status, tagihan, pembayaran) ikut tercatat di sini.
      </p>
      <div
        style={{
          maxHeight: 420,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          padding: 12,
          border: '1px solid var(--theme-elevation-150)',
          borderRadius: 6,
          background: 'var(--theme-elevation-50)',
          marginBottom: 12,
        }}
      >
        {pesan.length === 0 && <p style={{ opacity: 0.6, margin: 0 }}>Belum ada pesan.</p>}
        {pesan.map((m) =>
          m.dari === 'sistem' ? (
            <div key={m.id} style={{ alignSelf: 'center', fontSize: 12, opacity: 0.7, textAlign: 'center', maxWidth: '90%' }}>
              {m.isi} · {waktu(m.waktu)}
            </div>
          ) : (
            <div
              key={m.id}
              style={{
                alignSelf: m.dari === 'staf' ? 'flex-end' : 'flex-start',
                maxWidth: '80%',
                padding: '8px 12px',
                borderRadius: 8,
                background: m.dari === 'staf' ? 'var(--theme-success-100, #d7ebe4)' : 'var(--theme-elevation-0, #fff)',
                border: '1px solid var(--theme-elevation-150)',
                whiteSpace: 'pre-wrap',
              }}
            >
              <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 2 }}>
                {m.dari === 'staf' ? m.nama : `${m.nama} (pembeli)`} · {waktu(m.waktu)}
              </div>
              {m.isi}
            </div>
          ),
        )}
        <div ref={dasar} />
      </div>
      <div style={{ display: 'grid', gap: 8 }}>
        <textarea
          value={isi}
          onChange={(e) => setIsi(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault()
              kirimPesan()
            }
          }}
          rows={3}
          maxLength={2000}
          placeholder="Tulis balasan untuk pembeli…"
          style={{ width: '100%', padding: 10, font: 'inherit', border: '1px solid var(--theme-elevation-250)', borderRadius: 4, background: 'var(--theme-input-bg, #fff)', color: 'var(--theme-text)' }}
        />
        {galat && <div style={{ color: 'var(--theme-error-500, #b3261e)' }}>{galat}</div>}
        <div>
          <button
            type="button"
            onClick={kirimPesan}
            disabled={kirim || !isi.trim()}
            style={{ padding: '8px 16px', border: 0, borderRadius: 4, background: 'var(--theme-text)', color: 'var(--theme-bg)', cursor: 'pointer', font: 'inherit' }}
          >
            {kirim ? 'Mengirim…' : 'Kirim balasan'}
          </button>
        </div>
      </div>
    </div>
  )
}
