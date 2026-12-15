import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { TombolKeluar } from '@/components/site/FormAkun'
import { LABEL_STATUS, Linimasa } from '@/components/site/Linimasa'
import { LABEL_JENIS, type JenisBayar } from '@/lib/bayar'
import { rupiah } from '@/lib/harga'
import { payloadKu, penggunaSekarang } from '@/lib/server'
import type { Pembayaran } from '@/payload-types'

export const metadata: Metadata = { title: 'Akun saya', robots: { index: false } }

type Item = { namaProduk?: string | null; konfigurasi?: { lebar?: number; tinggi?: number; jumlah?: number } | null }

export default async function Akun() {
  const user = await penggunaSekarang()
  if (!user) redirect('/masuk?lanjut=/akun')

  const payload = await payloadKu()
  const { docs } = await payload.find({
    collection: 'penawaran',
    where: { pelanggan: { equals: user.id } },
    sort: '-createdAt',
    depth: 0,
    limit: 50,
    overrideAccess: false,
    user,
  })

  // Pesan baru dari tim dan tagihan yang menunggu, per pesanan
  const ids = docs.map((d) => d.id)
  const [belumBaca, tagihan] = ids.length
    ? await Promise.all([
        payload.find({
          collection: 'pesan',
          where: { and: [{ penawaran: { in: ids } }, { dari: { equals: 'staf' } }, { dibacaPembeli: { not_equals: true } }] },
          pagination: false,
          depth: 0,
          overrideAccess: true,
        }),
        payload.find({
          collection: 'pembayaran',
          where: { and: [{ penawaran: { in: ids } }, { status: { in: ['menunggu', 'ditolak', 'verifikasi'] } }] },
          pagination: false,
          depth: 0,
          overrideAccess: true,
        }),
      ])
    : [null, null]
  const idPenawaran = (v: unknown) => (typeof v === 'object' && v ? (v as { id: number }).id : (v as number))
  const jumlahBaru = new Map<number, number>()
  for (const m of belumBaca?.docs ?? []) jumlahBaru.set(idPenawaran(m.penawaran), (jumlahBaru.get(idPenawaran(m.penawaran)) ?? 0) + 1)
  const tagihanTerbuka = new Map<number, Pembayaran>()
  for (const t of tagihan?.docs ?? []) tagihanTerbuka.set(idPenawaran(t.penawaran), t)

  return (
    <section className="halaman-akun halaman-akun--lebar">
      <div className="akun__kepala">
        <div>
          <h1>Halo, {user.name}</h1>
          <p>{user.email}</p>
        </div>
        <TombolKeluar />
      </div>

      <h2>Pesanan saya</h2>
      {docs.length === 0 ? (
        <div className="kosong-kecil">
          <p>Belum ada pesanan. Pilih produk di showroom, atur ukurannya, lalu tekan “Minta penawaran”.</p>
          <Link href="/showroom" className="tombol">
            Buka showroom 3D
          </Link>
        </div>
      ) : (
        <ul className="kartu-penawaran">
          {docs.map((d) => {
            const items = (d.items as Item[] | null) ?? []
            const baru = jumlahBaru.get(d.id) ?? 0
            const tagih = tagihanTerbuka.get(d.id)
            const perluSetuju = d.status === 'dikirim' && !d.disetujuiPada && (d.hargaFinal ?? 0) > 0
            const sisa = Math.max(0, (d.hargaFinal ?? 0) - (d.totalDibayar ?? 0))
            return (
              <li key={d.id}>
                <div className="kartu-penawaran__atas">
                  <div>
                    <strong className="angka">{d.nomor}</strong>
                    <span className="kecil blok">
                      {new Date(d.createdAt).toLocaleDateString('id-ID', { dateStyle: 'long' })} · {LABEL_STATUS[d.status ?? 'baru']}
                    </span>
                  </div>
                  <div className="kanan">
                    <span className="kecil blok">{d.hargaFinal ? 'Harga final' : 'Estimasi'}</span>
                    <strong className="angka">{rupiah(d.hargaFinal || d.estimasi || 0)}</strong>
                  </div>
                </div>
                <Linimasa status={d.status} />
                <ul className="kartu-penawaran__item">
                  {items.map((it, i) => (
                    <li key={i}>
                      {it.namaProduk} · {it.konfigurasi?.lebar}×{it.konfigurasi?.tinggi} cm · {it.konfigurasi?.jumlah ?? 1} unit
                    </li>
                  ))}
                </ul>
                {d.jadwalSurvei && (
                  <p className="sorot">
                    Survei dijadwalkan {new Date(d.jadwalSurvei).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short' })}
                  </p>
                )}
                {perluSetuju && <p className="sorot">Penawaran harga final sudah siap. Tinjau dan setujui untuk lanjut ke pembayaran.</p>}
                {tagih && tagih.status !== 'verifikasi' && (
                  <p className="sorot">
                    Menunggu pembayaran {LABEL_JENIS[tagih.jenis as JenisBayar].replace(/^\p{Lu}/u, (c) => c.toLowerCase())}: <strong className="angka">{rupiah(tagih.jumlah)}</strong>
                  </p>
                )}
                {tagih?.status === 'verifikasi' && <p className="sorot sorot--pesan">Bukti pembayaran Anda sedang diperiksa admin.</p>}
                {d.statusBayar === 'dp' && !tagih && d.status !== 'batal' && (
                  <p className="sorot sorot--pesan">DP sudah diterima. Sisa pembayaran {rupiah(sisa)}.</p>
                )}
                {d.statusBayar === 'lunas' && <p className="sorot sorot--pesan">Lunas. Terima kasih!</p>}
                <div className="akun__aksi">
                  <Link href={`/pesanan/${encodeURIComponent(d.nomor ?? '')}`} className="tombol tombol--kecil">
                    {perluSetuju ? 'Tinjau & setujui' : tagih ? 'Lanjut bayar' : 'Buka pesanan'}
                    {baru > 0 && <span className="pn__notif">{baru}</span>}
                  </Link>
                  <Link href={`/surat/${encodeURIComponent(d.nomor ?? '')}`} className="tautan-aksi">
                    Lihat surat penawaran
                  </Link>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
