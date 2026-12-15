import type { GlobalConfig } from 'payload'

import { developerSaja } from '@/access'

export const Perusahaan: GlobalConfig = {
  slug: 'perusahaan',
  label: 'Isi website & profil perusahaan',
  admin: {
    group: 'Konten',
    description: 'Hanya developer yang bisa mengubah isi halaman ini.',
  },
  access: {
    read: () => true,
    update: developerSaja,
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Identitas',
          fields: [
            { name: 'nama', label: 'Nama perusahaan', type: 'text', required: true, defaultValue: 'PT Rangka Kaca Nusantara' },
            { name: 'namaPendek', label: 'Nama pendek (logo)', type: 'text', defaultValue: 'Rangka Kaca' },
            { name: 'tahunBerdiri', label: 'Tahun berdiri', type: 'number', defaultValue: 2009 },
            { name: 'areaLayanan', label: 'Area layanan', type: 'text', defaultValue: 'Jabodetabek' },
            {
              name: 'logo',
              type: 'upload',
              relationTo: 'media',
              admin: { description: 'Opsional. Bila kosong, dipakai logo profil aluminium bawaan.' },
            },
          ],
        },
        {
          label: 'Beranda',
          fields: [
            { name: 'judulHero', label: 'Judul utama', type: 'textarea', required: true },
            { name: 'subjudulHero', label: 'Kalimat pendukung', type: 'textarea' },
            { name: 'tentang', label: 'Tentang perusahaan', type: 'textarea' },
            {
              name: 'statistik',
              type: 'array',
              maxRows: 4,
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'angka', type: 'text', required: true },
                    { name: 'label', type: 'text', required: true },
                  ],
                },
              ],
            },
            {
              name: 'keunggulan',
              type: 'array',
              fields: [
                { name: 'judul', type: 'text', required: true },
                { name: 'teks', type: 'textarea', required: true },
              ],
            },
            {
              name: 'prosesKerja',
              label: 'Tahapan kerja',
              type: 'array',
              fields: [
                { name: 'judul', type: 'text', required: true },
                { name: 'teks', type: 'textarea', required: true },
              ],
            },
          ],
        },
        {
          label: 'Tanya jawab',
          fields: [
            {
              name: 'faq',
              label: 'Pertanyaan yang sering ditanyakan',
              type: 'array',
              fields: [
                { name: 'tanya', label: 'Pertanyaan', type: 'text', required: true },
                { name: 'jawab', label: 'Jawaban', type: 'textarea', required: true },
              ],
            },
          ],
        },
        {
          label: 'Surat penawaran',
          fields: [
            {
              name: 'syaratPenawaran',
              label: 'Syarat & ketentuan di surat penawaran',
              type: 'textarea',
              admin: { description: 'Satu baris = satu poin.' },
            },
            { name: 'penandatangan', label: 'Nama penanda tangan', type: 'text' },
            { name: 'jabatanPenandatangan', label: 'Jabatan', type: 'text', defaultValue: 'Bagian Penjualan' },
          ],
        },
        {
          label: 'Kontak',
          fields: [
            {
              name: 'kontak',
              type: 'group',
              fields: [
                {
                  name: 'whatsapp',
                  label: 'Nomor WhatsApp (opsional, hanya info kontak)',
                  type: 'text',
                  admin: { description: 'Tidak dipakai untuk proses pesanan: semua pesanan, pembayaran, dan percakapan berjalan di website.' },
                  validate: (v: unknown) =>
                    !v || (typeof v === 'string' && /^62[0-9]{8,13}$/.test(v)) ? true : 'Tulis dengan awalan 62, tanpa spasi.',
                },
                { name: 'telepon', type: 'text' },
                { name: 'email', type: 'email' },
                { name: 'alamat', type: 'textarea' },
                { name: 'jamBuka', label: 'Jam buka', type: 'text' },
                { name: 'mapsUrl', label: 'Link Google Maps', type: 'text' },
              ],
            },
          ],
        },
      ],
    },
  ],
}
