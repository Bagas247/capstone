import config from '@payload-config'
import { getPayload } from 'payload'

import { rupiah } from '@/lib/harga'
import { ambilPengaturan } from '@/lib/pembayaran'

const AKTIF = ['baru', 'dihubungi', 'survei', 'dikirim']
const LABEL: Record<string, string> = {
  baru: 'Baru masuk',
  dihubungi: 'Ditinjau',
  survei: 'Survei',
  dikirim: 'Penawaran dikirim',
  deal: 'Deal',
  selesai: 'Selesai',
  batal: 'Batal',
}

type Item = { namaProduk?: string | null; subtotal?: number | null }

/** Ringkasan penjualan di dasbor admin (server component). */
export const RingkasanPenjualan = async () => {
  const payload = await getPayload({ config })
  const sejak = new Date(Date.now() - 60 * 24 * 3600 * 1000)
  const { docs } = await payload.find({
    collection: 'penawaran',
    where: { createdAt: { greater_than: sejak.toISOString() } },
    depth: 0,
    limit: 2000,
    pagination: false,
    overrideAccess: true,
    select: { status: true, estimasi: true, hargaFinal: true, createdAt: true, items: true },
  })

  // Antrean kerja & uang masuk
  const [lunas, perluVerifikasi, pesanBaru, pertanyaanBaru, menungguBayar] = await Promise.all([
    payload.find({
      collection: 'pembayaran',
      where: { and: [{ status: { equals: 'lunas' } }, { dibayarPada: { greater_than: sejak.toISOString() } }] },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { jumlah: true },
    }),
    payload.count({ collection: 'pembayaran', where: { status: { equals: 'verifikasi' } }, overrideAccess: true }),
    payload.count({
      collection: 'pesan',
      where: { and: [{ dari: { equals: 'pembeli' } }, { dibacaStaf: { not_equals: true } }] },
      overrideAccess: true,
    }),
    payload.count({ collection: 'pesan-umum', where: { status: { equals: 'baru' } }, overrideAccess: true }),
    payload.count({ collection: 'pembayaran', where: { status: { equals: 'menunggu' } }, overrideAccess: true }),
  ])
  const uangMasuk = lunas.docs.reduce((s, d) => s + (d.jumlah ?? 0), 0)

  // Pengaturan yang belum lengkap: ditampilkan paling atas supaya tidak ada pembeli yang buntu saat mau membayar.
  const set = await ambilPengaturan(payload)
  const peringatan: { teks: string; href?: string }[] = []
  if (!set.online && set.rekening.length === 0 && !set.simulasi) {
    peringatan.push({
      teks: 'Cara pembayaran belum diatur: pembeli tidak bisa membayar setelah menyetujui penawaran. Isi rekening bank (atau aktifkan Midtrans).',
      href: '/admin/globals/pengaturan-bayar',
    })
  }
  if (set.rekening.some((r) => /contoh|uji coba/i.test(`${r.bank} ${r.atasNama}`) || /^0+$/.test(r.nomor))) {
    peringatan.push({ teks: 'Rekening contoh/uji coba masih terpasang. Ganti dengan rekening usaha yang asli sebelum menerima pembeli.', href: '/admin/globals/pengaturan-bayar' })
  }
  if (!process.env.SMTP_HOST) {
    peringatan.push({
      teks: 'Email (SMTP) belum diisi di server: pembeli tidak menerima tautan pesanan, tagihan, dan balasan lewat email, dan tim tidak mendapat kabar pesanan baru.',
    })
  } else if (!process.env.EMAIL_NOTIFIKASI) {
    peringatan.push({ teks: 'EMAIL_NOTIFIKASI belum diisi: tim penjualan tidak mendapat email saat ada pesanan baru, bukti transfer, atau pesan pembeli.' })
  }
  if (process.env.NODE_ENV === 'production' && !(process.env.NEXT_PUBLIC_SERVER_URL ?? '').startsWith('https://')) {
    peringatan.push({ teks: 'NEXT_PUBLIC_SERVER_URL bukan https://. Tautan di email akan salah dan sambungan tidak aman. Perbaiki lalu build ulang.' })
  }

  const perStatus: Record<string, number> = {}
  let pipeline = 0
  let deal = 0
  const perProduk = new Map<string, { jumlah: number; nilai: number }>()
  for (const d of docs) {
    const s = d.status ?? 'baru'
    perStatus[s] = (perStatus[s] ?? 0) + 1
    if (AKTIF.includes(s)) pipeline += d.estimasi ?? 0
    if (s === 'deal' || s === 'selesai') deal += d.hargaFinal ?? d.estimasi ?? 0
    for (const it of (d.items as Item[] | null) ?? []) {
      const k = it.namaProduk ?? 'Lainnya'
      const v = perProduk.get(k) ?? { jumlah: 0, nilai: 0 }
      v.jumlah += 1
      v.nilai += it.subtotal ?? 0
      perProduk.set(k, v)
    }
  }

  // 14 hari terakhir
  const hari: { label: string; n: number }[] = []
  for (let i = 13; i >= 0; i--) {
    const t = new Date()
    t.setHours(0, 0, 0, 0)
    t.setDate(t.getDate() - i)
    const besok = new Date(t)
    besok.setDate(t.getDate() + 1)
    hari.push({
      label: t.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
      n: docs.filter((d) => new Date(d.createdAt) >= t && new Date(d.createdAt) < besok).length,
    })
  }
  const maks = Math.max(1, ...hari.map((h) => h.n))
  const top = [...perProduk.entries()].sort((a, b) => b[1].jumlah - a[1].jumlah).slice(0, 5)
  const konversi = docs.length ? Math.round((((perStatus.deal ?? 0) + (perStatus.selesai ?? 0)) / docs.length) * 100) : 0

  const kartu: React.CSSProperties = {
    padding: '12px 16px',
    border: '1px solid var(--theme-elevation-150)',
    borderRadius: 6,
    minWidth: 170,
  }

  return (
    <div style={{ marginBottom: 40 }}>
      {peringatan.length > 0 && (
        <div role="alert" style={{ border: '1px solid var(--theme-warning-500, #c79a0c)', background: 'var(--theme-warning-100, #fdf6e0)', color: 'var(--theme-warning-900, #5c4600)', borderRadius: 6, padding: '12px 16px', marginBottom: 24 }}>
          <strong>Pengaturan yang perlu dilengkapi</strong>
          <ul style={{ margin: '8px 0 0', paddingLeft: 20 }}>
            {peringatan.map((p) => (
              <li key={p.teks} style={{ marginBottom: 4 }}>
                {p.teks} {p.href && <a href={p.href}>Buka pengaturan</a>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <h2 style={{ marginBottom: 8 }}>Perlu ditangani</h2>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 28 }}>
        {[
          { n: perluVerifikasi.totalDocs, teks: 'Bukti transfer perlu diperiksa', href: '/admin/collections/pembayaran?where[status][equals]=verifikasi', penting: true },
          { n: pesanBaru.totalDocs, teks: 'Pesan pembeli belum dibaca', href: '/admin/collections/pesan?where[dari][equals]=pembeli&where[dibacaStaf][not_equals]=true', penting: true },
          { n: pertanyaanBaru.totalDocs, teks: 'Pertanyaan pengunjung baru', href: '/admin/collections/pesan-umum?where[status][equals]=baru', penting: false },
          { n: menungguBayar.totalDocs, teks: 'Tagihan menunggu dibayar', href: '/admin/collections/pembayaran?where[status][equals]=menunggu', penting: false },
        ].map((k) => (
          <a
            key={k.teks}
            href={k.href}
            style={{ ...kartu, textDecoration: 'none', color: 'inherit', borderColor: k.penting && k.n > 0 ? 'var(--theme-warning-500, #c79a0c)' : undefined }}
          >
            <div style={{ fontSize: 22, fontWeight: 700 }}>{k.n}</div>
            <div style={{ opacity: 0.7 }}>{k.teks}</div>
          </a>
        ))}
      </div>

      <h2 style={{ marginBottom: 4 }}>Penjualan 60 hari terakhir</h2>
      <p style={{ opacity: 0.7, marginBottom: 12 }}>{docs.length} permintaan penawaran masuk.</p>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
        <div style={kartu}>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{rupiah(pipeline)}</div>
          <div style={{ opacity: 0.7 }}>Nilai penawaran berjalan</div>
        </div>
        <div style={kartu}>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{rupiah(deal)}</div>
          <div style={{ opacity: 0.7 }}>Nilai deal & selesai</div>
        </div>
        <div style={kartu}>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{rupiah(uangMasuk)}</div>
          <div style={{ opacity: 0.7 }}>Uang masuk (sudah lunas)</div>
        </div>
        <div style={kartu}>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{konversi}%</div>
          <div style={{ opacity: 0.7 }}>Jadi deal</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 24 }}>
        <div>
          <h4 style={{ marginBottom: 8 }}>Permintaan per hari (14 hari)</h4>
          <svg viewBox="0 0 420 150" width="100%" role="img" aria-label="Grafik permintaan per hari">
            {hari.map((h, i) => {
              const tinggi = (h.n / maks) * 86
              return (
                <g key={i}>
                  <rect x={i * 30 + 4} y={110 - tinggi} width={22} height={Math.max(tinggi, 1)} fill="#3f8f78" rx={2}>
                    <title>{`${h.label}: ${h.n} permintaan`}</title>
                  </rect>
                  {h.n > 0 && (
                    <text x={i * 30 + 15} y={106 - tinggi} textAnchor="middle" fontSize="11" fill="currentColor">
                      {h.n}
                    </text>
                  )}
                  {i % 2 === 0 && (
                    <text x={i * 30 + 15} y={128} textAnchor="middle" fontSize="10" fill="currentColor" opacity={0.6}>
                      {h.label}
                    </text>
                  )}
                </g>
              )
            })}
            <line x1="0" y1="110.5" x2="420" y2="110.5" stroke="currentColor" opacity={0.2} />
          </svg>
        </div>

        <div>
          <h4 style={{ marginBottom: 8 }}>Status</h4>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <tbody>
              {Object.keys(LABEL).map((s) => (
                <tr key={s} style={{ borderTop: '1px solid var(--theme-elevation-100)' }}>
                  <td style={{ padding: '5px 0' }}>
                    <a href={`/admin/collections/penawaran?where[status][equals]=${s}`}>{LABEL[s]}</a>
                  </td>
                  <td style={{ padding: '5px 0', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{perStatus[s] ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <h4 style={{ marginBottom: 8 }}>Produk paling diminta</h4>
          {top.length === 0 ? (
            <p style={{ opacity: 0.7 }}>Belum ada data.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <tbody>
                {top.map(([nama, v]) => (
                  <tr key={nama} style={{ borderTop: '1px solid var(--theme-elevation-100)' }}>
                    <td style={{ padding: '5px 0' }}>{nama}</td>
                    <td style={{ padding: '5px 0', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                      {v.jumlah}× · {rupiah(v.nilai)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
