// Uji alur lengkap pesanan → persetujuan → pembayaran → percakapan lewat HTTP terhadap server yang SEDANG BERJALAN.
//   npm run dev          (terminal 1; butuh PEMBAYARAN_SIMULASI=true di .env)
//   npm run test:alur    (terminal 2)
// PERINGATAN: skrip ini membuat pesanan uji di database server tersebut. Jalankan terhadap database lokal/uji, jangan database live.
// Akun bisa diganti: TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD, TEST_BUYER_EMAIL, TEST_BUYER_PASSWORD, BASE.
const IP_UJI = `198.51.100.${1 + Math.floor(Math.random() * 250)}` // tiap putaran memakai "alamat" berbeda agar tidak terkena batas spam
const fetchAsli = globalThis.fetch
globalThis.fetch = (url, opsi = {}) => fetchAsli(url, { ...opsi, headers: { 'x-real-ip': IP_UJI, ...(opsi.headers ?? {}) } })
const B = process.env.BASE ?? 'http://localhost:3000'
let gagal = 0
const cek = (nama, ok, info = '') => {
  console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${nama}${info ? '  → ' + info : ''}`)
  if (!ok) gagal++
}
const j = async (res) => res.json().catch(() => null)

const masuk = async (email, password) => {
  const r = await fetch(`${B}/api/users/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
  const sc = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
  return { cookie: sc, ok: r.ok, user: (await j(r))?.user }
}
const api = (cookie) => async (path, opsi = {}) => {
  const r = await fetch(`${B}${path}`, { ...opsi, headers: { ...(opsi.headers ?? {}), ...(cookie ? { cookie } : {}), ...(opsi.body && typeof opsi.body === 'string' ? { 'Content-Type': 'application/json' } : {}) } })
  return { status: r.status, json: await j(r) }
}
const post = (f, path, body) => f(path, { method: 'POST', body: JSON.stringify(body) })

const admin = await masuk(process.env.TEST_ADMIN_EMAIL ?? 'admin@divisialumunium.test', process.env.TEST_ADMIN_PASSWORD ?? 'Admin12345!')
cek('login admin', admin.ok)
const A = api(admin.cookie)
const G = api(null)

const produk = (await G('/api/produk?limit=1&depth=0')).json.docs[0]
cek('ada produk', !!produk, produk?.nama)
const item = { produk: produk.id, konfigurasi: { lebar: 120, tinggi: 210, jumlah: 1 } }

const buatPesanan = async (extra = {}) => {
  const r = await post(G, '/api/penawaran', { items: [item], nama: 'Tamu Uji', email: 'tamu.uji@example.com', alamat: 'Ciledug', ...extra })
  return r
}

// ---------- 1. tamu memesan ----------
let r = await buatPesanan()
cek('tamu membuat permintaan', r.status === 201, r.status)
const doc = r.json.doc
const nomor = doc.nomor
const token = doc.token
cek('nomor & token terbit', /^PNW-/.test(nomor) && token.length >= 22)
cek('email tersimpan huruf kecil', doc.email === 'tamu.uji@example.com')

r = await post(G, '/api/penawaran', { items: [item], nama: 'Tanpa Email' })
cek('tanpa email ditolak', r.status >= 400, JSON.stringify(r.json?.errors?.[0]?.message ?? r.json?.errors?.[0]?.data?.errors?.[0]?.message))

// T-1: tamu tidak bisa menautkan ke akun orang lain
r = await buatPesanan({ pelanggan: 3 })
const t1 = (await A(`/api/penawaran/${r.json.doc.id}?depth=0`)).json
cek('T-1: tamu tak bisa isi pelanggan', !t1.pelanggan, `pelanggan=${t1.pelanggan}`)

// ---------- 2. akses ----------
r = await G(`/transaksi/status?nomor=${nomor}&t=${token}`)
cek('tamu dengan token boleh lihat pesanan', r.status === 200 && r.json.nomor === nomor)
cek('belum bisa disetujui (belum ada harga final)', r.json.bisaSetujui === false)
r = await G(`/transaksi/status?nomor=${nomor}&t=SALAH`)
cek('token salah → 404', r.status === 404)
r = await G(`/transaksi/status?nomor=${nomor}`)
cek('tanpa token → 404', r.status === 404)

