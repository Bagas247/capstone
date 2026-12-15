import type { CollectionConfig } from 'payload'

import { developerSaja, isStaf, stafSaja } from '@/access'
import { kabarkanPembeli, kabarkanStaf, urlAdminPenawaran } from '@/lib/notifikasi'

/**
 * Percakapan di dalam sistem antara pembeli dan tim penjualan, menempel pada satu pesanan.
 * Menggantikan chat WhatsApp: semua tertulis di satu tempat dan ikut tercatat bersama pesanannya.
 * Pembeli mengirim lewat halaman pesanan (server yang menyimpan); admin lewat panel.
 */
export const Pesan: CollectionConfig = {
  slug: 'pesan',
  labels: { singular: 'Pesan', plural: 'Percakapan pesanan' },
  admin: {
    group: 'Penjualan',
    defaultColumns: ['penawaran', 'dari', 'nama', 'isi', 'createdAt'],
    useAsTitle: 'isi',
  },
  defaultSort: '-createdAt',
  access: {
    create: stafSaja,
    read: ({ req }) => {
      if (!req.user) return false
      if (isStaf(req.user)) return true
      return { 'penawaran.pelanggan': { equals: req.user.id } }
    },
    update: stafSaja,
    delete: developerSaja,
  },
  hooks: {
    beforeChange: [
      ({ data, operation, req }) => {
        // Pesan yang ditulis admin dari panel otomatis bertanda "dari staf".
        if (operation === 'create' && isStaf(req.user) && !data.dari) {
          data.dari = 'staf'
          data.nama = req.user?.name ?? req.user?.email ?? 'Tim penjualan'
          data.dibacaStaf = true
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, operation, req }) => {
        if (operation !== 'create' || doc.dari === 'sistem') return
        const id = typeof doc.penawaran === 'object' ? doc.penawaran.id : doc.penawaran
        const p = await req.payload.findByID({ collection: 'penawaran', id, depth: 0, overrideAccess: true, req }).catch(() => null)
        if (!p) return
        if (doc.dari === 'staf') {
          await kabarkanPembeli(req.payload, p, `Pesan baru untuk pesanan ${p.nomor}`, `${doc.nama} menulis:\n\n${doc.isi}`)
        } else {
          await kabarkanStaf(req.payload, `Pesan baru dari ${p.nama} (${p.nomor})`, `${doc.isi}`, urlAdminPenawaran(p.id))
        }
      },
    ],
  },
  fields: [
    { name: 'penawaran', label: 'Pesanan', type: 'relationship', relationTo: 'penawaran', required: true, index: true },
    {
      type: 'row',
      fields: [
        {
          name: 'dari',
          type: 'select',
          options: [
            { label: 'Pembeli', value: 'pembeli' },
            { label: 'Tim penjualan', value: 'staf' },
            { label: 'Sistem', value: 'sistem' },
          ],
          index: true,
        },
        { name: 'nama', type: 'text' },
      ],
    },
    { name: 'isi', label: 'Isi pesan', type: 'textarea', required: true, maxLength: 2000 },
    {
      type: 'row',
      fields: [
        { name: 'dibacaPembeli', label: 'Sudah dibaca pembeli', type: 'checkbox', defaultValue: false },
        { name: 'dibacaStaf', label: 'Sudah dibaca admin', type: 'checkbox', defaultValue: false },
      ],
    },
  ],
}
