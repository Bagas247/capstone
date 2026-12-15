'use client'

import dynamic from 'next/dynamic'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { bacaDaftar, bacaKodeDesain, simpanDaftar, uidBaru, type ItemDaftar } from '@/lib/daftar'
import {
  hitungHarga,
  konfigurasiAwal,
  normalisasi,
  pilihan,
  rupiah,
  type Konfigurasi,
  type ProdukData,
  type Slot,
} from '@/lib/harga'

import { bisaDibuka } from './bagian3d'
import { DaftarPesanan } from './DaftarPesanan'
import { Panel, type Pemesan } from './Panel'
import type { Sudut } from './Ruangan'

const Ruangan = dynamic(() => import('./Ruangan'), {
  ssr: false,
  loading: () => <div className="showroom__muat">Menyiapkan ruangan 3D…</div>,
})

type Props = {
  produk: ProdukData[]
  pemesan: Pemesan | null
}

const dukungWebGL = () => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/** Ambil gambar ruangan 3D sebagai JPEG (lebar maks 1600 px). */
const tangkapGambar = (kanvas: HTMLCanvasElement | null): Promise<Blob | null> =>
  new Promise((selesai) => {
    if (!kanvas || !kanvas.width) return selesai(null)
    try {
      const skala = Math.min(1, 1600 / kanvas.width)
      const c = document.createElement('canvas')
      c.width = Math.round(kanvas.width * skala)
      c.height = Math.round(kanvas.height * skala)
      const ctx = c.getContext('2d')
      if (!ctx) return selesai(null)
      ctx.drawImage(kanvas, 0, 0, c.width, c.height)
      c.toBlob((b) => selesai(b), 'image/jpeg', 0.85)
    } catch {
      selesai(null)
    }
  })

