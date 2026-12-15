import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { id } from '@payloadcms/translations/languages/id'
import { en } from '@payloadcms/translations/languages/en'
import path from 'path'
import { buildConfig } from 'payload'
import sharp from 'sharp'
import { fileURLToPath } from 'url'

import { nodemailerAdapter } from '@payloadcms/email-nodemailer'

import { BuktiBayar } from '@/collections/BuktiBayar'
import { Desain } from '@/collections/Desain'
import { KlaimGaransi } from '@/collections/KlaimGaransi'
import { Media } from '@/collections/Media'
import { Pembayaran } from '@/collections/Pembayaran'
import { Penawaran } from '@/collections/Penawaran'
import { Pesan } from '@/collections/Pesan'
import { PesanUmum } from '@/collections/PesanUmum'
import { Produk } from '@/collections/Produk'
import { Proyek, Testimoni } from '@/collections/Proyek'
import { Users } from '@/collections/Users'
import { PengaturanBayar } from '@/globals/PengaturanBayar'
import { PengaturanLayanan } from '@/globals/PengaturanLayanan'
import { Perusahaan } from '@/globals/Perusahaan'
import { emailKonsol } from '@/lib/email-konsol'
import { migrations } from '@/migrations'

const dirname = path.dirname(fileURLToPath(import.meta.url))

if (!process.env.PAYLOAD_SECRET) {
  throw new Error('PAYLOAD_SECRET belum diisi di file .env')
}

export default buildConfig({
  admin: {
    user: Users.slug,
    meta: { titleSuffix: ' · Panel Divisi Alumunium' },
    components: {
      beforeDashboard: [
        '@/components/admin/PantauOnline#PantauOnline',
        '@/components/admin/RingkasanPenjualan#RingkasanPenjualan',
      ],
      // Menu "Laporan" di navigasi samping + halaman laporannya (keuangan, piutang, pemasangan, garansi).
      afterNavLinks: ['@/components/admin/TautanLaporan#TautanLaporan'],
      views: {
        laporan: { Component: '@/components/admin/Laporan#Laporan', path: '/laporan' },
      },
    },
  },
  i18n: {
    supportedLanguages: { id, en },
    fallbackLanguage: 'id',
  },
  collections: [Produk, Penawaran, Pembayaran, KlaimGaransi, Pesan, PesanUmum, Desain, BuktiBayar, Proyek, Testimoni, Users, Media],
  globals: [Perusahaan, PengaturanBayar, PengaturanLayanan],
  db: sqliteAdapter({
    client: { url: process.env.DATABASE_URL || 'file:./kaca.db' },
    // Produksi (NODE_ENV=production) tidak memakai "push": tabel dibuat/diperbarui lewat migrasi saat server pertama jalan.
    // Setelah mengubah koleksi/field: npm run migrasi:buat -- nama-perubahan  (lalu commit file di src/migrations).
    prodMigrations: migrations,
  }),
  editor: lexicalEditor(),
  sharp,
  upload: { limits: { fileSize: 8_000_000 } },
  // Email notifikasi (penawaran, tagihan, pesan, lupa sandi): isi SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS di .env untuk mengaktifkan.
  // Tanpa SMTP, isi email dicetak di log server saat dev/uji (lihat lib/email-konsol.ts); di produksi email TIDAK terkirim.
  email: process.env.SMTP_HOST
    ? nodemailerAdapter({
        defaultFromAddress: process.env.SMTP_FROM || process.env.SMTP_USER || 'noreply@localhost',
        defaultFromName: process.env.SMTP_FROM_NAMA || 'Divisi Alumunium',
        transportOptions: {
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT || 587),
          secure: Number(process.env.SMTP_PORT || 587) === 465,
          auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        },
      })
    : emailKonsol(),
  secret: process.env.PAYLOAD_SECRET,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
})
