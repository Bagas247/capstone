'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'

import { KartuGaransi, KartuPasang, RencanaBayar, type Aksi } from '@/components/site/KartuLayanan'
import { LABEL_STATUS, Linimasa } from '@/components/site/Linimasa'
import { LABEL_JENIS, LABEL_STATUS_BAYAR, type JenisBayar } from '@/lib/bayar'
import { rupiah } from '@/lib/harga'
import type { DataPesanan, DataTagihan, PeranAkses } from '@/lib/pesanan'
import { sisaWaktuKata, tglJam, tglJamPendek } from '@/lib/waktu'

type Props = { awal: DataPesanan; nomor: string; token: string | null; peran: PeranAkses }

// Semua waktu ditampilkan dalam WIB supaya sama dengan yang tertulis di email dan surat.
const kapan = (iso: string | null | undefined, gaya: 'pendek' | 'panjang' = 'panjang') => (iso ? (gaya === 'panjang' ? tglJam(iso) : tglJamPendek(iso)) : '-')

/** "Uang muka (DP)" → "uang muka (DP)": huruf kecil di awal saja supaya singkatan tetap benar. */
const kecilAwal = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

const lencana = (s: string) =>
  s === 'lunas' ? 'pn__lencana--ok' : s === 'menunggu' || s === 'verifikasi' ? 'pn__lencana--tunggu' : s === 'ditolak' || s === 'gagal' || s === 'kedaluwarsa' || s === 'batal' ? 'pn__lencana--galat' : ''

