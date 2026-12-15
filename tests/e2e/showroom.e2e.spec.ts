import { expect, test } from '@playwright/test'

const BASE = process.env.BASE_URL ?? 'http://localhost:3000'

// Regresi: kolom grid 1fr tidak boleh dipaksa melebar oleh kanvas 3D sehingga panel opsi
// terdorong keluar layar di desktop (ditemukan saat persiapan demo P14, 14 Des 2026).
test('panel opsi produk tampil penuh di dalam layar desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 820 })
  await page.goto(`${BASE}/showroom`, { waitUntil: 'networkidle' })
  await page.locator('nav[aria-label="Pilih produk"]').getByText('Pintu Kaca', { exact: true }).click()
  const tombol = page.getByRole('button', { name: 'Tambah ke daftar pesanan' })
  await expect(tombol).toBeVisible()
  const kotak = await tombol.boundingBox()
  expect(kotak).not.toBeNull()
  expect(kotak!.x).toBeGreaterThanOrEqual(0)
  expect(kotak!.x + kotak!.width).toBeLessThanOrEqual(1366)
})

test('panel opsi produk tampil di layar ponsel', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/showroom`, { waitUntil: 'networkidle' })
  await page.locator('nav[aria-label="Pilih produk"]').getByText('Pintu Kaca', { exact: true }).click()
  const tombol = page.getByRole('button', { name: 'Tambah ke daftar pesanan' })
  await expect(tombol).toBeVisible()
  const kotak = await tombol.boundingBox()
  expect(kotak!.x + kotak!.width).toBeLessThanOrEqual(390)
})