export const Showroom = ({ produk, pemesan }: Props) => {
  const router = useRouter()
  const cari = useSearchParams()
  const kanvas = useRef<HTMLCanvasElement | null>(null)

  const bySlug = useMemo(() => new Map(produk.map((p) => [p.slug, p])), [produk])
  const awalSlug = cari.get('produk')
  const awalProduk = awalSlug ? bySlug.get(awalSlug) : undefined

  const [slugAktif, setSlugAktif] = useState<string | null>(awalProduk ? awalProduk.slug : null)
  const [mode, setMode] = useState<'atur' | 'daftar' | null>(awalProduk ? 'atur' : null)
  const [konfigurasi, setKonfigurasi] = useState<Record<string, Konfigurasi>>(() => {
    const awal = Object.fromEntries(produk.map((p) => [p.slug, konfigurasiAwal(p)]))
    // tautan "bagikan desain": ?produk=slug&d=kode
    const dariTautan = awalProduk ? bacaKodeDesain(awalProduk, cari.get('d')) : null
    if (awalProduk && dariTautan) awal[awalProduk.slug] = normalisasi(awalProduk, dariTautan)
    return awal
  })
  const [daftar, setDaftar] = useState<ItemDaftar[]>([])
  const [siap, setSiap] = useState(false)
  const [editUid, setEditUid] = useState<string | null>(null)
  const [buka, setBuka] = useState<Partial<Record<Slot, boolean>>>({})
  const [malam, setMalam] = useState(false)
  const [sudut, setSudut] = useState<{ nama: Sudut; kali: number }>({ nama: 'depan', kali: 0 })
  const [webgl, setWebgl] = useState(true)

  useEffect(() => {
    setWebgl(dukungWebGL())
    setDaftar(bacaDaftar().filter((i) => bySlug.has(i.slug)))
    setSiap(true)
  }, [bySlug])

  useEffect(() => {
    if (siap) simpanDaftar(daftar)
  }, [daftar, siap])

  // Satu posisi bisa dipakai banyak produk (mis. semua jenis pintu). Yang sedang diatur tampil di posisinya.
  const produkPerSlot = useMemo(() => {
    const peta: Partial<Record<Slot, ProdukData>> = {}
    for (const p of produk) if (p.slotRuangan && !peta[p.slotRuangan]) peta[p.slotRuangan] = p
    const sedang = mode === 'atur' && slugAktif ? bySlug.get(slugAktif) : undefined
    if (sedang?.slotRuangan) peta[sedang.slotRuangan] = sedang
    return peta
  }, [produk, mode, slugAktif, bySlug])

  const pilih = useCallback(
    (slug: string | null) => {
      setSlugAktif(slug)
      setEditUid(null)
      setMode(slug ? 'atur' : null)
      router.replace(slug ? `/showroom?produk=${slug}` : '/showroom', { scroll: false })
    },
    [router],
  )

  const aktif = slugAktif ? bySlug.get(slugAktif) ?? null : null
  const slotAktif = aktif?.slotRuangan ?? null
  const bentukAktif = aktif ? pilihan(aktif, normalisasi(aktif, konfigurasi[aktif.slug] ?? {})).model?.bentuk : undefined

  const totalDaftar = daftar.reduce((s, i) => {
    const p = bySlug.get(i.slug)
    return p ? s + hitungHarga(p, i.konfigurasi).total : s
  }, 0)

  const tambahKeDaftar = () => {
    if (!aktif) return
    const k = normalisasi(aktif, konfigurasi[aktif.slug] ?? {})
    setDaftar((d) =>
      editUid ? d.map((i) => (i.uid === editUid ? { ...i, konfigurasi: k } : i)) : [...d, { uid: uidBaru(), slug: aktif.slug, konfigurasi: k }],
    )
    setEditUid(null)
    setMode('daftar')
  }

  const editItem = (uid: string) => {
    const it = daftar.find((i) => i.uid === uid)
    if (!it) return
    setKonfigurasi((lama) => ({ ...lama, [it.slug]: it.konfigurasi }))
    setSlugAktif(it.slug)
    setEditUid(uid)
    setMode('atur')
  }

  const panelTerbuka = (mode === 'atur' && !!aktif) || mode === 'daftar'

  return (
    <div className={panelTerbuka ? 'showroom showroom--panel' : 'showroom'}>
      <div className="showroom__kanvas">
        {webgl ? (
          <Ruangan
            produkPerSlot={produkPerSlot}
            konfigurasi={konfigurasi}
            slugAktif={mode === 'atur' ? slugAktif : null}
            onPilih={pilih}
            buka={buka}
            malam={malam}
            sudut={sudut}
            onKanvas={(c) => (kanvas.current = c)}
          />
        ) : (
          <div className="showroom__muat showroom__muat--galat">
            <p>
              Perangkat ini tidak bisa menampilkan ruangan 3D. Pilih produk dari daftar di bawah, semua pilihan dan
              harganya tetap bisa diatur.
            </p>
          </div>
        )}

        {!panelTerbuka && webgl && (
          <p className="showroom__petunjuk">
            Klik pintu, jendela, kanopi, partisi, atau railing untuk melihat pilihannya. Seret untuk memutar, cubit atau
            gulir untuk mendekat.
          </p>
        )}

        {webgl && (
          <div className="alat" role="toolbar" aria-label="Kontrol ruangan">
            {mode === 'atur' && slotAktif && bentukAktif && bisaDibuka(bentukAktif) && (
              <button
                type="button"
                className="alat__tombol alat__tombol--utama"
                aria-pressed={!!buka[slotAktif]}
                onClick={() => setBuka((b) => ({ ...b, [slotAktif]: !b[slotAktif] }))}
              >
                {buka[slotAktif] ? 'Tutup' : 'Coba buka'}
              </button>
            )}
            <div className="alat__grup" role="group" aria-label="Sudut pandang">
              {(
                [
                  ['depan', 'Depan'],
                  ['atas', 'Atas'],
                  ['dalam', 'Dalam'],
                ] as const
              ).map(([n, label]) => (
                <button
                  key={n}
                  type="button"
                  className="alat__tombol"
                  onClick={() => {
                    if (mode === 'atur') {
                      setMode(null)
                      setSlugAktif(null)
                    }
                    setSudut((s) => ({ nama: n, kali: s.kali + 1 }))
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <button type="button" className="alat__tombol" aria-pressed={malam} onClick={() => setMalam((m) => !m)}>
              {malam ? 'Siang' : 'Malam'}
            </button>
          </div>
        )}

        {siap && daftar.length > 0 && mode !== 'daftar' && (
          <button type="button" className="tombol-daftar" onClick={() => setMode('daftar')}>
            <span>Daftar pesanan ({daftar.length})</span>
            <strong className="angka">{rupiah(totalDaftar)}</strong>
          </button>
        )}
      </div>

      <nav className="showroom__rel" aria-label="Pilih produk">
        {produk.map((p) => (
          <button
            key={p.slug}
            type="button"
            className="chip"
            aria-pressed={mode === 'atur' && p.slug === slugAktif}
            onClick={() => pilih(mode === 'atur' && p.slug === slugAktif ? null : p.slug)}
          >
            {p.nama}
          </button>
        ))}
      </nav>

      {mode === 'atur' && aktif && (
        <Panel
          key={aktif.slug + (editUid ?? '')}
          produk={aktif}
          konfigurasi={konfigurasi[aktif.slug] ?? konfigurasiAwal(aktif)}
          onUbah={(k) =>
            setKonfigurasi((lama) => ({ ...lama, [aktif.slug]: normalisasi(aktif, { ...lama[aktif.slug], ...k }) }))
          }
          onTutup={() => pilih(null)}
          onTambah={tambahKeDaftar}
          sedangEdit={!!editUid}
          jumlahDaftar={daftar.length}
          onLihatDaftar={() => setMode('daftar')}
          tanpa3d={!aktif.slotRuangan || !webgl}
        />
      )}

      {mode === 'daftar' && (
        <DaftarPesanan
          daftar={daftar}
          bySlug={bySlug}
          onEdit={editItem}
          onHapus={(uid) => setDaftar((d) => d.filter((i) => i.uid !== uid))}
          onJumlah={(uid, j) =>
            setDaftar((d) =>
              d.map((i) => {
                const p = bySlug.get(i.slug)
                return i.uid === uid && p ? { ...i, konfigurasi: normalisasi(p, { ...i.konfigurasi, jumlah: j }) } : i
              }),
            )
          }
          onTutup={() => setMode(null)}
          onTambahLain={() => {
            setMode(null)
            setSlugAktif(null)
          }}
          onTerkirim={() => setDaftar([])}
          pemesan={pemesan}
          ambilGambar={() => tangkapGambar(kanvas.current)}
        />
      )}
    </div>
  )
}
