'use client'

import { useEffect, useId, useRef, useState } from 'react'

import { kodeDesain } from '@/lib/daftar'
import { batasUkuran, hitungHarga, normalisasi, rupiah, type Konfigurasi, type ProdukData } from '@/lib/harga'

export type Pemesan = { nama: string; whatsapp: string; email: string }

type Props = {
  produk: ProdukData
  konfigurasi: Konfigurasi
  onUbah: (k: Partial<Konfigurasi>) => void
  onTutup: () => void
  onTambah: () => void
  onLihatDaftar: () => void
  sedangEdit: boolean
  jumlahDaftar: number
  tanpa3d: boolean
}

/** Input angka yang boleh diketik bebas, baru dijepit ke batas saat selesai (blur / Enter). */
const InputUkuran = ({
  label,
  nilai,
  min,
  max,
  onUbah,
}: {
  label: string
  nilai: number
  min: number
  max: number
  onUbah: (n: number) => void
}) => {
  const id = useId()
  const [teks, setTeks] = useState(String(nilai))
  useEffect(() => setTeks(String(nilai)), [nilai])
  const simpan = () => {
    const n = Number(teks.replace(',', '.'))
    if (Number.isFinite(n) && teks.trim() !== '') onUbah(n)
    else setTeks(String(nilai))
  }
  return (
    <div className="ukuran">
      <label htmlFor={id}>{label}</label>
      <div className="ukuran__baris">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={teks}
          onChange={(e) => setTeks(e.target.value)}
          onBlur={simpan}
          onKeyDown={(e) => e.key === 'Enter' && simpan()}
          aria-describedby={`${id}-batas`}
        />
        <span>cm</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={5}
        value={nilai}
        onChange={(e) => onUbah(Number(e.target.value))}
        aria-label={`${label} (geser)`}
      />
      <small id={`${id}-batas`}>
        {min}–{max} cm
      </small>
    </div>
  )
}

const urlGambar = (g: unknown) =>
  g && typeof g === 'object' && 'url' in g ? ((g as { url?: string | null }).url ?? null) : null

