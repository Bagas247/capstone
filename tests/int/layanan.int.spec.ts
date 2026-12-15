// @vitest-environment node
import { describe, expect, test } from 'vitest'

import {
  bolehUbahItem,
  bolehUbahKontak,
  bolehSetujui,
  penawaranKedaluwarsa,
  rencanaBayar,
  tenggatTagihan,
} from '@/lib/bayar'
import { bolehKlaim, hitungGaransi, jaminanProduk, labelMasa, ringkasJaminan, uraiGaransi } from '@/lib/garansi'
import { periksaJadwalPasang } from '@/lib/pasang'
import { selisihItem } from '@/lib/selisih'
import { akhirHari, awalHari, jamSaja, kunciHari, rentangHari, selisihHari, sisaWaktuKata, tambahBulan, tglJam } from '@/lib/waktu'

describe('UJ-W: waktu WIB (lib/waktu.ts)', () => {
  test('UJ-W01 tampilan selalu WIB, tidak tergantung zona server', () => {
    // 02:30 UTC = 09:30 WIB
    expect(jamSaja('2026-12-15T02:30:00Z')).toBe('09:30 WIB')
    expect(tglJam('2026-12-15T02:30:00Z')).toContain('09:30 WIB')
    // 18:00 UTC tanggal 14 sudah tanggal 15 pukul 01:00 WIB
    expect(kunciHari('2026-12-14T18:00:00Z')).toBe('2026-12-15')
    expect(kunciHari('2026-12-14T16:59:00Z')).toBe('2026-12-14')
  })

  test('UJ-W02 rentang hari WIB dan kunci hari konsisten', () => {
    const { dari, sampai } = rentangHari('2026-12-15')
    expect(dari.toISOString()).toBe('2026-12-14T17:00:00.000Z')
    expect(sampai.toISOString()).toBe('2026-12-15T16:59:59.999Z')
    expect(kunciHari(dari)).toBe('2026-12-15')
    expect(kunciHari(sampai)).toBe('2026-12-15')
    expect(awalHari('2026-12-15T10:00:00Z').toISOString()).toBe(dari.toISOString())
    expect(akhirHari('2026-12-15T10:00:00Z').toISOString()).toBe(sampai.toISOString())
  })

  test('UJ-W03 tambah bulan kalender: akhir bulan tidak meluber', () => {
    expect(kunciHari(tambahBulan('2026-01-31T03:00:00Z', 1))).toBe('2026-02-28')
    expect(kunciHari(tambahBulan('2028-01-31T03:00:00Z', 1))).toBe('2028-02-29') // kabisat
    expect(kunciHari(tambahBulan('2026-12-15T03:00:00Z', 12))).toBe('2027-12-15')
    expect(kunciHari(tambahBulan('2026-11-30T03:00:00Z', 3))).toBe('2027-02-28')
    expect(kunciHari(tambahBulan('2026-05-10T03:00:00Z', 6))).toBe('2026-11-10')
  })

  test('UJ-W04 selisih hari kalender dan kata sisa waktu', () => {
    expect(selisihHari('2026-12-15T02:00:00Z', '2026-12-16T15:00:00Z')).toBe(1)
    expect(selisihHari('2026-12-15T02:00:00Z', '2026-12-15T15:00:00Z')).toBe(0)
    const kini = new Date('2026-12-15T00:00:00Z')
    expect(sisaWaktuKata('2026-12-17T00:00:00Z', kini)).toBe('2 hari lagi')
    expect(sisaWaktuKata('2026-12-15T05:00:00Z', kini)).toBe('5 jam lagi')
    expect(sisaWaktuKata('2026-12-12T00:00:00Z', kini)).toBe('lewat 3 hari')
  })
})