// ---------- 3. admin menetapkan harga final ----------
r = await A(`/api/penawaran/${doc.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'dikirim' }) })
cek('status dikirim tanpa harga final ditolak', r.status >= 400)
r = await A(`/api/penawaran/${doc.id}`, { method: 'PATCH', body: JSON.stringify({ hargaFinal: 2000000, status: 'dikirim', jadwalSurvei: new Date(Date.now() + 86400000).toISOString() }) })
cek('admin set harga final + kirim penawaran', r.status === 200, r.status)
r = await G(`/transaksi/status?nomor=${nomor}&t=${token}`)
cek('pembeli bisa menyetujui', r.json.bisaSetujui === true && r.json.hargaFinal === 2000000)
cek('pesan sistem tercatat', r.json.pesan.some((m) => m.dari === 'sistem' && /Penawaran/.test(m.isi)))

// pembeli tak bisa ubah harga lewat API
const pel = await masuk(process.env.TEST_BUYER_EMAIL ?? 'pembeli@divisialumunium.test', process.env.TEST_BUYER_PASSWORD ?? 'Pembeli12345!')
const P = api(pel.cookie)
r = await P(`/api/penawaran/${doc.id}`, { method: 'PATCH', body: JSON.stringify({ hargaFinal: 1 }) })
cek('pembeli tak bisa PATCH penawaran', r.status === 403 || r.status === 401, r.status)

// ---------- 4. persetujuan + DP ----------
r = await post(G, '/transaksi/bayar', { nomor, t: token, tagihan: 'INV-X', metode: 'simulasi' })
cek('bayar sebelum setuju ditolak', r.status >= 400)
r = await fetch(`${B}/transaksi/setujui`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://jahat.example' }, body: JSON.stringify({ nomor, t: token, pilihan: 'dp' }) })
cek('CSRF: origin asing ditolak', r.status === 403)
r = await post(G, '/transaksi/setujui', { nomor, t: token, pilihan: 'dp' })
cek('pembeli menyetujui (DP)', r.status === 200, JSON.stringify(r.json))
const inv1 = r.json.tagihan
r = await post(G, '/transaksi/setujui', { nomor, t: token, pilihan: 'dp' })
cek('setuju dua kali ditolak', r.status >= 400)
r = await G(`/transaksi/status?nomor=${nomor}&t=${token}`)
const t1a = r.json.tagihan[0]
cek('tagihan DP = 50% harga final', t1a.jenis === 'dp' && t1a.jumlah === 1000000 && t1a.status === 'menunggu', JSON.stringify(t1a))
cek('harga final tak bisa diubah setelah disetujui', (await A(`/api/penawaran/${doc.id}`, { method: 'PATCH', body: JSON.stringify({ hargaFinal: 500000 }) })).status >= 400)

// ---------- 5. bayar (simulasi) ----------
r = await post(G, '/transaksi/bayar', { nomor, t: token, tagihan: inv1, metode: 'simulasi' })
cek('pilih simulasi', r.status === 200, JSON.stringify(r.json))
r = await post(G, '/transaksi/simulasi', { nomor, t: token, tagihan: inv1, hasil: 'berhasil' })
cek('simulasi berhasil', r.status === 200)
r = await G(`/transaksi/status?nomor=${nomor}&t=${token}`)
cek('DP lunas → status deal & total dibayar', r.json.status === 'deal' && r.json.totalDibayar === 1000000 && r.json.statusBayar === 'dp' && r.json.sisa === 1000000, JSON.stringify({ s: r.json.status, d: r.json.totalDibayar, sb: r.json.statusBayar, sisa: r.json.sisa }))
cek('pembeli tak bisa batalkan setelah bayar', (await post(G, '/transaksi/batal', { nomor, t: token })).status >= 400)

// ---------- 6. pelunasan ----------
r = await A(`/api/penawaran/${doc.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'selesai' }) })
cek('admin tandai selesai', r.status === 200)
r = await G(`/transaksi/status?nomor=${nomor}&t=${token}`)
const pel1 = r.json.tagihan.find((t) => t.jenis === 'pelunasan')
cek('tagihan pelunasan otomatis terbit', pel1 && pel1.jumlah === 1000000 && pel1.status === 'menunggu', JSON.stringify(pel1))
r = await post(G, '/transaksi/bayar', { nomor, t: token, tagihan: pel1.nomor, metode: 'simulasi' })
r = await post(G, '/transaksi/simulasi', { nomor, t: token, tagihan: pel1.nomor, hasil: 'berhasil' })
r = await G(`/transaksi/status?nomor=${nomor}&t=${token}`)
cek('pelunasan → LUNAS', r.json.statusBayar === 'lunas' && r.json.sisa === 0 && r.json.totalDibayar === 2000000, JSON.stringify({ sb: r.json.statusBayar, sisa: r.json.sisa }))
cek('tak ada tagihan lagi bila lunas', (await post(G, '/transaksi/tagih', { nomor, t: token })).status >= 400)

