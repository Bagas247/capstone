import type { CollectionConfig } from 'payload'

import { developerSaja, stafSaja } from '@/access'
import { kirimBalasanUmum } from '@/lib/pesan-umum'

/** Pertanyaan umum dari pengunjung (di luar pesanan) lewat halaman Kontak. Admin membalas dari panel; balasan dikirim ke email. */
export const PesanUmum: CollectionConfig = {
  slug: 'pesan-umum',
  labels: { singular: 'Pertanyaan pengunjung', plural: 'Pertanyaan pengunjung' },
  admin: {
    group: 'Penjualan',
    useAsTitle: 'nama',
    defaultColumns: ['nama', 'email', 'status', 'createdAt'],
    listSearchableFields: ['nama', 'email', 'isi'],
    description: 'Tulis jawaban di kolom "Balasan", lalu simpan. Jawaban otomatis dikirim ke email penanya.',
  },
  defaultSort: '-createdAt',
  access: {
    create: stafSaja, // pengunjung mengirim lewat /transaksi/kontak
    read: stafSaja,
    update: stafSaja,
    delete: developerSaja,
  },
  hooks: {
    beforeChange: [
      ({ data, originalDoc }) => {
        // Begitu balasan ditulis, status otomatis menjadi "Sudah dibalas".
        if (data.balasan && data.balasan !== originalDoc?.balasan && (data.status ?? originalDoc?.status) === 'baru') {
          data.status = 'dibalas'
          data.dibalasPada = new Date().toISOString()
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        await kirimBalasanUmum(req.payload, doc, operation === 'create' ? null : previousDoc)
      },
    ],
  },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'nama', type: 'text', required: true, maxLength: 80 },
        { name: 'email', type: 'email', required: true },
      ],
    },
    { name: 'isi', label: 'Pertanyaan', type: 'textarea', required: true, maxLength: 2000 },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'baru',
      options: [
        { label: 'Baru', value: 'baru' },
        { label: 'Sudah dibalas', value: 'dibalas' },
        { label: 'Selesai', value: 'selesai' },
      ],
    },
    { name: 'balasan', label: 'Balasan untuk penanya', type: 'textarea', maxLength: 4000 },
    { name: 'dibalasPada', type: 'date', admin: { readOnly: true } },
  ],
}