describe('UJ-G: garansi per cakupan (lib/garansi.ts)', () => {
  test('UJ-G01 teks garansi lama diurai menjadi cakupan dan bulan', () => {
    expect(uraiGaransi('1 tahun rangka & pemasangan')).toEqual([{ cakupan: 'Rangka & pemasangan', bulan: 12 }])
    expect(uraiGaransi('1 tahun rangka, 6 bulan kebocoran')).toEqual([
      { cakupan: 'Rangka', bulan: 12 },
      { cakupan: 'Kebocoran', bulan: 6 },
    ])
    expect(uraiGaransi('6 bulan kebocoran')).toEqual([{ cakupan: 'Kebocoran', bulan: 6 }])
    expect(uraiGaransi('2 tahun')).toEqual([{ cakupan: 'Rangka & pemasangan', bulan: 24 }])
  })

  test('UJ-G02 teks tanpa angka memakai masa bawaan, bukan error', () => {
    expect(uraiGaransi('', 18)).toEqual([{ cakupan: 'Rangka & pemasangan', bulan: 18 }])
    expect(uraiGaransi(null)).toEqual([{ cakupan: 'Rangka & pemasangan', bulan: 12 }])
    expect(uraiGaransi('garansi seumur hidup', 12)[0].bulan).toBe(12)
  })

  test('UJ-G03 jaminan terstruktur didahulukan; data rusak dibuang', () => {
    const p = { jaminan: [{ cakupan: 'Rangka', bulan: 24 }, { cakupan: '', bulan: 6 }, { cakupan: 'X', bulan: 0 }, { cakupan: 'Y', bulan: 'abc' }], garansi: '1 tahun lain' }
    expect(jaminanProduk(p)).toEqual([
      { cakupan: 'Rangka', bulan: 24 },
      { cakupan: 'Rangka & pemasangan', bulan: 6 },
    ])
    expect(jaminanProduk({ jaminan: [], garansi: '6 bulan rangka' })).toEqual([{ cakupan: 'Rangka', bulan: 6 }])
    expect(jaminanProduk(null)).toEqual([{ cakupan: 'Rangka & pemasangan', bulan: 12 }])
  })

  test('UJ-G04 label masa dan ringkasan', () => {
    expect(labelMasa(12)).toBe('1 tahun')
    expect(labelMasa(24)).toBe('2 tahun')
    expect(labelMasa(18)).toBe('18 bulan')
    expect(labelMasa(6)).toBe('6 bulan')
    expect(ringkasJaminan([{ cakupan: 'Rangka & pemasangan', bulan: 12 }, { cakupan: 'Kebocoran', bulan: 6 }])).toBe('1 tahun rangka & pemasangan, 6 bulan kebocoran')
  })

  const items = [{ namaProduk: 'Pintu', jaminan: [{ cakupan: 'Rangka', bulan: 12 }, { cakupan: 'Kebocoran', bulan: 6 }] }]
  const selesai = '2026-01-10T03:00:00Z'

  test('UJ-G05 garansi belum mulai sebelum serah terima', () => {
    const g = hitungGaransi({ status: 'deal', statusBayar: 'dp', tanggalSelesai: null, items })
    expect(g.fase).toBe('belum')
    expect(bolehKlaim(g)).toBe(false)
  })

  test('UJ-G06 selesai tapi belum lunas = menunggu pelunasan, klaim belum boleh', () => {
    const g = hitungGaransi({ status: 'selesai', statusBayar: 'dp', tanggalSelesai: selesai, items, kini: new Date('2026-02-01T00:00:00Z') })
    expect(g.fase).toBe('menunggu-lunas')
    expect(bolehKlaim(g)).toBe(false)
  })

  test('UJ-G07 lunas dan masih dalam masa: aktif, tanggal berakhir per cakupan', () => {
    const g = hitungGaransi({ status: 'selesai', statusBayar: 'lunas', tanggalSelesai: selesai, items, kini: new Date('2026-02-01T00:00:00Z') })
    expect(g.fase).toBe('aktif')
    expect(g.baris).toHaveLength(2)
    expect(kunciHari(g.baris[0].berakhir)).toBe('2027-01-10')
    expect(kunciHari(g.baris[1].berakhir)).toBe('2026-07-10')
    expect(g.baris.every((b) => b.aktif)).toBe(true)
    expect(bolehKlaim(g, 'Pintu')).toBe(true)
    expect(bolehKlaim(g, 'Produk lain')).toBe(false)
  })

  test('UJ-G08 cakupan pendek berakhir lebih dulu, cakupan panjang tetap aktif', () => {
    const g = hitungGaransi({ status: 'selesai', statusBayar: 'lunas', tanggalSelesai: selesai, items, kini: new Date('2026-09-01T00:00:00Z') })
    expect(g.fase).toBe('aktif')
    expect(g.baris.find((b) => b.cakupan === 'Kebocoran')?.aktif).toBe(false)
    expect(g.baris.find((b) => b.cakupan === 'Rangka')?.aktif).toBe(true)
  })

  test('UJ-G09 hari terakhir masih berlaku, hari berikutnya berakhir', () => {
    const hariTerakhir = hitungGaransi({ status: 'selesai', statusBayar: 'lunas', tanggalSelesai: selesai, items, kini: new Date('2027-01-10T16:00:00Z') }) // 23:00 WIB 10 Jan 2027
    expect(hariTerakhir.fase).toBe('aktif')
    const lewat = hitungGaransi({ status: 'selesai', statusBayar: 'lunas', tanggalSelesai: selesai, items, kini: new Date('2027-01-10T17:00:00Z') }) // 00:00 WIB 11 Jan
    expect(lewat.fase).toBe('berakhir')
    expect(bolehKlaim(lewat)).toBe(false)
  })

  test('UJ-G10 pesanan batal tidak punya garansi', () => {
    expect(hitungGaransi({ status: 'batal', statusBayar: 'lunas', tanggalSelesai: selesai, items }).fase).toBe('batal')
  })
})

