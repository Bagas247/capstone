// @vitest-environment node
import { afterEach, describe, expect, test, vi } from 'vitest'

import { bolehLewat, ipDari } from '@/lib/batas'
import { petaStatusMidtrans, signatureMidtrans, signatureSah } from '@/lib/midtrans'
import { asalSah } from '@/lib/rute'

const req = (headers: Record<string, string>) => new Request('http://situs.test/transaksi/bayar', { method: 'POST', headers })

describe('UJ-M: notifikasi Midtrans', () => {
  const kunci = 'SB-Mid-server-uji'
  const n = { order_id: 'INV-261103-ABCDEF~k1', status_code: '200', gross_amount: '1000000.00' }

  afterEach(() => vi.unstubAllEnvs())

  test('UJ-M01 tanda tangan SHA512 yang benar diterima', () => {
    const sig = signatureMidtrans(n, kunci)
    expect(sig).toMatch(/^[0-9a-f]{128}$/)
    expect(signatureSah({ ...n, signature_key: sig }, kunci)).toBe(true)
  })

  test('UJ-M02 tanda tangan palsu atau data diubah ditolak', () => {
    const sig = signatureMidtrans(n, kunci)
    expect(signatureSah({ ...n, signature_key: 'x'.repeat(128) }, kunci)).toBe(false)
    expect(signatureSah({ ...n, gross_amount: '1.00', signature_key: sig }, kunci)).toBe(false)
    expect(signatureSah({ ...n, order_id: 'lain', signature_key: sig }, kunci)).toBe(false)
    expect(signatureSah({ ...n }, kunci)).toBe(false) // tanpa signature
    expect(signatureSah({ ...n, signature_key: sig }, '')).toBe(false) // server key kosong
  })

  test('UJ-M03 pemetaan status Midtrans → status tagihan', () => {
    expect(petaStatusMidtrans({ transaction_status: 'settlement' })).toBe('lunas')
    expect(petaStatusMidtrans({ transaction_status: 'capture', fraud_status: 'accept' })).toBe('lunas')
    expect(petaStatusMidtrans({ transaction_status: 'capture', fraud_status: 'challenge' })).toBe('menunggu')
    expect(petaStatusMidtrans({ transaction_status: 'pending' })).toBe('menunggu')
    expect(petaStatusMidtrans({ transaction_status: 'expire' })).toBe('kedaluwarsa')
    expect(petaStatusMidtrans({ transaction_status: 'deny' })).toBe('gagal')
    expect(petaStatusMidtrans({ transaction_status: 'cancel' })).toBe('gagal')
    expect(petaStatusMidtrans({ transaction_status: 'refund' })).toBe('batal')
    expect(petaStatusMidtrans({ transaction_status: 'sesuatu-yang-aneh' })).toBe('gagal')
  })
})

describe('UJ-K (lanjutan): alamat klien (temuan T-2) dan perlindungan CSRF', () => {
  test('UJ-K04 X-Real-IP dari proxy diutamakan dan X-Forwarded-For palsu diabaikan', () => {
    const h = new Headers({ 'x-real-ip': '203.0.113.9', 'x-forwarded-for': '6.6.6.6, 7.7.7.7' })
    expect(ipDari(h)).toBe('203.0.113.9')
  })

  test('UJ-K05 tanpa X-Real-IP dipakai entri X-Forwarded-For paling kanan (tambahan proxy, bukan klien)', () => {
    expect(ipDari(new Headers({ 'x-forwarded-for': '6.6.6.6, 198.51.100.4' }))).toBe('198.51.100.4')
    expect(ipDari(new Headers())).toBe('lokal')
    expect(ipDari(null)).toBe('lokal')
  })

  test('UJ-K06 pemalsuan header tidak membuat batas laju bisa dihindari', () => {
    const kunci = `uji-t2-${Date.now()}`
    const hasil = Array.from({ length: 4 }, () => bolehLewat(`${kunci}:${ipDari(new Headers({ 'x-real-ip': '203.0.113.9', 'x-forwarded-for': `1.1.1.${Math.random()}` }))}`, 3, 60_000))
    expect(hasil).toEqual([true, true, true, false])
  })

  test('UJ-C01 asalSah: situs sendiri lolos, situs lain / "null" ditolak', () => {
    expect(asalSah(req({ host: 'situs.test', origin: 'http://situs.test' }))).toBe(true)
    expect(asalSah(req({ host: 'situs.test', origin: 'https://jahat.example' }))).toBe(false)
    expect(asalSah(req({ host: 'situs.test', origin: 'null' }))).toBe(false)
    expect(asalSah(req({ host: 'situs.test', origin: 'bukan-url' }))).toBe(false)
  })

  test('UJ-C02 asalSah: tanpa Origin hanya lolos bila bukan lintas-situs', () => {
    expect(asalSah(req({ host: 'situs.test' }))).toBe(true)
    expect(asalSah(req({ host: 'situs.test', 'sec-fetch-site': 'same-origin' }))).toBe(true)
    expect(asalSah(req({ host: 'situs.test', 'sec-fetch-site': 'cross-site' }))).toBe(false)
  })
})
