// @vitest-environment node
import { describe, expect, test } from 'vitest'

import {
  bolehBatalPembeli,
  bolehSetujui,
  hitungDp,
  jumlahTagihan,
  persenDpAman,
  ringkasBayar,
  sisaTagihan,
  sudahLewat,
  tenggatDari,
} from '@/lib/bayar'
import { nomorInvoice, samaAman } from '@/lib/rahasia'

describe('UJ-P: aturan pembayaran (lib/bayar.ts)', () => {
  test('UJ-P01 DP 50% dari harga final dibulatkan ke rupiah', () => {
    expect(hitungDp(2_000_000, 50)).toBe(1_000_000)
    expect(hitungDp(3_333_333, 50)).toBe(1_666_667)
  })

  test('UJ-P02 persen DP dijepit ke 10–100 dan nilai aneh memakai cadangan', () => {
    expect(persenDpAman(1)).toBe(10)
    expect(persenDpAman(500)).toBe(100)
    expect(persenDpAman(undefined)).toBe(50)
    expect(persenDpAman('abc')).toBe(50)
    expect(persenDpAman(null)).toBe(50)
    expect(persenDpAman(33.4)).toBe(33)
  })

  test('UJ-P03 DP 100% sama dengan bayar penuh dan tidak pernah melebihi harga', () => {
    expect(hitungDp(1_000_000, 100)).toBe(1_000_000)
    expect(hitungDp(1_000_000, 100)).toBeLessThanOrEqual(1_000_000)
  })

  test('UJ-P04 sisa tagihan tidak pernah negatif', () => {
    expect(sisaTagihan(2_000_000, 500_000)).toBe(1_500_000)
    expect(sisaTagihan(2_000_000, 2_500_000)).toBe(0)
    expect(sisaTagihan(0, 0)).toBe(0)
    expect(sisaTagihan(Number.NaN, 10)).toBe(0)
  })

  test('UJ-P05 ringkasan status bayar: belum / dp / lunas', () => {
    expect(ringkasBayar(2_000_000, 0)).toBe('belum')
    expect(ringkasBayar(2_000_000, 1_000_000)).toBe('dp')
    expect(ringkasBayar(2_000_000, 2_000_000)).toBe('lunas')
    expect(ringkasBayar(2_000_000, 2_100_000)).toBe('lunas') // kelebihan tetap dianggap lunas
    expect(ringkasBayar(0, 100)).toBe('dp') // tanpa harga final tidak boleh dianggap lunas
  })

  test('UJ-P06 jumlah tagihan per jenis: DP, pelunasan, bayar penuh', () => {
    expect(jumlahTagihan('dp', 2_000_000, 0, 50)).toBe(1_000_000)
    expect(jumlahTagihan('lunas', 2_000_000, 0, 50)).toBe(2_000_000)
    expect(jumlahTagihan('pelunasan', 2_000_000, 1_000_000, 50)).toBe(1_000_000)
    expect(jumlahTagihan('pelunasan', 2_000_000, 2_000_000, 50)).toBe(0)
    // DP tidak boleh melebihi sisa
    expect(jumlahTagihan('dp', 1_000_000, 900_000, 50)).toBe(100_000)
  })

  test('UJ-P07 hanya penawaran berstatus "dikirim", berharga final, dan belum disetujui yang bisa disetujui', () => {
    expect(bolehSetujui({ status: 'dikirim', hargaFinal: 1000 })).toBe(true)
    expect(bolehSetujui({ status: 'dikirim', hargaFinal: 0 })).toBe(false)
    expect(bolehSetujui({ status: 'baru', hargaFinal: 1000 })).toBe(false)
    expect(bolehSetujui({ status: 'dikirim', hargaFinal: 1000, disetujuiPada: '2026-01-01' })).toBe(false)
    expect(bolehSetujui({ status: 'batal', hargaFinal: 1000 })).toBe(false)
  })

  test('UJ-P08 pembeli hanya boleh membatalkan sebelum ada uang masuk', () => {
    expect(bolehBatalPembeli({ status: 'baru', totalDibayar: 0 })).toBe(true)
    expect(bolehBatalPembeli({ status: 'dikirim', totalDibayar: 0 })).toBe(true)
    expect(bolehBatalPembeli({ status: 'deal', totalDibayar: 0 })).toBe(false)
    expect(bolehBatalPembeli({ status: 'dikirim', totalDibayar: 1 })).toBe(false)
    expect(bolehBatalPembeli({ status: 'batal', totalDibayar: 0 })).toBe(false)
  })

  test('UJ-P09 tenggat bayar dan pengecekan kedaluwarsa', () => {
    const t0 = new Date('2026-01-01T00:00:00Z')
    expect(tenggatDari(48, t0).toISOString()).toBe('2026-01-03T00:00:00.000Z')
    expect(tenggatDari(0, t0).getTime() - t0.getTime()).toBe(48 * 3600_000) // 0 → default 48 jam
    expect(sudahLewat('2026-01-01T00:00:00Z', new Date('2026-01-01T00:00:01Z'))).toBe(true)
    expect(sudahLewat('2026-01-02T00:00:00Z', new Date('2026-01-01T00:00:01Z'))).toBe(false)
    expect(sudahLewat(null)).toBe(false)
  })

  test('UJ-P10 nomor invoice berformat INV-TTBBHH-XXXXXX dan unik', () => {
    const n = nomorInvoice(new Date(2026, 10, 3))
    expect(n).toMatch(/^INV-261103-[0-9A-F]{6}$/)
    expect(new Set(Array.from({ length: 200 }, () => nomorInvoice())).size).toBe(200)
  })

  test('UJ-P11 perbandingan token rahasia', () => {
    expect(samaAman('abc', 'abc')).toBe(true)
    expect(samaAman('abc', 'abd')).toBe(false)
    expect(samaAman('abc', 'abcd')).toBe(false)
    expect(samaAman('', 'x')).toBe(false)
  })
})
