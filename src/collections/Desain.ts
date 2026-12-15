import crypto from 'crypto'
import path from 'path'
import { APIError, type CollectionConfig } from 'payload'
import { fileURLToPath } from 'url'

import { developerSaja, isStaf } from '@/access'
import { bolehLewat, ipDari } from '@/lib/batas'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/** Gambar tangkapan ruangan 3D yang ikut terkirim bersama permintaan penawaran. */
export const Desain: CollectionConfig = {
  slug: 'desain',
  labels: { singular: 'Gambar desain', plural: 'Gambar desain' },
  admin: { group: 'Penjualan', hidden: ({ user }) => !isStaf(user as { roles?: string[] }) },
  access: {
    create: () => true,
    read: () => true, // nama file acak, isinya hanya render 3D tanpa data pribadi
    update: developerSaja,
    delete: developerSaja,
  },
  hooks: {
    beforeOperation: [
      ({ operation, req, args }) => {
        if (operation !== 'create') return args
        if (!isStaf(req.user) && !bolehLewat(`desain:${ipDari(req.headers)}`, 8, 10 * 60_000)) {
          throw new APIError('Terlalu banyak unggahan. Coba lagi nanti.', 429)
        }
        if (req.file) req.file.name = `desain-${crypto.randomBytes(10).toString('hex')}.jpg`
        return args
      },
    ],
  },
  fields: [{ name: 'alt', type: 'text', defaultValue: 'Desain dari showroom 3D' }],
  upload: {
    staticDir: path.resolve(dirname, '../../public/desain'),
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  },
}
