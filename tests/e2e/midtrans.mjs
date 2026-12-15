// Uji jalur Midtrans memakai SERVER MIDTRANS TIRUAN di komputer ini (tanpa kunci/uang asli).
//
// 1) Jalankan situs dengan kunci uji dan URL tiruan (PowerShell):
//      $env:MIDTRANS_SERVER_KEY='kunci-uji-lokal'
//      $env:MIDTRANS_SNAP_URL='http://localhost:4010/snap/v1/transactions'
//      $env:MIDTRANS_API_URL='http://localhost:4010/v2'
//      npm run dev
// 2) Di terminal lain:  npm run test:midtrans
//
// Yang diuji: pembuatan transaksi Snap, notifikasi palsu (tanda tangan salah), notifikasi yang berbohong
// (tanda tangan benar tapi status resmi di Midtrans belum bayar), nominal tidak cocok, pembayaran sah,
// notifikasi ganda (idempotent), dan kedaluwarsa.
import http from 'node:http'
import { createHash } from 'node:crypto'

const B = process.env.BASE ?? 'http://localhost:3000'
const KUNCI = process.env.MIDTRANS_SERVER_KEY ?? 'kunci-uji-lokal'
const PORT = Number(process.env.PORT_MIDTRANS_TIRUAN ?? 4010)
const IP_UJI = `198.51.100.${1 + Math.floor(Math.random() * 250)}`
const fetchAsli = globalThis.fetch
globalThis.fetch = (url, opsi = {}) => fetchAsli(url, { ...opsi, headers: { 'x-real-ip': IP_UJI, ...(opsi.headers ?? {}) } })

let gagal = 0
const cek = (nama, ok, info = '') => {
  console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${nama}${info !== '' ? '  → ' + info : ''}`)
  if (!ok) gagal++
}
const sha512 = (s) => createHash('sha512').update(s).digest('hex')

// ---------- Midtrans tiruan ----------
const transaksi = new Map() // order_id → { jumlah, status, payment_type }
const tiruan = http.createServer((req, res) => {
  const kirim = (kode, obj) => { res.writeHead(kode, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)) }
  const url = new URL(req.url, `http://localhost:${PORT}`)
  const dari = Buffer.from((req.headers.authorization ?? '').replace('Basic ', ''), 'base64').toString()
  if (dari !== `${KUNCI}:`) return kirim(401, { status_code: '401', status_message: 'Unauthorized' })
  let isi = ''
  req.on('data', (c) => (isi += c))
  req.on('end', () => {
    if (req.method === 'POST' && url.pathname === '/snap/v1/transactions') {
      const b = JSON.parse(isi)
      transaksi.set(b.transaction_details.order_id, { jumlah: b.transaction_details.gross_amount, status: null })
      return kirim(201, { token: `snap-${b.transaction_details.order_id}`, redirect_url: `http://localhost:${PORT}/bayar/${encodeURIComponent(b.transaction_details.order_id)}` })
    }
    const m = url.pathname.match(/^\/v2\/(.+)\/(status|cancel)$/)
    if (m) {
      const id = decodeURIComponent(m[1])
      const t = transaksi.get(id)
      if (!t) return kirim(200, { status_code: '404', status_message: 'Transaction doesn\'t exist.' })
      if (m[2] === 'cancel') { t.status = 'cancel'; return kirim(200, { status_code: '200', transaction_status: 'cancel' }) }
      if (!t.status) return kirim(200, { status_code: '404', status_message: 'Transaction doesn\'t exist.' })
      return kirim(200, { order_id: id, status_code: '200', gross_amount: `${t.jumlahDilaporkan ?? t.jumlah}.00`, transaction_status: t.status, payment_type: t.payment_type ?? 'bank_transfer', transaction_id: 'trx-' + id })
    }
    kirim(404, { pesan: 'tidak ada' })
  })
})
await new Promise((ok) => tiruan.listen(PORT, ok))

