'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'

import {
  batasUkuran,
  hitungHarga,
  konfigurasiAwal,
  normalisasi,
  rupiah,
  type Konfigurasi,
  type ProdukData,
} from '@/lib/harga'
import type { PeranAkses } from '@/lib/pesanan'

export type ItemAwal = { produkId: number | string; konfigurasi: Partial<Konfigurasi> }

type Data = {
  nomor: string
  status: string
  nama: string
  whatsapp: string | null
  alamat: string | null
  catatan: string | null
  hargaFinal: number
  disetujui: boolean
  bisaUbahItem: boolean
  bisaUbahKontak: boolean
  revisi: number
}

type Baris = { uid: string; produkId: number | string; konfigurasi: Konfigurasi }

let hitung = 0
const uidBaru = () => `i${Date.now().toString(36)}${hitung++}`

/** Ubah pesanan: data pemesan (sampai selesai) dan isi pesanan (sebelum ada pembayaran). Harga dihitung ulang di server. */
export const FormUbah = ({
  data,
  produk,
  katalogId,
  awal,
  token,
  peran,
}: {
  data: Data
  produk: ProdukData[]
  katalogId: (number | string)[]
  awal: ItemAwal[]
  token: string | null
  peran: PeranAkses
}) => {
  const router = useRouter()
  const peta = useMemo(() => new Map(produk.map((p) => [String(p.id), p])), [produk])
  const [baris, setBaris] = useState<Baris[]>(() =>
    awal
      .map((a) => {
        const p = peta.get(String(a.produkId))
        return p ? { uid: uidBaru(), produkId: a.produkId, konfigurasi: normalisasi(p, a.konfigurasi) } : null
      })
      .filter((x): x is Baris => !!x),
  )
  const [kontak, setKontak] = useState({ nama: data.nama, whatsapp: data.whatsapp ?? '', alamat: data.alamat ?? '', catatan: data.catatan ?? '' })
  const [tambah, setTambah] = useState<string>(String(katalogId[0] ?? ''))
  const [kirim, setKirim] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const [selesai, setSelesai] = useState<string | null>(null)

  const urlPesanan = `/pesanan/${encodeURIComponent(data.nomor)}${token ? `?t=${encodeURIComponent(token)}` : ''}`
  const total = baris.reduce((s, b) => s + hitungHarga(peta.get(String(b.produkId))!, b.konfigurasi).total, 0)
  const ubahItem = (uid: string, sebagian: Partial<Konfigurasi>) =>
    setBaris((l) =>
      l.map((b) => (b.uid === uid ? { ...b, konfigurasi: normalisasi(peta.get(String(b.produkId))!, { ...b.konfigurasi, ...sebagian }) } : b)),
    )
  const hasFinalTerbuang = data.bisaUbahItem && (data.hargaFinal > 0 || data.disetujui)

  const simpan = async (e: React.FormEvent) => {
    e.preventDefault()
    setKirim(true)
    setGalat(null)
    try {
      const res = await fetch('/transaksi/ubah', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nomor: data.nomor,
          ...(token ? { t: token } : {}),
          ...(data.bisaUbahKontak ? { kontak } : {}),
          ...(data.bisaUbahItem ? { items: baris.map((b) => ({ produk: b.produkId, konfigurasi: b.konfigurasi })) } : {}),
        }),
      })
      const j = (await res.json().catch(() => null)) as { pesan?: string; berubah?: boolean; itemBerubah?: boolean } | null
      if (!res.ok) throw new Error(j?.pesan ?? 'Perubahan belum tersimpan. Coba lagi.')
      setSelesai(
        !j?.berubah
          ? 'Tidak ada yang berubah.'
          : j.itemBerubah
            ? 'Perubahan tersimpan. Tim kami akan menetapkan harga final berdasarkan isi pesanan terbaru dan mengabari Anda.'
            : 'Data pemesan tersimpan.',
      )
      setTimeout(() => {
        router.push(urlPesanan)
        router.refresh()
      }, 1400)
    } catch (err) {
      setGalat(err instanceof TypeError ? 'Koneksi terputus. Periksa internet Anda lalu coba lagi.' : (err as Error).message)
    } finally {
      setKirim(false)
    }
  }

  if (data.status === 'batal') {
    return (
      <div className="pn">
        <section className="pn__kartu">
          <h2>Pesanan dibatalkan</h2>
          <p>Pesanan yang sudah dibatalkan tidak bisa diubah.</p>
          <Link href={urlPesanan} className="tombol tombol--garis">
            Kembali ke pesanan
          </Link>
        </section>
      </div>
    )
  }

  if (!data.bisaUbahItem && !data.bisaUbahKontak) {
    return (
      <div className="pn">
        <section className="pn__kartu">
          <h2>Pesanan tidak bisa diubah lagi</h2>
          <p>Pekerjaan sudah selesai. Untuk keperluan lain, tulis di percakapan pesanan.</p>
          <Link href={urlPesanan} className="tombol tombol--garis">
            Kembali ke pesanan
          </Link>
        </section>
      </div>
    )
  }

  return (
    <form className="pn" onSubmit={simpan}>
      <header className="pn__kepala">
        <div>
          <p className="kecil">Ubah pesanan</p>
          <h1 className="angka">{data.nomor}</h1>
          {peran === 'staf' && <p>Anda mengubah pesanan ini sebagai admin; pembeli akan dikabari lewat email.</p>}
        </div>
        <Link href={urlPesanan} className="tombol tombol--garis tombol--kecil">
          Kembali tanpa menyimpan
        </Link>
      </header>

      {!data.bisaUbahItem && (
        <p className="pn__pesan">
          Isi pesanan sudah terkunci karena pembayaran sudah masuk atau pekerjaan sudah berjalan. Anda masih bisa melengkapi data pemesan. Untuk mengubah isi pesanan, tulis di percakapan pesanan.
        </p>
      )}
      {hasFinalTerbuang && (
        <p className="pn__pesan pn__pesan--galat" role="note">
          Mengubah isi pesanan akan <strong>membatalkan harga final{data.disetujui ? ' dan persetujuan Anda' : ''}</strong> serta menutup tagihan yang belum dibayar. Tim kami lalu menetapkan harga final yang baru untuk Anda setujui lagi.
        </p>
      )}

      {data.bisaUbahItem && (
        <section className="pn__kartu" aria-labelledby="judul-isi">
          <h2 id="judul-isi">Isi pesanan</h2>
          <ol className="pn__daftar">
            {baris.map((b) => {
              const p = peta.get(String(b.produkId))!
              const bt = batasUkuran(p)
              const r = hitungHarga(p, b.konfigurasi)
              const k = b.konfigurasi
              return (
                <li key={b.uid}>
                  <div className="pn__baris" style={{ border: 0, padding: 0 }}>
                    <strong>{p.nama}</strong>
                    <span className="angka">{rupiah(r.total)}</span>
                  </div>
                  <div className="pn__form" style={{ maxWidth: 'none', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', marginTop: 10 }}>
                    {!!p.model?.length && (
                      <label>
                        Model
                        <select value={k.modelId ?? ''} onChange={(e) => ubahItem(b.uid, { modelId: e.target.value })}>
                          {p.model.map((m) => (
                            <option key={m.id} value={m.id ?? ''}>
                              {m.nama}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {!!p.warna?.length && (
                      <label>
                        Warna rangka
                        <select value={k.warnaId ?? ''} onChange={(e) => ubahItem(b.uid, { warnaId: e.target.value })}>
                          {p.warna.map((w) => (
                            <option key={w.id} value={w.id ?? ''}>
                              {w.nama}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {!!p.kaca?.length && (
                      <label>
                        Kaca / panel
                        <select value={k.kacaId ?? ''} onChange={(e) => ubahItem(b.uid, { kacaId: e.target.value })}>
                          {p.kaca.map((c) => (
                            <option key={c.id} value={c.id ?? ''}>
                              {c.nama}
                              {c.tebalMm ? ` ${c.tebalMm} mm` : ''}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label>
                      Lebar (cm)
                      <input type="number" inputMode="numeric" min={bt.lebarMin} max={bt.lebarMax} value={k.lebar} onChange={(e) => ubahItem(b.uid, { lebar: Number(e.target.value) })} />
                      <small className="kecil">
                        {bt.lebarMin}–{bt.lebarMax}
                      </small>
                    </label>
                    <label>
                      {p.labelTinggi || 'Tinggi'} (cm)
                      <input type="number" inputMode="numeric" min={bt.tinggiMin} max={bt.tinggiMax} value={k.tinggi} onChange={(e) => ubahItem(b.uid, { tinggi: Number(e.target.value) })} />
                      <small className="kecil">
                        {bt.tinggiMin}–{bt.tinggiMax}
                      </small>
                    </label>
                    <label>
                      Jumlah (unit)
                      <input type="number" inputMode="numeric" min={1} max={500} value={k.jumlah} onChange={(e) => ubahItem(b.uid, { jumlah: Number(e.target.value) })} />
                    </label>
                  </div>
                  {!!p.aksesoris?.length && (
                    <fieldset style={{ border: 0, padding: 0, margin: '10px 0 0' }}>
                      <legend className="kecil">Aksesoris tambahan</legend>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px' }}>
                        {p.aksesoris.map((a) => (
                          <label key={a.id} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                            <input
                              type="checkbox"
                              checked={!!k.aksesorisIds?.includes(a.id ?? '')}
                              onChange={(e) =>
                                ubahItem(b.uid, {
                                  aksesorisIds: e.target.checked ? [...(k.aksesorisIds ?? []), a.id ?? ''] : (k.aksesorisIds ?? []).filter((x) => x !== a.id),
                                })
                              }
                            />
                            {a.nama} <span className="kecil">(+{rupiah(a.harga)})</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )}
                  <div className="pn__aksi">
                    <button type="button" className="tautan-tombol tautan-tombol--hapus" disabled={baris.length <= 1} onClick={() => setBaris((l) => l.filter((x) => x.uid !== b.uid))}>
                      Hapus item ini
                    </button>
                    {baris.length <= 1 && <small className="kecil">Pesanan minimal berisi satu item. Untuk membatalkan seluruh pesanan, kembali ke halaman pesanan.</small>}
                  </div>
                </li>
              )
            })}
          </ol>

          {katalogId.length > 0 && (
            <div className="pn__aksi" style={{ alignItems: 'end' }}>
              <label className="pn__form" style={{ maxWidth: 320, gap: 4 }}>
                Tambah produk lain
                <select value={tambah} onChange={(e) => setTambah(e.target.value)}>
                  {katalogId.map((id) => (
                    <option key={id} value={String(id)}>
                      {peta.get(String(id))?.nama}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="tombol tombol--garis"
                disabled={baris.length >= 30}
                onClick={() => {
                  const p = peta.get(tambah)
                  if (p) setBaris((l) => [...l, { uid: uidBaru(), produkId: p.id, konfigurasi: konfigurasiAwal(p) }])
                }}
              >
                Tambahkan
              </button>
            </div>
          )}

          <div className="pn__baris pn__baris--besar" style={{ marginTop: 14 }}>
            <span>Estimasi total baru</span>
            <strong className="angka">{rupiah(total)}</strong>
          </div>
          <p className="kecil">Harga di atas perkiraan. Harga final tetap ditetapkan tim setelah survei dan ukur di lokasi.</p>
        </section>
      )}

      {data.bisaUbahKontak && (
        <section className="pn__kartu" aria-labelledby="judul-kontak">
          <h2 id="judul-kontak">Data pemesan</h2>
          <div className="pn__form">
            <label>
              Nama
              <input value={kontak.nama} onChange={(e) => setKontak({ ...kontak, nama: e.target.value })} required maxLength={80} autoComplete="name" />
            </label>
            <label>
              Nomor HP (opsional)
              <input
                value={kontak.whatsapp}
                onChange={(e) => setKontak({ ...kontak, whatsapp: e.target.value })}
                inputMode="tel"
                autoComplete="tel"
                placeholder="0812 3456 7890"
                pattern="(\+?62|0)8[0-9\s\-]{7,16}|"
                title="Nomor HP Indonesia, contoh 0812 3456 7890"
              />
            </label>
            <label>
              Lokasi pemasangan
              <input value={kontak.alamat} onChange={(e) => setKontak({ ...kontak, alamat: e.target.value })} maxLength={200} placeholder="Alamat lengkap atau kecamatan / kota" autoComplete="street-address" />
              {data.status === 'deal' && <small className="kecil">Pastikan alamat benar: tim pemasang datang ke lokasi ini.</small>}
            </label>
            <label>
              Catatan
              <textarea value={kontak.catatan} onChange={(e) => setKontak({ ...kontak, catatan: e.target.value })} rows={3} maxLength={1000} placeholder="Misal: lantai 2, perlu terpasang sebelum tanggal 20" />
            </label>
          </div>
        </section>
      )}

      <div aria-live="polite" className="pn__info">
        {galat && (
          <p className="pn__pesan pn__pesan--galat" role="alert">
            {galat}
          </p>
        )}
        {selesai && (
          <p className="pn__pesan" role="status">
            {selesai}
          </p>
        )}
      </div>

      <div className="pn__aksi" style={{ marginTop: 0 }}>
        <button className="tombol" disabled={kirim || !!selesai}>
          {kirim ? 'Menyimpan…' : 'Simpan perubahan'}
        </button>
        <Link href={urlPesanan} className="tombol tombol--garis">
          Batal
        </Link>
      </div>
    </form>
  )
}