export const Panel = ({
  produk,
  konfigurasi,
  onUbah,
  onTutup,
  onTambah,
  onLihatDaftar,
  sedangEdit,
  jumlahDaftar,
  tanpa3d,
}: Props) => {
  const k = normalisasi(produk, konfigurasi)
  const r = hitungHarga(produk, k)
  const b = batasUkuran(produk)
  const labelTinggi = produk.labelTinggi || 'Tinggi'
  const judulRef = useRef<HTMLHeadingElement>(null)
  const [pesanBagi, setPesanBagi] = useState<string | null>(null)
  const foto = (produk.foto ?? []).map((f) => ({ id: f.id, url: urlGambar(f.gambar), alt: (f.gambar as { alt?: string })?.alt })).filter((f) => f.url)

  useEffect(() => {
    judulRef.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onTutup()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onTutup])

  const bagikan = async () => {
    const url = `${window.location.origin}/showroom?produk=${produk.slug}&d=${kodeDesain(produk, k)}`
    try {
      if (navigator.share && /Mobi|Android|iPhone/i.test(navigator.userAgent)) {
        await navigator.share({ title: produk.nama, text: `Desain ${produk.nama} saya`, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setPesanBagi('Tautan desain disalin. Tempel di pesan atau email untuk dibagikan.')
    } catch {
      setPesanBagi(url)
    }
  }

  return (
    <aside className="panel" aria-labelledby="judul-panel">
      <div className="panel__kepala">
        <div>
          <p className="panel__kategori">{sedangEdit ? 'Mengubah item di daftar' : produk.kategori}</p>
          <h2 id="judul-panel" ref={judulRef} tabIndex={-1}>
            {produk.nama}
          </h2>
        </div>
        <button type="button" className="panel__tutup" onClick={onTutup} aria-label="Tutup panel">
          ×
        </button>
      </div>

      <div className="panel__isi">
        {produk.ringkasan && <p className="panel__ringkas">{produk.ringkasan}</p>}
        {foto.length > 0 && (
          <div className="galeri-mini" aria-label="Foto proyek">
            {foto.map((f) => (
              <a key={f.id} href={f.url!} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.url!} alt={f.alt ?? `Foto proyek ${produk.nama}`} loading="lazy" />
              </a>
            ))}
          </div>
        )}
        {tanpa3d && (
          <p className="panel__info">
            Produk ini dibuat sesuai pesanan, jadi tidak ada model 3D-nya. Harga tetap dihitung dari pilihan Anda.
          </p>
        )}

        {!!produk.model?.length && (
          <fieldset className="pilihan">
            <legend>Model</legend>
            {produk.model.map((m) => (
              <label key={m.id} className="opsi">
                <input type="radio" name="model" checked={k.modelId === m.id} onChange={() => onUbah({ modelId: m.id })} />
                <span className="opsi__teks">
                  <span>{m.nama}</span>
                  {m.keterangan && <small>{m.keterangan}</small>}
                </span>
                <span className="opsi__harga">{m.tambahanPerM2 ? `+${rupiah(m.tambahanPerM2)}/m²` : ''}</span>
              </label>
            ))}
          </fieldset>
        )}

        {!!produk.warna?.length && (
          <fieldset className="pilihan">
            <legend>
              Warna rangka <span className="pilihan__nilai">{produk.warna.find((w) => w.id === k.warnaId)?.nama}</span>
            </legend>
            <div className="swatch">
              {produk.warna.map((w) => (
                <label key={w.id} title={`${w.nama}${w.tambahanPerM2 ? ` (+${rupiah(w.tambahanPerM2)}/m²)` : ''}`}>
                  <input type="radio" name="warna" checked={k.warnaId === w.id} onChange={() => onUbah({ warnaId: w.id })} />
                  <span style={{ background: w.hex }} />
                  <span className="sr">{w.nama}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {!!produk.kaca?.length && (
          <fieldset className="pilihan">
            <legend>Kaca</legend>
            {produk.kaca.map((g) => (
              <label key={g.id} className="opsi">
                <input type="radio" name="kaca" checked={k.kacaId === g.id} onChange={() => onUbah({ kacaId: g.id })} />
                <span className="opsi__teks">
                  <span>
                    <span className="contoh-kaca" style={{ background: g.warnaHex ?? '#cfe8de', opacity: Math.max(0.35, g.opasitas ?? 0.3) }} />
                    {g.nama}
                    {g.tebalMm ? ` ${String(g.tebalMm).replace('.', ',')} mm` : ''}
                  </span>
                </span>
                <span className="opsi__harga">{g.tambahanPerM2 ? `+${rupiah(g.tambahanPerM2)}/m²` : 'termasuk'}</span>
              </label>
            ))}
          </fieldset>
        )}

        <fieldset className="pilihan">
          <legend>Ukuran</legend>
          {!!produk.ukuranStandar?.length && (
            <div className="standar">
              {produk.ukuranStandar.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  className="chip chip--kecil"
                  aria-pressed={k.lebar === u.lebar && k.tinggi === u.tinggi}
                  onClick={() => onUbah({ lebar: u.lebar, tinggi: u.tinggi })}
                >
                  {u.label} · {u.lebar}×{u.tinggi}
                </button>
              ))}
            </div>
          )}
          <div className="ukuran-dua">
            <InputUkuran label="Lebar" nilai={k.lebar} min={b.lebarMin} max={b.lebarMax} onUbah={(n) => onUbah({ lebar: n })} />
            <InputUkuran label={labelTinggi} nilai={k.tinggi} min={b.tinggiMin} max={b.tinggiMax} onUbah={(n) => onUbah({ tinggi: n })} />
          </div>
          <p className="kecil">
            Luas {String(r.luasM2).replace('.', ',')} m² · {rupiah(r.hargaPerM2)}/m². Ukuran final dipastikan saat survei.
          </p>
        </fieldset>

        {!!produk.aksesoris?.length && (
          <fieldset className="pilihan">
            <legend>Aksesoris</legend>
            {produk.aksesoris.map((a) => {
              const dipilih = !!k.aksesorisIds?.includes(a.id ?? '')
              return (
                <label key={a.id} className="opsi">
                  <input
                    type="checkbox"
                    checked={dipilih}
                    onChange={() =>
                      onUbah({
                        aksesorisIds: dipilih
                          ? (k.aksesorisIds ?? []).filter((x) => x !== a.id)
                          : [...(k.aksesorisIds ?? []), a.id ?? ''],
                      })
                    }
                  />
                  <span className="opsi__teks">
                    <span>{a.nama}</span>
                    {/lampu|led/i.test(a.nama) && <small>Nyalakan mode malam untuk melihat lampunya.</small>}
                  </span>
                  <span className="opsi__harga">+{rupiah(a.harga)}</span>
                </label>
              )
            })}
          </fieldset>
        )}

        <fieldset className="pilihan">
          <legend>Jumlah unit</legend>
          <div className="jumlah">
            <button type="button" onClick={() => onUbah({ jumlah: k.jumlah - 1 })} disabled={k.jumlah <= 1} aria-label="Kurangi">
              −
            </button>
            <output aria-live="polite">{k.jumlah}</output>
            <button type="button" onClick={() => onUbah({ jumlah: k.jumlah + 1 })} aria-label="Tambah">
              +
            </button>
          </div>
        </fieldset>

        <dl className="spek">
          {produk.garansi && (
            <div>
              <dt>Garansi</dt>
              <dd>{produk.garansi}</dd>
            </div>
          )}
          {produk.estimasiPengerjaan && (
            <div>
              <dt>Lama pengerjaan</dt>
              <dd>{produk.estimasiPengerjaan}</dd>
            </div>
          )}
        </dl>
        {!!produk.fitur?.length && (
          <ul className="fitur">
            {produk.fitur.map((f) => (
              <li key={f.id}>{f.teks}</li>
            ))}
          </ul>
        )}
        {produk.deskripsi && (
          <details className="deskripsi">
            <summary>Penjelasan produk</summary>
            <p>{produk.deskripsi}</p>
          </details>
        )}
        <p className="bagikan">
          <button type="button" className="tautan-tombol" onClick={bagikan}>
            Bagikan desain ini
          </button>
          {pesanBagi && (
            <span className="kecil blok" role="status">
              {pesanBagi}
            </span>
          )}
        </p>
      </div>

      <div className="panel__kaki">
        <details className="rincian">
          <summary>
            <span>Estimasi{k.jumlah > 1 ? ` ${k.jumlah} unit` : ''}</span>
            <strong className="angka" aria-live="polite">
              {rupiah(r.total)}
            </strong>
          </summary>
          <table>
            <tbody>
              {r.baris.map((x, i) => (
                <tr key={i}>
                  <td>{x.label}</td>
                  <td className="kanan angka">{rupiah(x.nilai)}</td>
                </tr>
              ))}
              {k.jumlah > 1 && (
                <tr>
                  <td>× {k.jumlah} unit</td>
                  <td className="kanan angka">{rupiah(r.total)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </details>
        <button type="button" className="tombol tombol--penuh" onClick={onTambah}>
          {sedangEdit ? 'Simpan perubahan' : 'Tambah ke daftar pesanan'}
        </button>
        {!sedangEdit && jumlahDaftar > 0 && (
          <button type="button" className="tautan-tombol tautan-tombol--tengah" onClick={onLihatDaftar}>
            Lihat daftar pesanan ({jumlahDaftar})
          </button>
        )}
      </div>
    </aside>
  )
}
