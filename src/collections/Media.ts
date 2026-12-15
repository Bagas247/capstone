import type { CollectionConfig } from 'payload'
import path from 'path'
import { fileURLToPath } from 'url'

import { stafSaja } from '@/access'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Foto', plural: 'Foto & Media' },
  admin: { group: 'Konten' },
  access: {
    read: () => true,
    create: stafSaja,
    update: stafSaja,
    delete: stafSaja,
  },
  fields: [{ name: 'alt', label: 'Keterangan foto', type: 'text', required: true }],
  upload: {
    staticDir: path.resolve(dirname, '../../public/media'),
    mimeTypes: ['image/*'],
  },
}
