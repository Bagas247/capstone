// Uji "asap" untuk server PRODUKSI (npm run build → npm start) di atas database kosong yang baru di-seed.
// Memastikan hal-hal yang hanya berlaku di produksi: simulasi mati, HSTS, data terkunci untuk tamu,
// peran tidak bisa dinaikkan sendiri, dan alur transfer manual end-to-end.
//
//   $env:DATABASE_URL='file:./uji-prod.db'; npm run build
//   $env:DATABASE_URL='file:./uji-prod.db'; $env:NODE_ENV='production'
//   $env:ADMIN_EMAIL='pemilik@uji.test'; $env:ADMIN_PASSWORD='SandiUjiPemilik-2026'; npm run seed
//   $env:DATABASE_URL='file:./uji-prod.db'; npm start
//   $env:TEST_OWNER_EMAIL='pemilik@uji.test'; $env:TEST_OWNER_PASSWORD='SandiUjiPemilik-2026'; npm run test:produksi
const B = process.env.BASE ?? 'http://localhost:3000'
const OWNER = { email: process.env.TEST_OWNER_EMAIL ?? 'pemilik@uji.test', password: process.env.TEST_OWNER_PASSWORD ?? 'SandiUjiPemilik-2026' }
const IP_UJI = `198.51.100.${1 + Math.floor(Math.random() * 250)}`
const fetchAsli = globalThis.fetch
globalThis.fetch = (url, opsi = {}) => fetchAsli(url, { ...opsi, headers: { 'x-real-ip': IP_UJI, ...(opsi.headers ?? {}) } })

