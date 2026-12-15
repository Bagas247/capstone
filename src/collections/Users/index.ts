import type { CollectionConfig } from 'payload'

import {
  developerAtauDiriSendiri,
  developerSaja,
  fieldDeveloperSaja,
  isStaf,
  publik,
  stafAtauDiriSendiri,
} from '@/access'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Pengguna', plural: 'Pengguna' },
  access: {
    // Panel /admin hanya untuk admin & developer
    admin: ({ req: { user } }) => isStaf(user),
    create: publik, // pendaftaran pembeli
    read: stafAtauDiriSendiri,
    update: developerAtauDiriSendiri,
    delete: developerSaja,
    unlock: developerSaja,
  },
  admin: {
    group: 'Pengaturan',
    defaultColumns: ['name', 'email', 'roles'],
    useAsTitle: 'name',
  },
  auth: {
    tokenExpiration: 60 * 60 * 24 * 14,
    maxLoginAttempts: 8,
    lockTime: 10 * 60 * 1000,
    // Lupa sandi: pembeli mengatur ulang lewat halaman website (bukan panel admin).
    forgotPassword: {
      expiration: 60 * 60 * 1000,
      generateEmailSubject: () => 'Atur ulang sandi akun Anda',
      generateEmailHTML: (args) => {
        const situs = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
        const tautan = `${situs}/atur-sandi?token=${encodeURIComponent(args?.token ?? '')}`
        return `<p>Halo,</p><p>Kami menerima permintaan mengatur ulang sandi akun Anda. Klik tautan berikut (berlaku 1 jam):</p><p><a href="${tautan}">${tautan}</a></p><p>Bila Anda tidak memintanya, abaikan email ini.</p>`
      },
    },
  },
  fields: [
    { name: 'name', label: 'Nama', type: 'text', required: true },
    { name: 'whatsapp', label: 'No. HP', type: 'text' },
    {
      name: 'roles',
      label: 'Peran',
      type: 'select',
      hasMany: true,
      defaultValue: ['customer'],
      saveToJWT: true,
      access: {
        // Siapa pun boleh membaca perannya sendiri; hanya developer yang boleh mengubah.
        create: fieldDeveloperSaja,
        update: fieldDeveloperSaja,
      },
      options: [
        { label: 'Developer', value: 'developer' },
        { label: 'Admin', value: 'admin' },
        { label: 'Pembeli', value: 'customer' },
      ],
      hooks: {
        beforeChange: [
          async ({ operation, req, value }) => {
            if (operation !== 'create') return value
            // Pengguna pertama otomatis jadi developer (pemilik sistem)
            const ada = await req.payload.count({ collection: 'users', overrideAccess: true })
            if (ada.totalDocs === 0) return ['developer']
            return value && value.length ? value : ['customer']
          },
        ],
      },
    },
  ],
}