// ---------- 7. transfer manual + bukti ----------
r = await buatPesanan({ nama: 'Pembeli Transfer', email: 'transfer@example.com' })
const d2 = r.json.doc
await A(`/api/penawaran/${d2.id}`, { method: 'PATCH', body: JSON.stringify({ hargaFinal: 3000000, status: 'dikirim' }) })
r = await post(G, '/transaksi/setujui', { nomor: d2.nomor, t: d2.token, pilihan: 'lunas' })
cek('setuju bayar lunas', r.status === 200, JSON.stringify(r.json))
const inv2 = r.json.tagihan
r = await post(G, '/transaksi/bayar', { nomor: d2.nomor, t: d2.token, tagihan: inv2, metode: 'transfer' })
cek('pilih transfer manual', r.status === 200, JSON.stringify(r.json))
// bukti: file palsu (teks) ditolak, PNG asli diterima
const kirimBukti = async (bytes, nama = 'bukti.png', tipe = 'image/png') => {
  const f = new FormData()
  f.set('nomor', d2.nomor); f.set('t', d2.token); f.set('tagihan', inv2); f.set('catatan', 'transfer dari BCA')
  f.set('file', new File([bytes], nama, { type: tipe }))
  const res = await fetch(`${B}/transaksi/bukti`, { method: 'POST', body: f })
  return { status: res.status, json: await j(res) }
}
r = await kirimBukti(Buffer.from('<?php echo 1; ?>'), 'bukti.png', 'image/png')
cek('file palsu (bukan gambar) ditolak', r.status === 400, r.json?.pesan)
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64')
r = await kirimBukti(png)
cek('bukti PNG asli diterima', r.status === 200, JSON.stringify(r.json))
r = await G(`/transaksi/status?nomor=${d2.nomor}&t=${d2.token}`)
cek('status tagihan = verifikasi', r.json.tagihan[0].status === 'verifikasi')
// admin menolak dulu
let invAdm = (await A(`/api/pembayaran?where[nomor][equals]=${inv2}&depth=0`)).json.docs[0]
r = await A(`/api/pembayaran/${invAdm.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'ditolak' }) })
cek('tolak tanpa alasan ditolak sistem', r.status >= 400)
r = await A(`/api/pembayaran/${invAdm.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'ditolak', alasanTolak: 'Nominal kurang' }) })
cek('admin tolak dengan alasan', r.status === 200)
r = await G(`/transaksi/status?nomor=${d2.nomor}&t=${d2.token}`)
cek('pembeli melihat alasan penolakan', r.json.tagihan[0].status === 'ditolak' && r.json.tagihan[0].alasanTolak === 'Nominal kurang')
r = await kirimBukti(png)
cek('unggah ulang bukti', r.status === 200)
r = await A(`/api/pembayaran/${invAdm.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'lunas' }) })
cek('admin terima → lunas', r.status === 200)
r = await G(`/transaksi/status?nomor=${d2.nomor}&t=${d2.token}`)
cek('pesanan lunas & deal', r.json.statusBayar === 'lunas' && r.json.status === 'deal', JSON.stringify({ sb: r.json.statusBayar, s: r.json.status }))
// bukti bersifat privat
const bukti = (await A(`/api/pembayaran/${invAdm.id}?depth=1`)).json.bukti
cek('admin bisa melihat bukti', !!bukti?.url, bukti?.url)
r = await fetch(`${B}${bukti.url}`)
cek('bukti TIDAK bisa dibuka publik', r.status === 401 || r.status === 403 || r.status === 404, r.status)
r = await fetch(`${B}${bukti.url}`, { headers: { cookie: admin.cookie } })
cek('bukti bisa dibuka admin', r.status === 200)
r = await fetch(`${B}/bukti-bayar/${bukti.filename}`)
cek('bukti tidak tersaji sebagai file statis', r.status === 404)
r = await G(`/api/pembayaran`)
cek('tamu tak bisa baca daftar pembayaran', r.status === 403 || r.status === 401)

// ---------- 8. percakapan ----------
r = await post(G, '/transaksi/pesan', { nomor: d2.nomor, t: d2.token, isi: 'Kapan mulai dikerjakan?' })
cek('pembeli kirim pesan', r.status === 200)
r = await post(A, '/transaksi/pesan', { nomor: d2.nomor, t: d2.token, isi: 'Besok kami mulai produksi.' })
cek('admin balas pesan', r.status === 200)
r = await G(`/transaksi/status?nomor=${d2.nomor}&t=${d2.token}`)
cek('percakapan berurutan', r.json.pesan.filter((m) => m.dari !== 'sistem').map((m) => m.dari).join() === 'pembeli,staf')
cek('ada 1 pesan belum dibaca pembeli', r.json.belumDibaca === 1)
r = await G(`/transaksi/status?nomor=${d2.nomor}&t=${d2.token}&baca=1`)
r = await G(`/transaksi/status?nomor=${d2.nomor}&t=${d2.token}`)
cek('setelah dibaca → 0', r.json.belumDibaca === 0)

// ---------- 9. pembeli login hanya lihat miliknya ----------
r = await P(`/api/penawaran?limit=50&depth=0`)
cek('pembeli (login) tidak melihat pesanan tamu', r.json.docs.every((d) => d.pelanggan === pel.user.id || d.pelanggan?.id === pel.user.id))
r = await P(`/transaksi/status?nomor=${d2.nomor}`)
cek('pembeli login tak bisa buka pesanan orang lain tanpa token', r.status === 404)

// ---------- 10. pembatalan ----------
r = await buatPesanan({ nama: 'Batal', email: 'batal@example.com' })
const d3 = r.json.doc
r = await post(G, '/transaksi/batal', { nomor: d3.nomor, t: d3.token, alasan: 'berubah pikiran' })
cek('pembeli batalkan sebelum bayar', r.status === 200)
r = await G(`/transaksi/status?nomor=${d3.nomor}&t=${d3.token}`)
cek('status batal', r.json.status === 'batal')

// ---------- 11. lacak & kontak ----------
r = await post(G, '/transaksi/lacak', { nomor, email: 'salah@example.com' })
cek('lacak dengan email salah ditolak', r.status === 404)
r = await post(G, '/transaksi/lacak', { nomor, email: 'TAMU.uji@example.com' })
cek('lacak dengan nomor+email benar', r.status === 200 && r.json.url.includes(token), r.json?.url)
r = await post(G, '/transaksi/kontak', { nama: 'Pengunjung', email: 'p@example.com', isi: 'Apakah bisa kirim ke Bekasi?' })
cek('kirim pertanyaan umum', r.status === 200)
r = await A('/api/pesan-umum?limit=1&sort=-createdAt')
cek('admin melihat pertanyaan', r.json.docs[0]?.nama === 'Pengunjung')

// ---------- 12. webhook Midtrans & simulasi ----------
r = await post(G, '/transaksi/midtrans', { order_id: 'x', status_code: '200', gross_amount: '1.00', signature_key: 'x' })
cek('webhook Midtrans nonaktif tanpa kunci', r.status === 404)

console.log(`\n${gagal === 0 ? 'SEMUA LULUS' : gagal + ' GAGAL'}`)
process.exit(gagal ? 1 : 0)
