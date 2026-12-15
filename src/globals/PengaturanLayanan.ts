import type { GlobalConfig } from 'payload'

import { developerSaja, stafSaja } from '@/access'

export const KETENTUAN_GARANSI_BAWAAN = [
  'Garansi mulai berlaku pada tanggal serah terima dan aktif setelah pesanan lunas.',
  'Garansi mencakup cacat bahan dan cacat pemasangan sesuai cakupan tiap produk.',
  'Tidak termasuk: kaca pecah akibat benturan atau tekanan dari luar, goresan, kerusakan karena bencana, serta perubahan atau perbaikan oleh pihak lain tanpa sepengetahuan kami.',
  'Klaim diajukan lewat halaman pesanan di website dengan foto dan penjelasan kerusakan. Tim kami menanggapi dan menjadwalkan perbaikan.',
  'Pemeriksaan lokasi untuk klaim yang sah tidak dipungut biaya di area layanan.',
].join('\n')

/** Aturan layanan di luar uang: garansi dan pemasangan. */
export const PengaturanLayanan: GlobalConfig = {
  slug: 'pengaturan-layanan',
  label: 'Pengaturan garansi & pemasangan',
  admin: {
    group: 'Pengaturan',
    description: 'Masa garansi bawaan, ketentuan garansi yang tampil di kartu garansi, dan kapasitas pemasangan per hari.',
  },
  access: {
    read: stafSaja,
    update: developerSaja,
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'garansiBawaanBulan',
          label: 'Masa garansi bawaan (bulan)',
          type: 'number',
          defaultValue: 12,
          min: 1,
          max: 120,
          admin: { description: 'Dipakai untuk produk yang belum diisi cakupan garansinya.' },
        },
        {
          name: 'kapasitasPasangPerHari',
          label: 'Kapasitas pemasangan per hari',
          type: 'number',
          defaultValue: 3,
          min: 0,
          max: 50,
          admin: { description: 'Jumlah pekerjaan pasang maksimal dalam satu hari. Sistem menolak jadwal yang melebihi ini. 0 = tanpa batas.' },
        },
      ],
    },
    {
      name: 'ketentuanGaransi',
      label: 'Ketentuan garansi (tampil di kartu garansi)',
      type: 'textarea',
      defaultValue: KETENTUAN_GARANSI_BAWAAN,
      admin: { description: 'Satu baris = satu poin.', rows: 8 },
    },
  ],
}
