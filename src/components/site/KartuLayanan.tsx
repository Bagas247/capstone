'use client'

import Link from 'next/link'
import { useState } from 'react'

import { LABEL_FASE_GARANSI, LABEL_STATUS_KLAIM, labelMasa } from '@/lib/garansi'
import { rupiah } from '@/lib/harga'
import type { DataPesanan } from '@/lib/pesanan'
import { tglJam, tglPanjang, sisaWaktuKata } from '@/lib/waktu'

/** Fungsi bantu dari PanelPesanan: panggil endpoint JSON, dan bungkus aksi dengan status sibuk + pesan galat. */
export type Aksi = {
  panggil: (path: string, body: Record<string, unknown>) => Promise<Record<string, unknown>>
  jalankan: (kunci: string, fn: () => Promise<string | void>) => Promise<void>
  sibuk: string | null
  /** false untuk admin yang melihat halaman sebagai pembeli. */
  boleh: boolean
  nomor: string
  token: string | null
}

const qToken = (token: string | null) => (token ? `?t=${encodeURIComponent(token)}` : '')

const lencanaKlaim = (s: string) => (s === 'selesai' ? 'pn__lencana--ok' : s === 'ditolak' ? 'pn__lencana--galat' : 'pn__lencana--tunggu')

/** Rencana pembayaran: kapan harus membayar berapa (DP lalu pelunasan), dengan jatuh tempo bila tagihannya sudah terbit. */
export const RencanaBayar = ({ d }: { d: DataPesanan }) => {
  if (!d.rencana.length || d.status === 'batal') return null
  return (
    <section className="pn__kartu" aria-labelledby="judul-rencana">
      <h2 id="judul-rencana">Rencana pembayaran</h2>
      <ol className="pn__tahap">
        {d.rencana.map((t, i) => {
          const terbuka = d.tagihan.find((x) => x.jenis === t.kode && (x.status === 'menunggu' || x.status === 'ditolak'))
          return (
            <li key={t.kode} className={t.terbayar ? 'pn__tahap--ok' : undefined}>
              <span className="pn__tahap-no" aria-hidden="true">
                {t.terbayar ? '✓' : i + 1}
              </span>
              <div>
                <div className="pn__baris" style={{ border: 0, padding: 0 }}>
                  <strong>{t.judul}</strong>
                  <span className="angka">{rupiah(t.jumlah)}</span>
                </div>
                <small>{t.keterangan}</small>
                {t.terbayar ? (
                  <small className="pn__ok">Sudah dibayar</small>
                ) : (
                  terbuka?.tenggat && <small className="pn__tenggat">Jatuh tempo {tglJam(terbuka.tenggat)} ({sisaWaktuKata(terbuka.tenggat)})</small>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** Jadwal pemasangan: tanggal, tim, catatan, dan tombol konfirmasi / minta jadwal lain untuk pembeli. */
export const KartuPasang = ({ d, aksi }: { d: DataPesanan; aksi: Aksi }) => {
  const [ulang, setUlang] = useState(false)
  const [alasan, setAlasan] = useState('')
  if (d.status !== 'deal' && d.status !== 'selesai') return null
  const p = d.pasang

  if (d.status === 'selesai') {
    return (
      <section className="pn__kartu" aria-labelledby="judul-pasang">
        <h2 id="judul-pasang">Pemasangan</h2>
        <p>
          Pemasangan selesai dan diserahterimakan pada <strong>{tglJam(d.tanggalSelesai)}</strong>.
        </p>
      </section>
    )
  }

  const konfirmasi = () =>
    aksi.jalankan('jadwal', async () => {
      await aksi.panggil('/transaksi/jadwal', { aksi: 'konfirmasi' })
      return 'Terima kasih, jadwal pemasangan sudah Anda konfirmasi.'
    })
  const kirimUlang = () =>
    aksi.jalankan('jadwal', async () => {
      await aksi.panggil('/transaksi/jadwal', { aksi: 'ulang', alasan })
      setUlang(false)
      setAlasan('')
      return 'Permintaan jadwal lain terkirim. Tim kami akan menetapkan jadwal baru dan mengabari Anda.'
    })

  return (
    <section className={`pn__kartu ${p.jadwal && !p.dikonfirmasi && p.bisaTanggapi ? 'pn__kartu--sorot' : ''}`} aria-labelledby="judul-pasang">
      <h2 id="judul-pasang">Jadwal pemasangan</h2>
      {!p.jadwal ? (
        <p>
          Pesanan Anda sedang diproduksi. Jadwal pemasangan akan ditetapkan tim setelah produksi siap, lalu dikirim ke halaman ini dan ke email Anda untuk dikonfirmasi.
        </p>
      ) : (
        <>
          <div className="pn__baris pn__baris--besar">
            <span>Waktu</span>
            <strong>{tglJam(p.jadwal)}</strong>
          </div>
          {p.tim && (
            <div className="pn__baris">
              <span>Tim pemasang</span>
              <span>{p.tim}</span>
            </div>
          )}
          {d.alamat && (
            <div className="pn__baris">
              <span>Lokasi</span>
              <span>{d.alamat}</span>
            </div>
          )}
          {p.catatan && <p className="pn__pesan" style={{ marginTop: 10 }}>{p.catatan}</p>}

          {p.dikonfirmasi ? (
            <p className="pn__ok" style={{ marginTop: 10 }}>
              Anda sudah mengonfirmasi jadwal ini ({tglJam(p.dikonfirmasi)}).
            </p>
          ) : p.permintaanUlang ? (
            <p className="pn__pesan" style={{ marginTop: 10 }}>
              Anda meminta jadwal lain: “{p.permintaanUlang}”. Tim kami sedang menetapkan jadwal baru.
            </p>
          ) : (
            <p style={{ marginTop: 10 }}>Mohon konfirmasi bahwa lokasi siap dan ada yang menerima tim kami pada waktu tersebut.</p>
          )}

          {p.bisaTanggapi && aksi.boleh && (
            <>
              {!ulang && (
                <div className="pn__aksi">
                  {!p.dikonfirmasi && (
                    <button type="button" className="tombol" disabled={aksi.sibuk === 'jadwal'} onClick={konfirmasi}>
                      {aksi.sibuk === 'jadwal' ? 'Memproses…' : 'Konfirmasi jadwal'}
                    </button>
                  )}
                  <button type="button" className="tombol tombol--garis" onClick={() => setUlang(true)}>
                    Minta jadwal lain
                  </button>
                </div>
              )}
              {ulang && (
                <div className="pn__form" style={{ marginTop: 12 }}>
                  <label>
                    Kapan Anda bisa, atau apa kendalanya?
                    <textarea rows={3} maxLength={500} value={alasan} onChange={(e) => setAlasan(e.target.value)} placeholder="Misal: tidak ada orang di rumah hari itu, bisa Sabtu pagi" />
                  </label>
                  <div className="pn__aksi" style={{ marginTop: 0 }}>
                    <button type="button" className="tombol" disabled={alasan.trim().length < 5 || aksi.sibuk === 'jadwal'} onClick={kirimUlang}>
                      Kirim permintaan
                    </button>
                    <button type="button" className="tombol tombol--garis" onClick={() => setUlang(false)}>
                      Batal
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}

/** Garansi: masa tiap produk, kartu garansi, dan pengajuan klaim bila garansi aktif. */
export const KartuGaransi = ({ d, aksi, awalBuka = false }: { d: DataPesanan; aksi: Aksi; awalBuka?: boolean }) => {
  const [form, setForm] = useState(awalBuka)
  const [galat, setGalat] = useState<string | null>(null)
  const g = d.garansi
  if (d.status !== 'deal' && d.status !== 'selesai') return null

  const itemAktif = [...new Set(g.baris.filter((b) => b.aktif).map((b) => b.item))]
  const sah = g.fase === 'aktif' || g.fase === 'berakhir'

  const kirimKlaim = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const el = e.currentTarget
    const f = new FormData(el)
    f.set('nomor', aksi.nomor)
    if (aksi.token) f.set('t', aksi.token)
    setGalat(null)
    return aksi.jalankan('klaim', async () => {
      const res = await fetch('/transaksi/klaim', { method: 'POST', credentials: 'include', body: f })
      const j = (await res.json().catch(() => null)) as { pesan?: string; nomor?: string } | null
      if (!res.ok) throw new Error(j?.pesan ?? 'Klaim belum terkirim. Coba lagi.')
      el.reset()
      setForm(false)
      return `Klaim ${j?.nomor ?? ''} terkirim. Tim kami akan menanggapi di halaman ini dan lewat email.`
    })
  }

  return (
    <section className="pn__kartu" aria-labelledby="judul-garansi">
      <div className="pn__baris" style={{ border: 0, padding: 0, marginBottom: 8 }}>
        <h2 id="judul-garansi" style={{ margin: 0 }}>
          Garansi
        </h2>
        <span className={`pn__lencana ${g.fase === 'aktif' ? 'pn__lencana--ok' : g.fase === 'berakhir' ? 'pn__lencana--galat' : 'pn__lencana--tunggu'}`}>{LABEL_FASE_GARANSI[g.fase]}</span>
      </div>

      {g.fase === 'belum' && <p>Garansi mulai dihitung sejak pemasangan selesai dan diserahterimakan, dan aktif setelah pesanan lunas. Masa tiap produk:</p>}
      {g.fase === 'menunggu-lunas' && (
        <p className="pn__pesan">
          Pemasangan sudah selesai ({tglPanjang(g.mulai)}). Garansi aktif setelah pembayaran lunas: sisa {rupiah(d.sisa)}. Masa garansi tetap dihitung sejak tanggal serah terima.
        </p>
      )}
      {g.fase === 'aktif' && <p>Garansi aktif. Bila ada kerusakan yang termasuk cakupan, ajukan klaim di bawah dengan foto dan penjelasan.</p>}
      {g.fase === 'berakhir' && <p>Masa garansi pesanan ini sudah berakhir. Untuk perbaikan setelah masa garansi, tulis di percakapan pesanan.</p>}

      <div style={{ overflowX: 'auto' }}>
        <table className="pn__tabel">
          <thead>
            <tr>
              <th scope="col">Produk</th>
              <th scope="col">Yang ditanggung</th>
              <th scope="col">Masa</th>
              <th scope="col">{g.mulai ? 'Berlaku sampai' : 'Mulai'}</th>
            </tr>
          </thead>
          <tbody>
            {g.baris.map((b, i) => (
              <tr key={i}>
                <td>{b.item}</td>
                <td>{b.cakupan}</td>
                <td>{labelMasa(b.bulan)}</td>
                <td>
                  {b.berakhir ? (
                    <>
                      {tglPanjang(b.berakhir)}
                      {g.fase !== 'belum' && (
                        <small className={b.aktif ? 'pn__ok' : 'pn__tenggat'} style={{ display: 'block' }}>
                          {b.aktif ? `${b.sisaHari} hari lagi` : 'berakhir'}
                        </small>
                      )}
                    </>
                  ) : (
                    <small>sejak serah terima</small>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {g.ketentuan.length > 0 && (
        <details style={{ marginTop: 12 }}>
          <summary>Ketentuan garansi</summary>
          <ol className="pn__ketentuan">
            {g.ketentuan.map((k, i) => (
              <li key={i}>{k}</li>
            ))}
          </ol>
        </details>
      )}

      {sah && (
        <div className="pn__aksi">
          <Link className="tombol tombol--garis tombol--kecil" target="_blank" href={`/garansi/${encodeURIComponent(d.nomor)}${qToken(aksi.token)}`}>
            Kartu garansi (cetak / PDF)
          </Link>
          {d.bisaKlaim && aksi.boleh && !form && (
            <button type="button" className="tombol tombol--kecil" onClick={() => setForm(true)}>
              Ajukan klaim garansi
            </button>
          )}
        </div>
      )}

      {form && d.bisaKlaim && (
        <form className="pn__form" style={{ marginTop: 16 }} onSubmit={kirimKlaim}>
          <h3 style={{ margin: 0 }}>Klaim garansi</h3>
          <label>
            Produk yang bermasalah
            <select name="item" required defaultValue={itemAktif[0]}>
              {itemAktif.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label>
            Ringkasan masalah
            <input name="judul" required minLength={3} maxLength={120} placeholder="Misal: Pintu geser macet dan bocor saat hujan" />
          </label>
          <label>
            Penjelasan
            <textarea name="deskripsi" required minLength={10} maxLength={2000} rows={4} placeholder="Sejak kapan, bagian mana yang rusak, dan apa yang sudah dicoba." />
          </label>
          <label className="pn__berkas">
            Foto kerusakan (maks. 4 foto, tiap foto maks. 5 MB)
            <input
              type="file"
              name="foto"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => {
                const n = e.currentTarget.files?.length ?? 0
                setGalat(n > 4 ? 'Maksimal 4 foto.' : null)
                if (n > 4) e.currentTarget.value = ''
              }}
            />
          </label>
          {galat && (
            <p className="pn__pesan pn__pesan--galat" role="alert">
              {galat}
            </p>
          )}
          <div className="pn__aksi" style={{ marginTop: 0 }}>
            <button className="tombol" disabled={aksi.sibuk === 'klaim'}>
              {aksi.sibuk === 'klaim' ? 'Mengirim…' : 'Kirim klaim'}
            </button>
            <button type="button" className="tombol tombol--garis" onClick={() => setForm(false)}>
              Batal
            </button>
          </div>
        </form>
      )}

      {d.klaim.length > 0 && (
        <>
          <h3>Klaim Anda</h3>
          <ul className="pn__daftar">
            {d.klaim.map((k) => (
              <li key={k.nomor}>
                <div className="pn__baris" style={{ border: 0, padding: 0 }}>
                  <strong>{k.judul}</strong>
                  <span className={`pn__lencana ${lencanaKlaim(k.status)}`}>{LABEL_STATUS_KLAIM[k.status]}</span>
                </div>
                <small className="angka">
                  {k.nomor} · {k.namaItem} · {tglPanjang(k.dibuat)}
                  {k.jumlahFoto > 0 ? ` · ${k.jumlahFoto} foto` : ''}
                </small>
                {k.jadwalPerbaikan && <p className="pn__pesan" style={{ margin: '6px 0 0' }}>Jadwal perbaikan: {tglJam(k.jadwalPerbaikan)}</p>}
                {k.tanggapan && <p style={{ margin: '6px 0 0' }}><strong>Tanggapan tim:</strong> {k.tanggapan}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