const j = async (r) => r.json().catch(() => null)
const masuk = async () => {
  const r = await fetch(`${B}/api/users/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: process.env.TEST_ADMIN_EMAIL ?? 'admin@divisialumunium.test', password: process.env.TEST_ADMIN_PASSWORD ?? 'Admin12345!' }),
  })
  return r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
}
const cookie = await masuk()
const A = (path, o = {}) => fetch(`${B}${path}`, { ...o, headers: { 'Content-Type': 'application/json', cookie, ...(o.headers ?? {}) } }).then(async (r) => ({ status: r.status, json: await j(r) }))
const G = (path, body) => fetch(`${B}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(async (r) => ({ status: r.status, json: await j(r) }))
const webhook = (n) => fetch(`${B}/transaksi/midtrans`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(n) }).then(async (r) => ({ status: r.status, json: await j(r) }))
const notif = (orderId, status, jumlah, kunci = KUNCI) => ({
  order_id: orderId, status_code: '200', gross_amount: `${jumlah}.00`, transaction_status: status, payment_type: 'bank_transfer',
  signature_key: sha512(`${orderId}200${jumlah}.00${kunci}`),
})

try {
  const produk = (await A('/api/produk?limit=1&depth=0')).json.docs[0]
  const buatPesanan = async (harga, pilihan = 'lunas') => {
    const d = (await A('/api/penawaran', { method: 'POST', body: JSON.stringify({ items: [{ produk: produk.id, konfigurasi: { lebar: 100, tinggi: 200, jumlah: 1 } }], nama: 'Uji Midtrans', email: 'midtrans@example.com', alamat: 'Ciledug' }) })).json.doc
    await A(`/api/penawaran/${d.id}`, { method: 'PATCH', body: JSON.stringify({ hargaFinal: harga, status: 'dikirim' }) })
    const s = await G('/transaksi/setujui', { nomor: d.nomor, t: d.token, pilihan })
    return { d, tagihan: s.json.tagihan }
  }
  const status = (p) => fetch(`${B}/transaksi/status?nomor=${p.d.nomor}&t=${p.d.token}`).then(j)
  const bacaTagihan = async (nomor) => (await A(`/api/pembayaran?where[nomor][equals]=${nomor}&depth=0`)).json.docs[0]

  // ---------- A. membuat transaksi ----------
  const p = await buatPesanan(1_500_000)
  cek('tagihan lunas = Rp1.500.000', !!p.tagihan)
  let r = await G('/transaksi/bayar', { nomor: p.d.nomor, t: p.d.token, tagihan: p.tagihan, metode: 'midtrans' })
  cek('Midtrans aktif: dapat tautan bayar dari Snap tiruan', r.status === 200 && /localhost:4010\/bayar\//.test(r.json?.redirectUrl ?? ''), r.json?.redirectUrl ?? JSON.stringify(r.json))
  let t = await bacaTagihan(p.tagihan)
  cek('order_id tersimpan (NOMOR~kode)', t.orderIdGateway?.startsWith(`${p.tagihan}~`), t.orderIdGateway)
  cek('status masih menunggu', t.status === 'menunggu' && t.metode === 'midtrans')
  const r2 = await G('/transaksi/bayar', { nomor: p.d.nomor, t: p.d.token, tagihan: p.tagihan, metode: 'midtrans' })
  cek('klik bayar lagi memakai transaksi yang sama (tidak dobel)', r2.json?.redirectUrl === r.json?.redirectUrl)
  const orderId = t.orderIdGateway

  // ---------- B. serangan ----------
  r = await webhook(notif(orderId, 'settlement', 1_500_000, 'kunci-salah'))
  cek('notifikasi bertanda tangan salah → 403', r.status === 403)
  r = await webhook({ order_id: orderId, status_code: '200', gross_amount: '1500000.00', transaction_status: 'settlement' })
  cek('notifikasi tanpa tanda tangan → 403', r.status === 403)
  cek('tagihan tetap menunggu setelah serangan', (await bacaTagihan(p.tagihan)).status === 'menunggu')

  // notifikasi "berbohong": tanda tangan benar (misal bocor/replay) tetapi Midtrans sendiri belum mencatat bayar
  r = await webhook(notif(orderId, 'settlement', 1_500_000))
  cek('notifikasi settlement tapi status resmi Midtrans belum ada → diabaikan', r.status === 200 && (await bacaTagihan(p.tagihan)).status === 'menunggu', r.json?.pesan)
  transaksi.get(orderId).status = 'pending'
  r = await webhook(notif(orderId, 'settlement', 1_500_000))
  cek('status resmi pending → tetap menunggu', (await bacaTagihan(p.tagihan)).status === 'menunggu')

  // nominal tidak cocok
  transaksi.get(orderId).status = 'settlement'
  transaksi.get(orderId).jumlahDilaporkan = 15_000
  r = await webhook(notif(orderId, 'settlement', 15_000))
  cek('nominal Midtrans ≠ tagihan → tidak dilunasi', (await bacaTagihan(p.tagihan)).status === 'menunggu')
  cek('pesanan belum deal', (await status(p)).status !== 'deal')
  delete transaksi.get(orderId).jumlahDilaporkan

  // ---------- C. pembayaran sah ----------
  r = await webhook(notif(orderId, 'settlement', 1_500_000))
  cek('notifikasi sah → 200', r.status === 200)
  t = await bacaTagihan(p.tagihan)
  cek('tagihan LUNAS otomatis', t.status === 'lunas', t.status)
  cek('diverifikasi oleh Midtrans (otomatis)', t.diverifikasiOleh === 'Midtrans (otomatis)', t.diverifikasiOleh)
  cek('cara bayar tercatat (bank_transfer)', t.metodeDetail === 'bank_transfer')
  let s = await status(p)
  cek('pesanan otomatis deal & statusBayar lunas', s.status === 'deal' && s.statusBayar === 'lunas' && s.totalDibayar === 1_500_000, `${s.status}/${s.statusBayar}/${s.totalDibayar}`)
  cek('pesan sistem "diterima" tercatat', s.pesan.some((m) => m.dari === 'sistem' && /diterima|lunas/i.test(m.isi)))

  const jumlahPesan = s.pesan.length
  r = await webhook(notif(orderId, 'settlement', 1_500_000))
  s = await status(p)
  cek('notifikasi ganda tidak menggandakan uang/pesan', s.totalDibayar === 1_500_000 && s.pesan.length === jumlahPesan)
  r = await webhook(notif(orderId, 'expire', 1_500_000))
  cek('uang yang sudah masuk tak diturunkan oleh notifikasi kedaluwarsa susulan', (await bacaTagihan(p.tagihan)).status === 'lunas')

  // ---------- D. kedaluwarsa ----------
  const q = await buatPesanan(900_000)
  r = await G('/transaksi/bayar', { nomor: q.d.nomor, t: q.d.token, tagihan: q.tagihan, metode: 'midtrans' })
  const oq = (await bacaTagihan(q.tagihan)).orderIdGateway
  transaksi.get(oq).status = 'expire'
  r = await webhook(notif(oq, 'expire', 900_000))
  cek('transaksi kedaluwarsa di Midtrans → tagihan kedaluwarsa', (await bacaTagihan(q.tagihan)).status === 'kedaluwarsa')

  // buat tagihan baru dari halaman pesanan setelah kedaluwarsa
  r = await G('/transaksi/tagih', { nomor: q.d.nomor, t: q.d.token })
  cek('pembeli bisa minta tagihan baru setelah kedaluwarsa', r.status === 200 && !!r.json?.tagihan, JSON.stringify(r.json)?.slice(0, 90))

  // ---------- E. sinkron saat pembeli kembali (webhook terlambat) ----------
  const w = await buatPesanan(700_000)
  await G('/transaksi/bayar', { nomor: w.d.nomor, t: w.d.token, tagihan: w.tagihan, metode: 'midtrans' })
  const ow = (await bacaTagihan(w.tagihan)).orderIdGateway
  transaksi.get(ow).status = 'settlement' // pembeli sudah bayar, tetapi webhook belum sampai
  s = await status(w)
  cek('polling biasa tidak membebani Midtrans (belum disinkronkan)', s.statusBayar !== 'lunas', `${s.status}/${s.statusBayar}`)
  const halaman = await fetch(`${B}/pesanan/${w.d.nomor}?t=${w.d.token}`)
  cek('halaman pesanan terbuka (200)', halaman.status === 200)
  s = await status(w)
  cek('membuka halaman pesanan → status disinkronkan dari Midtrans tanpa menunggu webhook', s.statusBayar === 'lunas' && s.status === 'deal', `${s.status}/${s.statusBayar}`)

  const x = await buatPesanan(600_000)
  await G('/transaksi/bayar', { nomor: x.d.nomor, t: x.d.token, tagihan: x.tagihan, metode: 'midtrans' })
  transaksi.get((await bacaTagihan(x.tagihan)).orderIdGateway).status = 'settlement'
  s = await fetch(`${B}/transaksi/status?nomor=${x.d.nomor}&t=${x.d.token}&sinkron=1`).then(j)
  cek('tombol "Saya sudah bayar" (sinkron=1) langsung memperbarui status', s.statusBayar === 'lunas', `${s.status}/${s.statusBayar}`)

  // ---------- F. tanpa kunci server → nonaktif ----------
  cek('Midtrans tiruan menolak kunci yang salah', (await fetchAsli(`http://localhost:${PORT}/v2/x/status`, { headers: { Authorization: 'Basic ' + Buffer.from('salah:').toString('base64') } })).status === 401)
} finally {
  tiruan.close()
}
console.log(gagal ? `\n${gagal} PEMERIKSAAN GAGAL` : '\nSEMUA LULUS')
process.exit(gagal ? 1 : 0)
