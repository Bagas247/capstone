import { expect, test, type APIRequestContext } from '@playwright/test'

// Uji di browser asli: pembeli menyetujui penawaran, membayar DP (simulasi), lalu berkirim pesan.
// Syarat: server berjalan di BASE (default http://localhost:3000) dengan PEMBAYARAN_SIMULASI=true.
// Pesanan dibuat lewat akun admin (tidak terkena batas spam) dan menetap di database uji.

const BASE = process.env.BASE ?? 'http://localhost:3000'
const ADMIN = { email: process.env.TEST_ADMIN_EMAIL ?? 'admin@divisialumunium.test', password: process.env.TEST_ADMIN_PASSWORD ?? 'Admin12345!' }

const siapkanPesanan = async (request: APIRequestContext) => {
  const login = await request.post(`${BASE}/api/users/login`, { data: ADMIN })
  expect(login.ok()).toBeTruthy()
  const produk = (await (await request.get(`${BASE}/api/produk?limit=1&depth=0`)).json()).docs[0]
  const dibuat = await request.post(`${BASE}/api/penawaran`, {
    data: { items: [{ produk: produk.id, konfigurasi: { lebar: 120, tinggi: 210, jumlah: 1 } }], nama: 'Pembeli Playwright', email: 'playwright@example.com', alamat: 'Ciledug' },
  })
  const doc = (await dibuat.json()).doc
  const ubah = await request.patch(`${BASE}/api/penawaran/${doc.id}`, { data: { hargaFinal: 2_000_000, status: 'dikirim' } })
  expect(ubah.ok()).toBeTruthy()
  return doc as { nomor: string; token: string }
}

test('pembeli menyetujui penawaran, membayar DP, dan bertanya ke tim', async ({ page, request }) => {
  const p = await siapkanPesanan(request)
  await page.goto(`${BASE}/pesanan/${p.nomor}?t=${p.token}`)

  await expect(page.getByRole('heading', { name: 'Penawaran siap disetujui' })).toBeVisible()
  await expect(page.getByText('Rp 2.000.000').first()).toBeVisible()
  await expect(page.getByText(/DP 50% dulu/)).toBeVisible()

  await page.getByRole('button', { name: /Setujui & lanjut ke pembayaran/ }).click()
  await expect(page.getByRole('heading', { name: /Bayar uang muka \(DP\)/ })).toBeVisible()
  await expect(page.getByText('Rp 1.000.000').first()).toBeVisible()

  await page.getByRole('button', { name: 'Simulasi (uji coba)' }).click()
  await page.getByRole('button', { name: 'Simulasikan pembayaran berhasil' }).click()

  await expect(page.getByText('DP terbayar')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Sisa pembayaran' })).toBeVisible()
  await expect(page.getByText('Lunas').first()).toBeVisible() // tagihan DP di riwayat

  await page.getByLabel('Tulis pesan').fill('Kapan produksi dimulai?')
  await page.getByRole('button', { name: 'Kirim pesan' }).click()
  await expect(page.getByRole('log').getByText('Kapan produksi dimulai?')).toBeVisible()
})

test('halaman pesanan menolak token yang salah', async ({ page, request }) => {
  const p = await siapkanPesanan(request)
  const res = await page.goto(`${BASE}/pesanan/${p.nomor}?t=token-salah`)
  expect(res?.status()).toBe(404)
})

test('lacak pesanan tanpa akun memakai nomor + email', async ({ page, request }) => {
  const p = await siapkanPesanan(request)
  await page.goto(`${BASE}/lacak`)
  await page.getByLabel('Nomor pesanan').fill(p.nomor)
  await page.getByLabel('Email saat memesan').fill('playwright@example.com')
  await page.getByRole('button', { name: 'Lacak pesanan' }).click()
  await expect(page).toHaveURL(new RegExp(`/pesanan/${p.nomor}`))
  await expect(page.getByRole('heading', { name: p.nomor })).toBeVisible()
})
