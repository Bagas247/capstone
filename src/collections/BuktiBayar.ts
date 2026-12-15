import crypto from 'crypto'
import path from 'path'
import type { CollectionConfig } from 'payload'
import { fileURLToPath } from 'url'

import { developerSaja, isStaf, stafSaja } from '@/access'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Foto/PDF bukti transfer dan foto kerusakan untuk klaim garansi. PRIVAT: disimpan di luar folder public dan
 * hanya bisa dibuka admin. Pembeli mengunggahnya lewat halaman pesanan (server yang menyimpan), bukan lewat API ini langsung.
 */
export const BuktiBayar: CollectionConfig = {
  slug: 'bukti-bayar',
  labels: { singular: 'Berkas privat', plural: 'Berkas privat (bukti bayar & foto klaim)' },
  admin: { group: 'Penjualan', hidden: ({ user }) => !isStaf(user as { roles?: string[] }) },
  access: {
    create: stafSaja,
    read: stafSaja,
    update: developerSaja,
    delete: developerSaja,
  },
  hooks: {
    beforeOperation: [
      ({ operation, req, args }) => {
        if (operation === 'create' && req.file) {
          const ext = (req.file.name.split('.').pop() ?? 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5)
          req.file.name = `bukti-${crypto.randomBytes(10).toString('hex')}.${ext || 'bin'}`
        }
        return args
      },
    ],
  },
  fields: [{ name: 'keterangan', type: 'text' }],
  upload: {
    staticDir: path.resolve(dirname, '../../bukti-bayar'),
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    imageSizes: [],
    adminThumbnail: undefined,
  },
}