let gagal = 0
const cek = (nama, ok, info = '') => {
  console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${nama}${info !== '' ? '  → ' + info : ''}`)
  if (!ok) gagal++
}
const j = (r) => r.json().catch(() => null)
const masuk = async (akun) => {
  const r = await fetch(`${B}/api/users/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(akun) })
  return { ok: r.ok, cookie: r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; '), setCookie: r.headers.getSetCookie().join(' | ') }
}
const api = (cookie) => (path, o = {}) =>
  fetch(`${B}${path}`, { ...o, headers: { ...(o.body && typeof o.body === 'string' ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...(o.headers ?? {}) } }).then(async (r) => ({ status: r.status, json: await j(r), headers: r.headers }))
const kirim = (f, path, body, m = 'POST') => f(path, { method: m, body: JSON.stringify(body) })

// ---------- lingkungan ----------
const beranda = await fetchAsli(`${B}/`, { headers: { 'x-real-ip': IP_UJI } })
cek('beranda 200', beranda.status === 200)
cek('HSTS aktif di produksi (T-3)', /max-age=31536000/.test(beranda.headers.get('strict-transport-security') ?? ''), beranda.headers.get('strict-transport-security'))
cek('header X-Content-Type-Options + X-Frame-Options', beranda.headers.get('x-content-type-options') === 'nosniff' && !!beranda.headers.get('x-frame-options'))
cek('X-Powered-By disembunyikan', !beranda.headers.get('x-powered-by'))

const pemilik = await masuk(OWNER)
cek('login pemilik (developer)', pemilik.ok)
cek('cookie login HttpOnly', /HttpOnly/i.test(pemilik.setCookie), pemilik.setCookie.slice(0, 80))
const P = api(pemilik.cookie)
const T = api(null)

// ---------- data terkunci untuk tamu ----------
for (const k of ['users', 'penawaran', 'pembayaran', 'pesan', 'pesan-umum', 'bukti-bayar']) {
  const r = await T(`/api/${k}?limit=1`)
  cek(`tamu tidak bisa membaca /api/${k}`, r.status === 401 || r.status === 403 || (r.status === 200 && (r.json?.docs?.length ?? 0) === 0), String(r.status))
}
cek('pengaturan pembayaran tertutup untuk tamu', [401, 403].includes((await T('/api/globals/pengaturan-bayar')).status))
cek('katalog produk terbuka untuk tamu', (await T('/api/produk?limit=1')).json?.docs?.length === 1)

// ---------- peran tidak bisa dinaikkan ----------
const regis = await kirim(T, '/api/users', { name: 'Penyusup', email: 'penyusup@example.com', password: 'Penyusup12345!', roles: ['developer'] })
const penyusup = await masuk({ email: 'penyusup@example.com', password: 'Penyusup12345!' })
const cekDiri = penyusup.ok ? (await api(penyusup.cookie)('/api/users/me')).json?.user : null
cek('daftar sendiri tidak bisa menjadi developer/admin', !cekDiri || (cekDiri.roles ?? []).every((x) => x === 'customer'), `status ${regis.status}, roles=${JSON.stringify(cekDiri?.roles)}`)
if (penyusup.ok) {
  const naik = await kirim(api(penyusup.cookie), `/api/users/${cekDiri.id}`, { roles: ['developer'] }, 'PATCH')
  const lagi = (await api(penyusup.cookie)('/api/users/me')).json?.user
  cek('pembeli tidak bisa menaikkan perannya lewat PATCH', (lagi?.roles ?? []).every((x) => x === 'customer'), `status ${naik.status}`)
}

// ---------- pengaturan pembayaran oleh pemilik ----------
let r = await kirim(P, '/api/globals/pengaturan-bayar', { persenDp: 50, batasBayarJam: 48, rekening: [{ bank: 'BANK UJI', nomor: '1234567890', atasNama: 'PT Uji Coba' }] })
cek('pemilik mengisi rekening di pengaturan pembayaran', r.status === 200, String(r.status))

// ---------- akun admin/staf dibuat pemilik ----------
r = await kirim(P, '/api/users', { name: 'Staf Toko', email: 'staf@uji.test', password: 'StafToko12345!', roles: ['admin'] })
cek('pemilik membuat akun admin', r.status === 201, String(r.status))
const staf = await masuk({ email: 'staf@uji.test', password: 'StafToko12345!' })
cek('admin bisa login', staf.ok)
const S = api(staf.cookie)
// Payload membuang field yang tidak boleh diisi (bukan menolak), jadi yang diperiksa adalah peran hasilnya.
const coba = await kirim(S, '/api/users', { name: 'X', email: 'x@uji.test', password: 'XxXxXxXx12345!', roles: ['developer'] })
cek('admin tidak bisa membuat akun developer', coba.status >= 400 || (coba.json?.doc?.roles ?? []).every((x) => x === 'customer'), `status ${coba.status}, roles=${JSON.stringify(coba.json?.doc?.roles)}`)

// ---------- alur pesanan di produksi ----------
const produk = (await T('/api/produk?limit=1&depth=0')).json.docs[0]
const buat = await kirim(T, '/api/penawaran', { items: [{ produk: produk.id, konfigurasi: { lebar: 120, tinggi: 210, jumlah: 1 } }], nama: 'Pembeli Produksi', email: 'pembeli.prod@example.com', alamat: 'Ciledug' })
cek('tamu membuat permintaan penawaran', buat.status === 201, String(buat.status))
const d = buat.json.doc
r = await kirim(S, `/api/penawaran/${d.id}`, { hargaFinal: 2_400_000, status: 'dikirim' }, 'PATCH')
cek('admin menetapkan harga final & mengirim penawaran', r.status === 200)
const st = (await T(`/transaksi/status?nomor=${d.nomor}&t=${d.token}`)).json
cek('simulasi MATI di produksi walau PEMBAYARAN_SIMULASI=true di .env', st.pengaturan.simulasi === false)
cek('transfer tersedia setelah rekening diisi, online mati tanpa kunci Midtrans', st.pengaturan.rekening.length === 1 && st.pengaturan.online === false)

r = await kirim(T, '/transaksi/setujui', { nomor: d.nomor, t: d.token, pilihan: 'dp' })
const tagihan = r.json.tagihan
cek('pembeli menyetujui → tagihan DP terbit', r.status === 200 && !!tagihan, tagihan)
r = await kirim(T, '/transaksi/bayar', { nomor: d.nomor, t: d.token, tagihan, metode: 'simulasi' })
cek('memilih simulasi ditolak di produksi', r.status >= 400, r.json?.pesan)
r = await kirim(T, '/transaksi/simulasi', { nomor: d.nomor, t: d.token, tagihan, hasil: 'berhasil' })
cek('endpoint simulasi ditolak di produksi', r.status >= 400, r.json?.pesan)
const tg = (await S(`/api/pembayaran?where[nomor][equals]=${tagihan}&depth=0`)).json.docs[0]
cek('tagihan tetap menunggu (tidak ada yang bisa melunasi tanpa uang)', tg.status === 'menunggu')
r = await kirim(T, '/transaksi/midtrans', { order_id: 'x' })
cek('webhook Midtrans nonaktif tanpa kunci (404)', r.status === 404)

r = await kirim(T, '/transaksi/bayar', { nomor: d.nomor, t: d.token, tagihan, metode: 'transfer' })
cek('memilih transfer manual', r.status === 200)
const f = new FormData()
f.set('nomor', d.nomor); f.set('t', d.token); f.set('tagihan', tagihan)
f.set('file', new File([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64')], 'bukti.png', { type: 'image/png' }))
const up = await fetch(`${B}/transaksi/bukti`, { method: 'POST', body: f })
cek('unggah bukti transfer', up.status === 200, String(up.status))
const tg2 = (await S(`/api/pembayaran?where[nomor][equals]=${tagihan}&depth=0`)).json.docs[0]
cek('status → menunggu verifikasi admin', tg2.status === 'verifikasi')
const buktiId = typeof tg2.bukti === 'object' ? tg2.bukti.id : tg2.bukti
const file = (await S(`/api/bukti-bayar/${buktiId}?depth=0`)).json
const fileTamu = await fetchAsli(`${B}/api/bukti-bayar/file/${file.filename}`, { headers: { 'x-real-ip': IP_UJI } })
const fileStaf = await fetchAsli(`${B}/api/bukti-bayar/file/${file.filename}`, { headers: { cookie: staf.cookie, 'x-real-ip': IP_UJI } })
cek('bukti transfer privat: tamu ditolak, staf boleh', fileTamu.status >= 400 && fileStaf.status === 200, `${fileTamu.status}/${fileStaf.status}`)

r = await kirim(S, `/api/pembayaran/${tg2.id}`, { status: 'lunas' }, 'PATCH')
cek('admin memverifikasi → lunas', r.status === 200, String(r.status))
const akhir = (await T(`/transaksi/status?nomor=${d.nomor}&t=${d.token}`)).json
cek('pesanan otomatis deal, DP tercatat', akhir.status === 'deal' && akhir.statusBayar === 'dp' && akhir.totalDibayar === 1_200_000, `${akhir.status}/${akhir.statusBayar}/${akhir.totalDibayar}`)
cek('sisa pembayaran benar (Rp1.200.000)', akhir.sisa === 1_200_000)

// ---------- penutup ----------
cek('GraphQL playground tertutup di produksi', (await T('/api/graphql-playground')).status === 404)
console.log(gagal ? `\n${gagal} PEMERIKSAAN GAGAL` : '\nSEMUA LULUS')
process.exit(gagal ? 1 : 0)
