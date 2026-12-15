import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Logo } from '@/components/site/Logo'
import { Linimasa } from '@/components/site/Linimasa'
import { TombolCetak } from '@/components/site/TombolCetak'
import { hitungDp } from '@/lib/bayar'
import { jaminanItem, labelMasa } from '@/lib/garansi'
import { rupiah } from '@/lib/harga'
import { ambilPengaturan } from '@/lib/pembayaran'
import { cariPesanan } from '@/lib/pesanan'
import { ambilPerusahaan } from '@/lib/server'
import { tambahHari, tglHariPanjang, tglJam, tglPanjang } from '@/lib/waktu'

export const metadata: Metadata = { title: 'Surat penawaran', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

type Item = {
  namaProduk?: string | null
  ringkasan?: string | null
  hargaSatuan?: number | null
  subtotal?: number | null
  konfigurasi?: { jumlah?: number } | null
  jaminan?: unknown
}

export default async function Surat({
  params,
  searchParams,
}: {
  params: Promise<{ nomor: string }>
  searchParams: Promise<{ t?: string }>
}) {
  const { nomor } = await params
  const { t } = await searchParams
  const a = await cariPesanan(decodeURIComponent(nomor), t, await headers())
  if (!a) notFound()
  const d = a.penawaran
  const [p, set] = await Promise.all([ambilPerusahaan(), ambilPengaturan(a.payload)])

  const items = (d.items as Item[] | null) ?? []
  const tanggal = new Date(d.createdAt)
  // Pesanan lama belum punya batas berlaku tersimpan: pakai masa berlaku bawaan dari tanggal dibuat.
  const berlaku = d.berlakuSampai ? new Date(d.berlakuSampai) : d.status === 'baru' || d.status === 'dihubungi' || d.status === 'survei' ? null : tambahHari(tanggal, set.masaBerlakuPenawaranHari)
  const gambar = typeof d.desain === 'object' && d.desain?.url ? d.desain.url : null
  const logo = typeof p.logo === 'object' && p.logo?.url ? p.logo.url : null
  const hargaFinal = typeof d.hargaFinal === 'number' ? d.hargaFinal : 0
  const persenDp = d.persenDp ?? set.persenDp
  const dp = hitungDp(hargaFinal, persenDp)
  const bayarPenuh = d.pilihanBayar === 'lunas' || persenDp >= 100
  const garansiAda = items.some((it) => jaminanItem(it.jaminan).length > 0)

  return (
    <article className="surat">
      <div className="surat__alat cetak-sembunyi">
        <Link className="tombol tombol--garis tombol--kecil" href={`/pesanan/${encodeURIComponent(d.nomor ?? '')}${t ? `?t=${encodeURIComponent(t)}` : ''}`} style={{ marginRight: 8 }}>
          {d.status === 'dikirim' && !d.disetujuiPada ? 'Setujui & bayar' : 'Buka halaman pesanan'}
        </Link>
        <TombolCetak />
      </div>

      <header className="surat__kop">
        <div className="surat__merek">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" className="surat__logo" />
          ) : (
            <Logo ukuran={40} />
          )}
          <div>
            <strong>{p.nama}</strong>
            {p.kontak?.alamat && <span>{p.kontak.alamat}</span>}
            <span>{[p.kontak?.telepon, p.kontak?.email].filter(Boolean).join(' · ')}</span>
          </div>
        </div>
        <div className="surat__nomor">
          <h1>Surat penawaran</h1>
          <dl>
            <dt>Nomor</dt>
            <dd className="angka">{d.nomor}</dd>
            <dt>Tanggal</dt>
            <dd>{tglPanjang(tanggal)}</dd>
            <dt>Berlaku sampai</dt>
            <dd>{berlaku ? tglPanjang(berlaku) : 'sejak harga final dikirim'}</dd>
            {(d.revisi ?? 0) > 0 && (
              <>
                <dt>Revisi</dt>
                <dd>ke-{d.revisi}</dd>
              </>
            )}
          </dl>
        </div>
      </header>

      <section className="surat__kepada">
        <h2>Kepada</h2>
        <p>
          <strong>{d.nama}</strong>
          {d.email ? (
            <>
              <br />
              {d.email}
            </>
          ) : null}
          {d.whatsapp ? (
            <>
              <br />
              {d.whatsapp}
            </>
          ) : null}
          {d.alamat ? (
            <>
              <br />
              {d.alamat}
            </>
          ) : null}
        </p>
      </section>

      <div className="cetak-sembunyi">
        <Linimasa status={d.status} />
      </div>

      <table className="surat__tabel">
        <thead>
          <tr>
            <th scope="col">No</th>
            <th scope="col">Uraian</th>
            <th scope="col" className="kanan">
              Jumlah
            </th>
            <th scope="col" className="kanan">
              Harga satuan
            </th>
            <th scope="col" className="kanan">
              Subtotal
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((it, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <td>
                <strong>{it.namaProduk}</strong>
                <pre className="ringkasan ringkasan--tabel">{(it.ringkasan ?? '').split('\n').slice(1, -1).join('\n')}</pre>
                {garansiAda && (
                  <small className="surat__garansi">
                    Garansi: {jaminanItem(it.jaminan).map((j) => `${j.cakupan} ${labelMasa(j.bulan)}`).join(' · ')}
                  </small>
                )}
              </td>
              <td className="kanan angka">{it.konfigurasi?.jumlah ?? 1}</td>
              <td className="kanan angka">{rupiah(it.hargaSatuan ?? 0)}</td>
              <td className="kanan angka">{rupiah(it.subtotal ?? 0)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={4} className="kanan">
              Total estimasi
            </th>
            <td className="kanan angka">
              <strong>{rupiah(d.estimasi ?? 0)}</strong>
            </td>
          </tr>
          {hargaFinal > 0 && (
            <tr className="surat__final">
              <th scope="row" colSpan={4} className="kanan">
                Harga final setelah survei
              </th>
              <td className="kanan angka">
                <strong>{rupiah(hargaFinal)}</strong>
              </td>
            </tr>
          )}
          {(d.totalDibayar ?? 0) > 0 && (
            <>
              <tr>
                <th scope="row" colSpan={4} className="kanan">
                  Sudah dibayar
                </th>
                <td className="kanan angka">{rupiah(d.totalDibayar ?? 0)}</td>
              </tr>
              {hargaFinal > 0 && (
                <tr>
                  <th scope="row" colSpan={4} className="kanan">
                    Sisa pembayaran
                  </th>
                  <td className="kanan angka">{rupiah(Math.max(0, hargaFinal - (d.totalDibayar ?? 0)))}</td>
                </tr>
              )}
            </>
          )}
        </tfoot>
      </table>

      {(d.jadwalSurvei || d.jadwalPasang || d.pesanUntukPembeli) && (
        <section className="surat__catatan">
          {d.jadwalSurvei && (
            <p>
              <strong>Jadwal survei:</strong> {tglJam(d.jadwalSurvei)}
            </p>
          )}
          {d.jadwalPasang && d.status !== 'batal' && (
            <p>
              <strong>Jadwal pemasangan:</strong> {tglJam(d.jadwalPasang)}
              {d.timPasang ? ` · ${d.timPasang}` : ''}
            </p>
          )}
          {d.pesanUntukPembeli && <p>{d.pesanUntukPembeli}</p>}
        </section>
      )}

      <section className="surat__syarat">
        <h2>Ketentuan pembayaran</h2>
        {hargaFinal > 0 ? (
          <ol>
            {bayarPenuh ? (
              <li>
                Pembayaran penuh {rupiah(hargaFinal)} paling lambat {set.batasBayarJam} jam setelah penawaran disetujui. Produksi dimulai setelah pembayaran kami terima.
              </li>
            ) : (
              <>
                <li>
                  Uang muka (DP) {persenDp}% = {rupiah(dp)} dibayar paling lambat {set.batasBayarJam} jam setelah penawaran disetujui. Produksi dimulai setelah DP kami terima.
                </li>
                <li>
                  Pelunasan {rupiah(hargaFinal - dp)} ditagihkan saat pemasangan selesai dan dibayar paling lambat {set.batasPelunasanHari} hari setelahnya. Anda juga boleh melunasi lebih awal.
                </li>
              </>
            )}
            <li>Tagihan yang lewat batas waktu ditutup otomatis; Anda dapat meminta tagihan baru selama penawaran masih berlaku.</li>
          </ol>
        ) : (
          <p>
            Harga final ditetapkan setelah survei dan pengukuran di lokasi. Uang muka {persenDp}% dibayar setelah Anda menyetujui harga final, dan sisanya dilunasi setelah pemasangan selesai (paling lambat {set.batasPelunasanHari} hari). Penawaran harga final berlaku {set.masaBerlakuPenawaranHari} hari sejak dikirim.
          </p>
        )}
      </section>

      {gambar && (
        <figure className="surat__gambar">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={gambar} alt="Desain yang dipilih pemesan di showroom 3D" />
          <figcaption>Gambar desain dari showroom 3D (ilustrasi, bukan gambar kerja).</figcaption>
        </figure>
      )}

      {p.syaratPenawaran && (
        <section className="surat__syarat">
          <h2>Syarat dan ketentuan</h2>
          <ol>
            {p.syaratPenawaran
              .split('\n')
              .filter((x) => x.trim())
              .map((x, i) => (
                <li key={i}>{x}</li>
              ))}
          </ol>
        </section>
      )}

      <footer className="surat__ttd">
        <p>Dicetak {tglHariPanjang(new Date())}</p>
        <p>Hormat kami,</p>
        <div className="surat__ttd-ruang" />
        <p>
          <strong>{p.penandatangan || p.nama}</strong>
          <br />
          {p.jabatanPenandatangan}
        </p>
      </footer>
    </article>
  )
}