describe('UJ-J: jadwal pemasangan (lib/pasang.ts)', () => {
  const kini = new Date('2026-12-15T03:00:00Z')
  const besok = new Date('2026-12-16T02:00:00Z')

  test('UJ-J01 hanya pesanan "deal" yang boleh dijadwalkan', () => {
    expect(periksaJadwalPasang({ jadwal: besok, status: 'deal', jumlahLainHariItu: 0, kapasitas: 3, kini })).toBeNull()
    for (const s of ['baru', 'dikirim', 'selesai', 'batal']) {
      expect(periksaJadwalPasang({ jadwal: besok, status: s, jumlahLainHariItu: 0, kapasitas: 3, kini })).toMatch(/Deal/)
    }
  })

  test('UJ-J02 tidak boleh di masa lalu (toleransi 1 jam)', () => {
    expect(periksaJadwalPasang({ jadwal: new Date('2026-12-15T02:30:00Z'), status: 'deal', jumlahLainHariItu: 0, kapasitas: 3, kini })).toBeNull()
    expect(periksaJadwalPasang({ jadwal: new Date('2026-12-14T03:00:00Z'), status: 'deal', jumlahLainHariItu: 0, kapasitas: 3, kini })).toMatch(/masa lalu/)
  })

  test('UJ-J03 kapasitas harian: penuh ditolak, 0 = tanpa batas', () => {
    expect(periksaJadwalPasang({ jadwal: besok, status: 'deal', jumlahLainHariItu: 2, kapasitas: 3, kini })).toBeNull()
    expect(periksaJadwalPasang({ jadwal: besok, status: 'deal', jumlahLainHariItu: 3, kapasitas: 3, kini })).toMatch(/penuh/)
    expect(periksaJadwalPasang({ jadwal: besok, status: 'deal', jumlahLainHariItu: 99, kapasitas: 0, kini })).toBeNull()
  })

  test('UJ-J04 tanggal tidak valid ditolak', () => {
    expect(periksaJadwalPasang({ jadwal: new Date('bukan tanggal'), status: 'deal', jumlahLainHariItu: 0, kapasitas: 3, kini })).toMatch(/tidak valid/)
  })
})

