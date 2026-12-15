import type { CollectionConfig } from 'payload'

import { isStaf, stafSaja } from '@/access'

/** Galeri proyek nyata. Bagian ini baru tampil di beranda setelah ada isinya. */
export const Proyek: CollectionConfig = {
  slug: 'proyek',
  labels: { singular: 'Proyek terpasang', plural: 'Galeri proyek' },
  admin: {
    group: 'Konten',
    useAsTitle: 'judul',
    defaultColumns: ['judul', 'lokasi', 'tahun', 'tampil'],
    description: 'Foto proyek asli yang sudah dipasang. Tampil di beranda.',
  },
  defaultSort: '-tahun',
  access: {
    read: ({ req }) => (isStaf(req.user) ? true : { tampil: { equals: true } }),
    create: stafSaja,
    update: stafSaja,
    delete: stafSaja,
  },
  fields: [
    { name: 'judul', type: 'text', required: true },
    {
      type: 'row',
      fields: [
        { name: 'lokasi', type: 'text', required: true },
        { name: 'tahun', type: 'number', required: true, defaultValue: new Date().getFullYear() },
        { name: 'tampil', type: 'checkbox', defaultValue: true },
      ],
    },
    { name: 'foto', type: 'upload', relationTo: 'media', required: true },
    { name: 'produk', label: 'Produk yang dipasang', type: 'relationship', relationTo: 'produk', hasMany: true },
    { name: 'keterangan', type: 'textarea' },
  ],
}

/** Testimoni pembeli asli. Isi hanya dengan ulasan yang benar-benar diberikan pembeli. */
export const Testimoni: CollectionConfig = {
  slug: 'testimoni',
  labels: { singular: 'Testimoni', plural: 'Testimoni' },
  admin: {
    group: 'Konten',
    useAsTitle: 'nama',
    defaultColumns: ['nama', 'kota', 'tampil'],
    description: 'Hanya untuk ulasan asli dari pembeli (minta izin sebelum ditampilkan).',
  },
  access: {
    read: ({ req }) => (isStaf(req.user) ? true : { tampil: { equals: true } }),
    create: stafSaja,
    update: stafSaja,
    delete: stafSaja,
  },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'nama', type: 'text', required: true },
        { name: 'kota', type: 'text' },
        { name: 'tampil', type: 'checkbox', defaultValue: true },
      ],
    },
    { name: 'isi', type: 'textarea', required: true, maxLength: 400 },
    { name: 'proyek', type: 'relationship', relationTo: 'proyek' },
  ],
}
