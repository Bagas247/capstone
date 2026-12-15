// Uji alur "lupa sandi" lewat email. Tanpa SMTP, isi email dicetak ke log server, jadi skrip ini membaca log tersebut.
//   $env:LOG_SERVER="$env:TEMP\dev.out"; npm run test:lupa-sandi
// Memakai akun pembeli uji (TEST_BUYER_EMAIL / TEST_BUYER_PASSWORD) dan mengembalikan sandinya seperti semula di akhir.
import fs from 'node:fs'

const B = process.env.BASE ?? 'http://localhost:3000'
const LOG = process.env.LOG_SERVER
const EMAIL = process.env.TEST_BUYER_EMAIL ?? 'pembeli@divisialumunium.test'
const SANDI = process.env.TEST_BUYER_PASSWORD ?? 'Pembeli12345!'
const SANDI_BARU = 'SandiBaru-Uji-9876'
const IP = `198.51.100.${1 + Math.floor(Math.random() * 250)}`
const h = { 'Content-Type': 'application/json', 'x-real-ip': IP }
let gagal = 0
const cek = (n, ok, i = '') => { console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${n}${i ? '  → ' + i : ''}`); if (!ok) gagal++ }
const login = async (password) => (await fetch(`${B}/api/users/login`, { method: 'POST', headers: h, body: JSON.stringify({ email: EMAIL, password }) })).ok

if (!LOG || !fs.existsSync(LOG)) { console.log('Set LOG_SERVER ke berkas log server (stdout) agar tautan email bisa dibaca.'); process.exit(2) }
const sebelum = fs.readFileSync(LOG, 'utf8').length

let r = await fetch(`${B}/transaksi/lupa-sandi`, { method: 'POST', headers: h, body: JSON.stringify({ email: EMAIL }) })
cek('permintaan lupa sandi diterima', r.ok, String(r.status))
const bukanAkun = await fetch(`${B}/transaksi/lupa-sandi`, { method: 'POST', headers: h, body: JSON.stringify({ email: 'tidak.ada@example.com' }) })
cek('email tak terdaftar dijawab sama (tidak membocorkan akun)', bukanAkun.status === r.status)

await new Promise((s) => setTimeout(s, 1500))
const baru = fs.readFileSync(LOG, 'utf8').slice(sebelum)
const m = baru.match(/atur-sandi\?token=([A-Za-z0-9%._-]+)/)
cek('email berisi tautan /atur-sandi?token=…', !!m)
cek('email reset hanya untuk akun yang benar', baru.includes(`Kepada: ${EMAIL}`) && !/tidak\.ada@example\.com/.test(baru))
if (m) {
  const token = decodeURIComponent(m[1])
  const gantiSalah = await fetch(`${B}/api/users/reset-password`, { method: 'POST', headers: h, body: JSON.stringify({ token: 'palsu', password: SANDI_BARU }) })
  cek('token palsu ditolak', gantiSalah.status >= 400)
  const ganti = await fetch(`${B}/api/users/reset-password`, { method: 'POST', headers: h, body: JSON.stringify({ token, password: SANDI_BARU }) })
  cek('sandi diganti dengan token dari email', ganti.ok, String(ganti.status))
  cek('login dengan sandi baru berhasil', await login(SANDI_BARU))
  cek('sandi lama tidak berlaku lagi', !(await login(SANDI)))
  const pakaiLagi = await fetch(`${B}/api/users/reset-password`, { method: 'POST', headers: h, body: JSON.stringify({ token, password: 'LainLagi-12345' }) })
  cek('token sekali pakai (tidak bisa dipakai ulang)', pakaiLagi.status >= 400)

  // kembalikan sandi seperti semula lewat alur yang sama. Payload sengaja mengabaikan permintaan ulang dalam 15 detik
  // (anti-spam email), jadi tunggu dulu.
  await new Promise((s) => setTimeout(s, 16_000))
  await fetch(`${B}/transaksi/lupa-sandi`, { method: 'POST', headers: { ...h, 'x-real-ip': `198.51.100.${1 + Math.floor(Math.random() * 250)}` }, body: JSON.stringify({ email: EMAIL }) })
  await new Promise((s) => setTimeout(s, 1500))
  const t2 = [...fs.readFileSync(LOG, 'utf8').matchAll(/atur-sandi\?token=([A-Za-z0-9%._-]+)/g)].pop()?.[1]
  if (t2) await fetch(`${B}/api/users/reset-password`, { method: 'POST', headers: h, body: JSON.stringify({ token: decodeURIComponent(t2), password: SANDI }) })
  cek('sandi dikembalikan seperti semula', await login(SANDI))
}
console.log(gagal ? `\n${gagal} PEMERIKSAAN GAGAL` : '\nSEMUA LULUS')
process.exit(gagal ? 1 : 0)