describe('UJ-T: waktu pembayaran & aturan ubah pesanan (lib/bayar.ts)', () => {
  const aturan = { batasBayarJam: 48, batasPelunasanHari: 7 }
  const t0 = new Date('2026-12-15T03:00:00Z')

  test('UJ-T01 DP/bayar penuh jatuh tempo dalam jam, pelunasan dalam hari', () => {
    expect(tenggatTagihan('dp', aturan, t0).toISOString()).toBe('2026-12-17T03:00:00.000Z')
    expect(tenggatTagihan('lunas', aturan, t0).toISOString()).toBe('2026-12-17T03:00:00.000Z')
    expect(tenggatTagihan('pelunasan', aturan, t0).toISOString()).toBe('2026-12-22T03:00:00.000Z')
  })

  test('UJ-T02 nilai aneh dijepit; pelunasan tidak pernah 0 hari', () => {
    expect(tenggatTagihan('pelunasan', { batasBayarJam: 48, batasPelunasanHari: 0 }, t0).toISOString()).toBe('2026-12-22T03:00:00.000Z')
    expect(tenggatTagihan('pelunasan', { batasBayarJam: 48, batasPelunasanHari: 999 }, t0).getTime() - t0.getTime()).toBe(60 * 24 * 3600_000)
  })

  test('UJ-T03 rencana bayar: DP lalu pelunasan, tahap terbayar mengikuti uang masuk', () => {
    const r0 = rencanaBayar(2_000_000, 50, null, 0, aturan)
    expect(r0.map((x) => [x.kode, x.jumlah, x.terbayar])).toEqual([['dp', 1_000_000, false], ['pelunasan', 1_000_000, false]])
    const r1 = rencanaBayar(2_000_000, 50, 'dp', 1_000_000, aturan)
    expect(r1.map((x) => x.terbayar)).toEqual([true, false])
    const r2 = rencanaBayar(2_000_000, 50, 'dp', 2_000_000, aturan)
    expect(r2.map((x) => x.terbayar)).toEqual([true, true])
    expect(r2.reduce((s, x) => s + x.jumlah, 0)).toBe(2_000_000)
  })

  test('UJ-T04 bayar lunas atau DP 100% = satu tahap; tanpa harga final = kosong', () => {
    expect(rencanaBayar(2_000_000, 50, 'lunas', 0, aturan)).toHaveLength(1)
    expect(rencanaBayar(2_000_000, 100, null, 0, aturan)).toHaveLength(1)
    expect(rencanaBayar(0, 50, null, 0, aturan)).toEqual([])
  })

  test('UJ-T05 DP + pelunasan selalu sama dengan harga final (tanpa selisih pembulatan)', () => {
    for (const harga of [1_000_001, 3_333_333, 777_777, 12_345_679]) {
      for (const persen of [10, 30, 33, 50, 70, 99]) {
        expect(rencanaBayar(harga, persen, 'dp', 0, aturan).reduce((s, x) => s + x.jumlah, 0)).toBe(harga)
      }
    }
  })

  test('UJ-T06 penawaran kedaluwarsa tidak bisa disetujui', () => {
    const kini = new Date('2026-12-15T00:00:00Z')
    const dasar = { status: 'dikirim', hargaFinal: 1000, disetujuiPada: null }
    expect(bolehSetujui({ ...dasar, berlakuSampai: '2026-12-16T00:00:00Z' }, kini)).toBe(true)
    expect(bolehSetujui({ ...dasar, berlakuSampai: '2026-12-14T00:00:00Z' }, kini)).toBe(false)
    expect(bolehSetujui({ ...dasar, berlakuSampai: null }, kini)).toBe(true) // pesanan lama tanpa batas
    expect(penawaranKedaluwarsa({ ...dasar, berlakuSampai: '2026-12-14T00:00:00Z' }, kini)).toBe(true)
    expect(penawaranKedaluwarsa({ status: 'deal', berlakuSampai: '2026-12-14T00:00:00Z' }, kini)).toBe(false)
  })

  test('UJ-T07 isi pesanan hanya bisa diubah sebelum ada uang masuk dan tanpa bukti yang sedang diperiksa', () => {
    expect(bolehUbahItem({ status: 'baru', totalDibayar: 0 })).toBe(true)
    expect(bolehUbahItem({ status: 'dikirim', totalDibayar: 0 })).toBe(true)
    expect(bolehUbahItem({ status: 'dikirim', totalDibayar: 0 }, true)).toBe(false)
    expect(bolehUbahItem({ status: 'deal', totalDibayar: 0 })).toBe(false)
    expect(bolehUbahItem({ status: 'dikirim', totalDibayar: 500 })).toBe(false)
    expect(bolehUbahItem({ status: 'batal', totalDibayar: 0 })).toBe(false)
  })

  test('UJ-T08 data pemesan boleh dilengkapi sampai selesai', () => {
    for (const s of ['baru', 'dihubungi', 'survei', 'dikirim', 'deal']) expect(bolehUbahKontak({ status: s })).toBe(true)
    for (const s of ['selesai', 'batal']) expect(bolehUbahKontak({ status: s })).toBe(false)
  })
})

describe('UJ-E: ringkasan perubahan isi pesanan (lib/selisih.ts)', () => {
  const lama = [{ namaProduk: 'Pintu', ringkasan: 'Produk: Pintu\nModel: Swing\nWarna rangka: Silver\nUkuran: 90 × 210 cm\nJumlah: 1 unit' }]

  test('UJ-E01 tidak ada perubahan = kosong', () => {
    expect(selisihItem(lama, lama)).toEqual([])
  })

  test('UJ-E02 perubahan ukuran dan jumlah dijelaskan satu per satu', () => {
    const baru = [{ namaProduk: 'Pintu', ringkasan: 'Produk: Pintu\nModel: Swing\nWarna rangka: Silver\nUkuran: 100 × 210 cm\nJumlah: 2 unit' }]
    expect(selisihItem(lama, baru)).toEqual(['Pintu · Ukuran: 90 × 210 cm → 100 × 210 cm', 'Pintu · Jumlah: 1 unit → 2 unit'])
  })

  test('UJ-E03 item ditambah dan dihapus terdeteksi', () => {
    const tambah = [...lama, { namaProduk: 'Jendela', ringkasan: 'Produk: Jendela\nUkuran: 60 × 60 cm\nJumlah: 1 unit' }]
    expect(selisihItem(lama, tambah)).toEqual(['Ditambah: Jendela'])
    expect(selisihItem(tambah, lama)).toEqual(['Dihapus: Jendela'])
  })

  test('UJ-E04 baris rincian yang hilang/bertambah (mis. aksesoris) terdeteksi', () => {
    const baru = [{ namaProduk: 'Pintu', ringkasan: 'Produk: Pintu\nModel: Swing\nWarna rangka: Silver\nUkuran: 90 × 210 cm\nAksesoris: Kunci tambahan\nJumlah: 1 unit' }]
    expect(selisihItem(lama, baru)).toEqual(['Pintu · Aksesoris: (tidak ada) → Kunci tambahan'])
  })
})