/** Halaman pesanan untuk pembeli: status, persetujuan harga, pembayaran, dan percakapan dengan tim. */
export const PanelPesanan = ({ awal, nomor, token, peran }: Props) => {
  const [d, setD] = useState<DataPesanan>(awal)
  const [info, setInfo] = useState<{ teks: string; galat?: boolean } | null>(null)
  const [sibuk, setSibuk] = useState<string | null>(null)
  const [pilihanBayar, setPilihanBayar] = useState<'dp' | 'lunas'>(awal.persenDp < 100 ? 'dp' : 'lunas')
  const [metodeDipilih, setMetodeDipilih] = useState<Record<string, string>>({})
  const [draf, setDraf] = useState('')
  const chatRef = useRef<HTMLDivElement>(null)
  const jumlahPesan = useRef(awal.pesan.length)
  const kolomPesan = useRef<HTMLTextAreaElement>(null)

  const bolehAksi = peran !== 'staf'
  const adaOnline = d.tagihan.some((t) => t.status === 'menunggu' && t.metode === 'midtrans')

  const muat = useCallback(
    async (sinkron = false) => {
      const q = new URLSearchParams({ nomor, sinkron: sinkron ? '1' : '0', baca: peran === 'staf' ? '0' : '1' })
      if (token) q.set('t', token)
      const res = await fetch(`/transaksi/status?${q}`, { credentials: 'include', cache: 'no-store' }).catch(() => null)
      if (res?.ok) setD((await res.json()) as DataPesanan)
    },
    [nomor, token, peran],
  )

  // Segarkan berkala; segera segarkan saat pembeli kembali dari halaman bayar Midtrans.
  useEffect(() => {
    const tiap = setInterval(() => !document.hidden && muat(adaOnline), 8000)
    const kembali = () => !document.hidden && muat(true)
    document.addEventListener('visibilitychange', kembali)
    return () => {
      clearInterval(tiap)
      document.removeEventListener('visibilitychange', kembali)
    }
  }, [muat, adaOnline])

  useEffect(() => {
    if (d.pesan.length !== jumlahPesan.current) {
      jumlahPesan.current = d.pesan.length
      const el = chatRef.current
      if (el) el.scrollTop = el.scrollHeight
    }
  }, [d.pesan.length])

  useEffect(() => {
    const el = chatRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [])

  const panggil = async (path: string, body: Record<string, unknown>) => {
    const res = await fetch(path, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nomor, ...(token ? { t: token } : {}), ...body }),
    })
    const j = (await res.json().catch(() => null)) as { pesan?: string; [k: string]: unknown } | null
    if (!res.ok) throw new Error(j?.pesan ?? 'Gagal. Coba lagi sebentar lagi.')
    return j ?? {}
  }

  const jalankan = async (kunci: string, fn: () => Promise<string | void>) => {
    setSibuk(kunci)
    setInfo(null)
    try {
      const teks = await fn()
      if (teks) setInfo({ teks })
      await muat()
    } catch (e) {
      setInfo({ teks: e instanceof TypeError ? 'Koneksi terputus. Periksa internet Anda lalu coba lagi.' : (e as Error).message, galat: true })
    } finally {
      setSibuk(null)
    }
  }

  const tagihanTerbuka = d.tagihan.filter((t) => t.status === 'menunggu' || t.status === 'ditolak')
  const tagihanDiperiksa = d.tagihan.filter((t) => t.status === 'verifikasi')
  const batal = d.status === 'batal'
  const lunas = d.disetujui && d.sisa <= 0 && d.hargaFinal > 0
  const belumFinal = !batal && !d.bisaSetujui && !d.disetujui && !d.penawaranKedaluwarsa
  const urlUbah = `/pesanan/${encodeURIComponent(d.nomor)}/ubah${token ? `?t=${encodeURIComponent(token)}` : ''}`
  const aksi: Aksi = { panggil, jalankan, sibuk, boleh: bolehAksi, nomor, token }
  const perluTagihan = !batal && d.disetujui && d.sisa > 0 && tagihanTerbuka.length === 0 && tagihanDiperiksa.length === 0

  const setuju = () =>
    jalankan('setuju', async () => {
      await panggil('/transaksi/setujui', { pilihan: pilihanBayar })
      return 'Penawaran disetujui. Silakan selesaikan pembayaran di bawah.'
    })

  const buatTagihan = () =>
    jalankan('tagih', async () => {
      await panggil('/transaksi/tagih', {})
    })

  const bayar = (t: DataTagihan, metode: 'midtrans' | 'transfer' | 'simulasi') =>
    jalankan(`bayar-${t.nomor}`, async () => {
      const j = await panggil('/transaksi/bayar', { tagihan: t.nomor, metode })
      if (metode === 'midtrans' && typeof j.redirectUrl === 'string') {
        window.location.href = j.redirectUrl
        return 'Mengalihkan ke halaman pembayaran…'
      }
      setMetodeDipilih((m) => ({ ...m, [t.nomor]: metode }))
    })

  const simulasi = (t: DataTagihan, hasil: 'berhasil' | 'gagal') =>
    jalankan(`sim-${t.nomor}`, async () => {
      await panggil('/transaksi/simulasi', { tagihan: t.nomor, hasil })
      return hasil === 'berhasil' ? 'Simulasi: pembayaran berhasil.' : 'Simulasi: pembayaran digagalkan.'
    })

  const unggahBukti = (t: DataTagihan) => (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    f.set('nomor', nomor)
    if (token) f.set('t', token)
    f.set('tagihan', t.nomor)
    return jalankan(`bukti-${t.nomor}`, async () => {
      const res = await fetch('/transaksi/bukti', { method: 'POST', credentials: 'include', body: f })
      const j = (await res.json().catch(() => null)) as { pesan?: string } | null
      if (!res.ok) throw new Error(j?.pesan ?? 'Bukti belum terkirim.')
      form.reset()
      return 'Bukti terkirim. Admin akan memeriksanya, kabar hasilnya muncul di sini dan dikirim ke email Anda.'
    })
  }

  const kirimPesan = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draf.trim()) return
    return jalankan('pesan', async () => {
      await panggil('/transaksi/pesan', { isi: draf })
      setDraf('')
    })
  }

  const batalkan = () => {
    const alasan = window.prompt('Yakin membatalkan pesanan ini? Tulis alasannya (boleh dikosongkan), lalu tekan OK.')
    if (alasan === null) return
    return jalankan('batal', async () => {
      await panggil('/transaksi/batal', { alasan })
      return 'Pesanan dibatalkan.'
    })
  }

  const salin = (teks: string) => navigator.clipboard?.writeText(teks).then(() => setInfo({ teks: 'Nomor rekening disalin.' }))

  const sisaSetelahDp = d.hargaFinal - d.jumlahDp

  return (
    <div className="pn">
      <header className="pn__kepala">
        <div>
          <p className="kecil">Pesanan</p>
          <h1 className="angka">{d.nomor}</h1>
          <p>
            {d.nama} · dibuat {kapan(d.dibuat)}
          </p>
        </div>
        <div className="akun__aksi">
          <span className={`pn__lencana ${batal ? 'pn__lencana--galat' : ''}`}>{LABEL_STATUS[d.status] ?? d.status}</span>
          {d.statusBayar !== 'belum' && (
            <span className={`pn__lencana ${d.statusBayar === 'lunas' ? 'pn__lencana--ok' : 'pn__lencana--tunggu'}`}>
              {d.statusBayar === 'lunas' ? 'Lunas' : 'DP terbayar'}
            </span>
          )}
        </div>
      </header>

      {peran === 'staf' && (
        <p className="pn__pesan">Anda melihat halaman ini sebagai admin. Aksi pembeli (setuju, bayar, batal) dinonaktifkan di sini; gunakan panel admin.</p>
      )}

      <Linimasa status={d.status} />

      <div aria-live="polite" className="pn__info">
        {info && <p className={`pn__pesan ${info.galat ? 'pn__pesan--galat' : ''}`} role={info.galat ? 'alert' : 'status'}>{info.teks}</p>}
      </div>

      {batal && (
        <section className="pn__kartu">
          <h2>Pesanan dibatalkan</h2>
          <p>Pesanan ini sudah dibatalkan. Ingin memesan lagi? Buat desain baru di showroom.</p>
          <Link href="/showroom" className="tombol tombol--garis">
            Buka showroom 3D
          </Link>
        </section>
      )}

      {belumFinal && (
        <section className="pn__kartu">
          <h2>Langkah berikutnya</h2>
          <p>
            Tim kami sedang meninjau permintaan Anda{d.jadwalSurvei ? ` dan menjadwalkan survei pada ${kapan(d.jadwalSurvei)}` : ' dan akan menjadwalkan survei lokasi'}. Setelah ukuran dipastikan,
            harga final dikirim ke halaman ini dan ke email Anda. Pertanyaan apa pun bisa ditulis di kolom percakapan di bawah.
          </p>
          {d.revisi > 0 && <p className="kecil">Isi pesanan sudah direvisi {d.revisi}× — tim akan menetapkan harga final berdasarkan isi terbaru.</p>}
          {d.bisaUbahItem && (
            <p className="kecil">
              Ada yang ingin diubah (ukuran, warna, jumlah)? <Link href={urlUbah}>Ubah pesanan</Link> sebelum harga final ditetapkan.
            </p>
          )}
        </section>
      )}

      {d.penawaranKedaluwarsa && !batal && (
        <section className="pn__kartu pn__kartu--sorot" aria-labelledby="judul-habis">
          <h2 id="judul-habis">Masa berlaku penawaran habis</h2>
          <p>
            Penawaran harga final {rupiah(d.hargaFinal)} berlaku sampai {kapan(d.berlakuSampai)} dan sekarang tidak bisa disetujui lagi. Harga bisa berubah mengikuti harga bahan terbaru, jadi mintalah tim kami memperbarui penawarannya.
          </p>
          <div className="pn__aksi">
            <button
              type="button"
              className="tombol"
              disabled={!bolehAksi}
              onClick={() => {
                setDraf('Penawaran saya sudah habis masa berlakunya. Mohon diperbarui atau diperpanjang.')
                kolomPesan.current?.focus()
                kolomPesan.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
              }}
            >
              Minta perpanjangan
            </button>
          </div>
        </section>
      )}

      {d.bisaSetujui && (
        <section className="pn__kartu pn__kartu--sorot" aria-labelledby="judul-setuju">
          <h2 id="judul-setuju">Penawaran siap disetujui</h2>
          <div className="pn__baris pn__baris--besar">
            <span>Harga final</span>
            <strong className="angka">{rupiah(d.hargaFinal)}</strong>
          </div>
          {d.berlakuSampai && (
            <p className="kecil" style={{ margin: '4px 0 0' }}>
              Berlaku sampai {kapan(d.berlakuSampai)} ({sisaWaktuKata(d.berlakuSampai)}).
            </p>
          )}
          {d.pesanUntukPembeli && <p className="pn__pesan">{d.pesanUntukPembeli}</p>}
          <fieldset className="pn__pilihan" style={{ border: 0, padding: 0, margin: '12px 0 16px' }} disabled={!bolehAksi || sibuk === 'setuju'}>
            <legend className="kecil">Pilih cara membayar</legend>
            {d.persenDp < 100 && (
              <label className="pn__opsi">
                <input type="radio" name="bayar" checked={pilihanBayar === 'dp'} onChange={() => setPilihanBayar('dp')} />
                <span>
                  <strong>
                    DP {d.persenDp}% dulu — {rupiah(d.jumlahDp)}
                  </strong>
                  <small>Sisa {rupiah(sisaSetelahDp)} dibayar setelah pemasangan selesai.</small>
                </span>
              </label>
            )}
            <label className="pn__opsi">
              <input type="radio" name="bayar" checked={pilihanBayar === 'lunas'} onChange={() => setPilihanBayar('lunas')} />
              <span>
                <strong>Bayar lunas — {rupiah(d.hargaFinal)}</strong>
                <small>Tidak ada tagihan lagi setelahnya.</small>
              </span>
            </label>
          </fieldset>
          <div className="pn__aksi">
            <button type="button" className="tombol" onClick={setuju} disabled={!bolehAksi || sibuk === 'setuju'}>
              {sibuk === 'setuju' ? 'Memproses…' : 'Setujui & lanjut ke pembayaran'}
            </button>
            <Link href={urlUbah} className="tombol tombol--garis" aria-disabled={!bolehAksi}>
              Ubah pesanan
            </Link>
          </div>
          <p className="kecil" style={{ marginTop: 10 }}>
            Mengubah isi pesanan membatalkan penawaran ini; tim akan menetapkan harga final yang baru.
          </p>
          <p className="kecil" style={{ marginTop: 10 }}>
            Dengan menyetujui, Anda menerima harga final dan syarat di{' '}
            <Link href={`/surat/${encodeURIComponent(d.nomor)}${token ? `?t=${encodeURIComponent(token)}` : ''}`} target="_blank">
              surat penawaran
            </Link>
            .
          </p>
        </section>
      )}

      {tagihanTerbuka.map((t) => {
        const metode = metodeDipilih[t.nomor] ?? (t.metode === 'transfer' || t.metode === 'simulasi' ? t.metode : null)
        const ditolak = t.status === 'ditolak'
        const kunci = `bayar-${t.nomor}`
        return (
          <section key={t.nomor} className="pn__kartu pn__kartu--sorot" aria-labelledby={`judul-${t.nomor}`}>
            <h2 id={`judul-${t.nomor}`}>
              Bayar {kecilAwal(LABEL_JENIS[t.jenis as JenisBayar])} · <span className="angka">{t.nomor}</span>
            </h2>
            <div className="pn__baris pn__baris--besar">
              <span>Jumlah</span>
              <strong className="angka">{rupiah(t.jumlah)}</strong>
            </div>
            <p className="kecil">Bayar sebelum {kapan(t.tenggat)}.</p>

            {ditolak && (
              <p className="pn__pesan pn__pesan--galat" role="alert">
                Bukti sebelumnya ditolak: {t.alasanTolak || '-'}. Unggah ulang bukti yang benar.
              </p>
            )}

            {!ditolak && (
              <div className="pn__aksi" role="group" aria-label="Pilih cara pembayaran">
                {d.pengaturan.online && (
                  <button type="button" className="tombol" disabled={!bolehAksi || !!sibuk} onClick={() => bayar(t, 'midtrans')}>
                    {sibuk === kunci ? 'Membuka…' : 'Bayar online (VA bank, e-wallet, QRIS, kartu)'}
                  </button>
                )}
                {d.pengaturan.rekening.length > 0 && (
                  <button type="button" className={`tombol ${metode === 'transfer' ? '' : 'tombol--garis'}`} disabled={!bolehAksi || !!sibuk} onClick={() => bayar(t, 'transfer')}>
                    Transfer bank manual
                  </button>
                )}
                {d.pengaturan.simulasi && (
                  <button type="button" className={`tombol ${metode === 'simulasi' ? '' : 'tombol--garis'}`} disabled={!bolehAksi || !!sibuk} onClick={() => bayar(t, 'simulasi')}>
                    Simulasi (uji coba)
                  </button>
                )}
                {!d.pengaturan.online && d.pengaturan.rekening.length === 0 && !d.pengaturan.simulasi && (
                  <p className="pn__pesan pn__pesan--galat">Cara pembayaran belum diatur. Hubungi tim lewat percakapan di bawah.</p>
                )}
              </div>
            )}

            {(metode === 'transfer' || ditolak) && d.pengaturan.rekening.length > 0 && (
              <div>
                <h3>Transfer ke salah satu rekening</h3>
                <ul className="pn__rekening">
                  {d.pengaturan.rekening.map((r, i) => (
                    <li key={i}>
                      <span>
                        {r.bank} · a.n. {r.atasNama}
                      </span>
                      <span>
                        <strong>{r.nomor}</strong>{' '}
                        <button type="button" className="tautan-tombol" onClick={() => salin(r.nomor)}>
                          Salin
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
                <p>
                  Transfer tepat <strong className="angka">{rupiah(t.jumlah)}</strong> dan cantumkan <strong className="angka">{t.nomor}</strong> di berita transfer.
                  {d.pengaturan.petunjuk ? ` ${d.pengaturan.petunjuk}` : ''}
                </p>
                <form className="pn__form" onSubmit={unggahBukti(t)}>
                  <label className="pn__berkas">
                    Foto / PDF bukti transfer (maks. 5 MB)
                    <input type="file" name="file" accept="image/jpeg,image/png,image/webp,application/pdf" required disabled={!bolehAksi} />
                  </label>
                  <label>
                    Catatan (opsional)
                    <input name="catatan" maxLength={500} placeholder="Misal: transfer dari rekening atas nama istri" disabled={!bolehAksi} />
                  </label>
                  <div>
                    <button className="tombol" disabled={!bolehAksi || !!sibuk}>
                      {sibuk === `bukti-${t.nomor}` ? 'Mengunggah…' : 'Kirim bukti pembayaran'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {metode === 'simulasi' && d.pengaturan.simulasi && (
              <div>
                <h3>Mode uji coba (tanpa uang sungguhan)</h3>
                <div className="pn__aksi">
                  <button type="button" className="tombol" disabled={!bolehAksi || !!sibuk} onClick={() => simulasi(t, 'berhasil')}>
                    Simulasikan pembayaran berhasil
                  </button>
                  <button type="button" className="tombol tombol--garis" disabled={!bolehAksi || !!sibuk} onClick={() => simulasi(t, 'gagal')}>
                    Simulasikan gagal
                  </button>
                </div>
              </div>
            )}
          </section>
        )
      })}

      {tagihanDiperiksa.map((t) => (
        <section key={t.nomor} className="pn__kartu">
          <h2>Bukti pembayaran sedang diperiksa</h2>
          <p>
            Bukti untuk {kecilAwal(LABEL_JENIS[t.jenis as JenisBayar])} <strong className="angka">{t.nomor}</strong> ({rupiah(t.jumlah)}) sudah diterima. Admin akan memeriksanya; hasilnya muncul di halaman
            ini dan dikirim ke email Anda.
          </p>
        </section>
      ))}

      {perluTagihan && (
        <section className="pn__kartu pn__kartu--sorot">
          <h2>{d.totalDibayar > 0 ? 'Sisa pembayaran' : 'Pembayaran'}</h2>
          <div className="pn__baris pn__baris--besar">
            <span>{d.totalDibayar > 0 ? 'Sisa tagihan' : 'Total'}</span>
            <strong className="angka">{rupiah(d.sisa)}</strong>
          </div>
          <p>
            {d.totalDibayar > 0
              ? 'Sisa bisa dibayar kapan saja, biasanya setelah pemasangan selesai dan dicek bersama.'
              : 'Tagihan sebelumnya sudah tidak berlaku. Buat tagihan baru untuk melanjutkan.'}
          </p>
          <button type="button" className="tombol" onClick={buatTagihan} disabled={!bolehAksi || sibuk === 'tagih'}>
            {sibuk === 'tagih' ? 'Membuat tagihan…' : d.totalDibayar > 0 ? 'Bayar sisa sekarang' : 'Buat tagihan baru'}
          </button>
        </section>
      )}

      {lunas && !batal && (
        <section className="pn__kartu">
          <h2>Pembayaran lunas</h2>
          <p>Terima kasih! Seluruh pembayaran {rupiah(d.hargaFinal)} sudah kami terima.</p>
        </section>
      )}

      <RencanaBayar d={d} />
      <KartuPasang d={d} aksi={aksi} />
      <KartuGaransi d={d} aksi={aksi} />

      <section className="pn__kartu" aria-labelledby="judul-rincian">
        <h2 id="judul-rincian">Rincian pesanan</h2>
        <ul className="pn__daftar">
          {d.items.map((it, i) => (
            <li key={i}>
              <div className="pn__baris" style={{ border: 0, padding: 0 }}>
                <strong>
                  {it.namaProduk} × {it.jumlah}
                </strong>
                <span className="angka">{rupiah(it.subtotal)}</span>
              </div>
              <pre>{it.rincian}</pre>
            </li>
          ))}
        </ul>
        <div className="pn__baris">
          <span>Estimasi awal</span>
          <span className="angka">{rupiah(d.estimasi)}</span>
        </div>
        {d.hargaFinal > 0 && (
          <div className="pn__baris pn__baris--besar">
            <span>Harga final</span>
            <strong className="angka">{rupiah(d.hargaFinal)}</strong>
          </div>
        )}
        {d.totalDibayar > 0 && (
          <div className="pn__baris">
            <span>Sudah dibayar</span>
            <span className="angka">{rupiah(d.totalDibayar)}</span>
          </div>
        )}
        {d.jadwalSurvei && (
          <p className="pn__pesan" style={{ marginTop: 12 }}>
            Survei dijadwalkan {kapan(d.jadwalSurvei)}
          </p>
        )}
        <h3>Data pemesan</h3>
        <div className="pn__baris">
          <span>Nama</span>
          <span>{d.nama}</span>
        </div>
        <div className="pn__baris">
          <span>Email</span>
          <span>{d.email ?? '-'}</span>
        </div>
        <div className="pn__baris">
          <span>No. HP</span>
          <span>{d.whatsapp ?? '-'}</span>
        </div>
        <div className="pn__baris">
          <span>Lokasi pemasangan</span>
          <span style={{ textAlign: 'right' }}>{d.alamat ?? '-'}</span>
        </div>
        {d.revisi > 0 && <p className="kecil">Isi pesanan sudah direvisi {d.revisi}×.</p>}
        {d.desainUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="pn__gambar" src={d.desainUrl} alt="Desain yang dipilih di showroom 3D" loading="lazy" />
        )}
        <div className="pn__aksi">
          <Link className="tombol tombol--garis tombol--kecil" target="_blank" href={`/surat/${encodeURIComponent(d.nomor)}${token ? `?t=${encodeURIComponent(token)}` : ''}`}>
            Surat penawaran (cetak / PDF)
          </Link>
          {(d.bisaUbahItem || d.bisaUbahKontak) && !batal && (
            <Link className="tombol tombol--kecil" href={urlUbah}>
              {d.bisaUbahItem ? 'Ubah pesanan' : 'Ubah data pemesan'}
            </Link>
          )}
        </div>
        {!d.bisaUbahItem && !batal && d.status !== 'selesai' && (d.status === 'deal' || d.totalDibayar > 0) && (
          <p className="kecil" style={{ marginTop: 8 }}>
            Isi pesanan sudah terkunci karena pembayaran masuk. Untuk perubahan, tulis di percakapan di bawah.
          </p>
        )}
      </section>

      {d.tagihan.length > 0 && (
        <section className="pn__kartu" aria-labelledby="judul-riwayat">
          <h2 id="judul-riwayat">Riwayat pembayaran</h2>
          <div style={{ overflowX: 'auto' }}>
            <table className="pn__tabel">
              <thead>
                <tr>
                  <th scope="col">Tagihan</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="kanan">
                    Jumlah
                  </th>
                </tr>
              </thead>
              <tbody>
                {d.tagihan.map((t) => (
                  <tr key={t.nomor}>
                    <td>
                      <strong>{LABEL_JENIS[t.jenis as JenisBayar]}</strong>
                      <br />
                      <span className="kecil angka">{t.nomor}</span>
                      {t.dibayarPada && <span className="kecil"> · {kapan(t.dibayarPada, 'pendek')}</span>}
                    </td>
                    <td>
                      <span className={`pn__lencana ${lencana(t.status)}`}>{LABEL_STATUS_BAYAR[t.status]}</span>
                    </td>
                    <td className="kanan angka">{rupiah(t.jumlah)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="pn__kartu" aria-labelledby="judul-chat">
        <h2 id="judul-chat">
          Percakapan dengan tim
          {d.belumDibaca > 0 && peran !== 'staf' && <span className="pn__notif">{d.belumDibaca}</span>}
        </h2>
        <div className="pn__chat" ref={chatRef} role="log" aria-live="polite" tabIndex={0} aria-label="Riwayat percakapan">
          {d.pesan.length === 0 && <p className="pn__sistem">Belum ada pesan.</p>}
          {d.pesan.map((m) =>
            m.dari === 'sistem' ? (
              <div key={m.id} className="pn__sistem">
                {m.isi} · {kapan(m.waktu, 'pendek')}
              </div>
            ) : (
              <div key={m.id} className={`pn__gelembung ${m.dari === 'pembeli' ? 'pn__gelembung--saya' : ''}`}>
                <small>
                  {m.dari === 'staf' ? `${m.nama || 'Tim'} (tim kami)` : m.nama} · {kapan(m.waktu, 'pendek')}
                </small>
                {m.isi}
              </div>
            ),
          )}
        </div>
        <form className="pn__kirim" onSubmit={kirimPesan}>
          <label className="sr" htmlFor="isi-pesan">
            Tulis pesan
          </label>
          <textarea
            id="isi-pesan"
            ref={kolomPesan}
            rows={3}
            maxLength={2000}
            value={draf}
            onChange={(e) => setDraf(e.target.value)}
            placeholder="Tulis pertanyaan atau pesan untuk tim kami…"
            disabled={peran === 'staf'}
          />
          <div>
            <button className="tombol" disabled={!draf.trim() || sibuk === 'pesan' || peran === 'staf'}>
              {sibuk === 'pesan' ? 'Mengirim…' : 'Kirim pesan'}
            </button>
          </div>
        </form>
        <p className="kecil" style={{ marginTop: 8 }}>
          Balasan tim muncul di sini dan dikirim ke email {d.email ?? 'Anda'}.
        </p>
      </section>

      {d.bisaBatal && !batal && (
        <div>
          <button type="button" className="tombol tombol--bahaya tombol--kecil" onClick={batalkan} disabled={!bolehAksi || sibuk === 'batal'}>
            Batalkan pesanan
          </button>
        </div>
      )}
    </div>
  )
}
