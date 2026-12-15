import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Logo } from '@/components/site/Logo'
import { TombolCetak } from '@/components/site/TombolCetak'
import { hitungGaransi, labelMasa } from '@/lib/garansi'
import { ambilLayanan } from '@/lib/pembayaran'
import { cariPesanan } from '@/lib/pesanan'
import { ambilPerusahaan } from '@/lib/server'
import { tglHariPanjang, tglPanjang } from '@/lib/waktu'

export const metadata: Metadata = { title: 'Kartu garansi', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

type Item = { namaProduk?: string | null; ringkasan?: string | null; jaminan?: unknown; konfigurasi?: { jumlah?: number } | null }

/** Kartu garansi yang bisa dicetak. Hanya terbit setelah pesanan selesai dipasang dan lunas. */
export default async function KartuGaransi({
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
  const [p, layanan] = await Promise.all([ambilPerusahaan(), ambilLayanan(a.payload)])
  const urlPesanan = `/pesanan/${encodeURIComponent(d.nomor ?? '')}${t ? `?t=${encodeURIComponent(t)}` : ''}`

  const items = (d.items as Item[] | null) ?? []
  const g = hitungGaransi({ status: d.status, statusBayar: d.statusBayar, tanggalSelesai: d.tanggalSelesai, items })
  const terbit = g.fase === 'aktif' || g.fase === 'berakhir'

  if (!terbit) {
    const alasan =
      g.fase === 'batal'
        ? 'Pesanan ini dibatalkan, jadi tidak ada garansi.'
        : g.fase === 'menunggu-lunas'
          ? 'Pemasangan sudah selesai. Kartu garansi terbit setelah pembayaran lunas.'
          : 'Kartu garansi terbit setelah pemasangan selesai dan pembayaran lunas.'
    return (
      <article className="surat">
        <h1>Kartu garansi belum tersedia</h1>
        <p>{alasan}</p>
        <Link className="tombol tombol--garis" href={urlPesanan}>
          Kembali ke pesanan
        </Link>
      </article>
    )
  }

  const logo = typeof p.logo === 'object' && p.logo?.url ? p.logo.url : null
  const berakhir = g.fase === 'berakhir'

  return (
    <article className="surat">
      <div className="surat__alat cetak-sembunyi">
        <Link className="tombol tombol--garis tombol--kecil" href={urlPesanan} style={{ marginRight: 8 }}>
          Kembali ke pesanan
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
          <dl>
            <dt>No. garansi</dt>
            <dd className="angka">{d.nomor}</dd>
            <dt>Status</dt>
            <dd>
              <span className={`surat__status ${berakhir ? 'surat__status--habis' : 'surat__status--ok'}`}>{berakhir ? 'Berakhir' : 'Aktif'}</span>
            </dd>
          </dl>
        </div>
      </header>

      <div className="surat__judul-garansi">
        <h1>Kartu garansi</h1>
        <p>Garansi pekerjaan dan produk aluminium &amp; kaca</p>
      </div>

      <dl className="surat__data">
        <dt>Pemilik</dt>
        <dd>
          <strong>{d.nama}</strong>
        </dd>
        {d.alamat && (
          <>
            <dt>Lokasi pemasangan</dt>
            <dd>{d.alamat}</dd>
          </>
        )}
        <dt>Diserahterimakan</dt>
        <dd>{tglHariPanjang(g.mulai)}</dd>
        <dt>Berlaku hingga</dt>
        <dd>{tglPanjang(g.berakhirTerakhir)} (cakupan terpanjang)</dd>
      </dl>

      <table className="surat__tabel">
        <thead>
          <tr>
            <th scope="col">Produk</th>
            <th scope="col">Yang ditanggung</th>
            <th scope="col">Masa garansi</th>
            <th scope="col">Berlaku sampai</th>
          </tr>
        </thead>
        <tbody>
          {g.baris.map((b, i) => (
            <tr key={i}>
              <td>
                <strong>{b.item}</strong>
              </td>
              <td>{b.cakupan}</td>
              <td>{labelMasa(b.bulan)}</td>
              <td>
                {tglPanjang(b.berakhir)}
                {!b.aktif && <small style={{ display: 'block' }}>sudah berakhir</small>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {layanan.ketentuanGaransi.length > 0 && (
        <section className="surat__syarat">
          <h2>Ketentuan garansi</h2>
          <ol>
            {layanan.ketentuanGaransi.map((k, i) => (
              <li key={i}>{k}</li>
            ))}
          </ol>
        </section>
      )}

      <section className="surat__catatan">
        <p>
          <strong>Cara klaim:</strong> buka halaman pesanan Anda, pilih &quot;Ajukan klaim garansi&quot;, lalu lampirkan foto dan penjelasan kerusakan.
          {p.kontak?.telepon ? ` Bantuan langsung: ${p.kontak.telepon}.` : ''}
        </p>
      </section>

      <footer className="surat__ttd">
        <p>Dicetak {tglHariPanjang(new Date())}</p>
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
