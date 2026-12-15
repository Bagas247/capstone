import type { CollectionConfig } from 'payload'

import { stafSaja } from '@/access'
import { jaminanProduk, ringkasJaminan } from '@/lib/garansi'
import { BENTUK, SLOT } from '@/lib/harga'

const rupiahField = (name: string, label: string, required = false) => ({
  name,
  label,
  type: 'number' as const,
  min: 0,
  required,
  admin: { description: 'Rupiah, tanpa titik.' },
})

export const Produk: CollectionConfig = {
  slug: 'produk',
  labels: { singular: 'Produk', plural: 'Produk & Harga' },
  admin: {
    group: 'Katalog',
    useAsTitle: 'nama',
    defaultColumns: ['nama', 'kategori', 'slotRuangan', 'hargaDasarPerM2', 'tampil'],
    description: 'Admin bisa mengubah harga, warna, jenis kaca, dan ukuran di sini. Perubahan langsung tampil di website.',
  },
  defaultSort: 'urutan',
  versions: { maxPerDoc: 30 }, // riwayat perubahan harga bisa dilihat & dikembalikan
  hooks: {
    beforeChange: [
      ({ data }) => {
        // Ringkasan teks garansi selalu mengikuti cakupan terstruktur, supaya showroom dan kartu garansi tidak berbeda.
        const daftar = Array.isArray(data?.jaminan) ? data.jaminan : []
        if (daftar.length) data.garansi = ringkasJaminan(jaminanProduk({ jaminan: daftar }))
        return data
      },
    ],
  },
  access: {
    // Publik hanya melihat produk yang ditampilkan; staf melihat semuanya.
    read: ({ req }) => (req.user?.roles?.some((r) => r === 'admin' || r === 'developer') ? true : { tampil: { equals: true } }),
    create: stafSaja,
    update: stafSaja,
    delete: stafSaja,
  },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'nama', label: 'Nama produk', type: 'text', required: true },
        {
          name: 'slug',
          type: 'text',
          required: true,
          unique: true,
          index: true,
          admin: { description: 'Untuk alamat link, contoh: pintu-aluminium' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'kategori', label: 'Kategori', type: 'text', defaultValue: 'Pintu' },
        {
          name: 'slotRuangan',
          label: 'Posisi di ruangan 3D',
          type: 'select',
          options: [...SLOT],
          admin: { description: 'Kosongkan bila produk hanya tampil di daftar, tidak di ruangan 3D.' },
        },
        { name: 'urutan', label: 'Urutan tampil', type: 'number', defaultValue: 10 },
        { name: 'tampil', label: 'Tampilkan di website', type: 'checkbox', defaultValue: true },
      ],
    },
    { name: 'ringkasan', label: 'Ringkasan singkat', type: 'text' },
    { name: 'deskripsi', label: 'Deskripsi', type: 'textarea' },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Harga',
          fields: [
            {
              type: 'row',
              fields: [
                rupiahField('hargaDasarPerM2', 'Harga dasar per m²', true),
                {
                  ...rupiahField('hargaMinimum', 'Harga minimum per unit'),
                  admin: { description: 'Dipakai bila ukuran kecil membuat harga di bawah ini.' },
                },
              ],
            },
            {
              name: 'jaminan',
              label: 'Garansi per cakupan',
              type: 'array',
              labels: { singular: 'Cakupan garansi', plural: 'Cakupan garansi' },
              admin: {
                initCollapsed: false,
                description:
                  'Satu baris per cakupan, misalnya "Rangka & pemasangan" 12 bulan dan "Kebocoran" 6 bulan. Masa dihitung sejak serah terima dan garansi aktif setelah pesanan lunas. Perubahan hanya berlaku untuk pesanan baru; pesanan lama memakai garansi saat dipesan.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'cakupan', label: 'Yang ditanggung', type: 'text', required: true, admin: { placeholder: 'Rangka & pemasangan' } },
                    { name: 'bulan', label: 'Masa (bulan)', type: 'number', required: true, min: 1, max: 120, defaultValue: 12 },
                  ],
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'garansi',
                  label: 'Ringkasan garansi (tampil di showroom)',
                  type: 'text',
                  defaultValue: '1 tahun rangka & pemasangan',
                  admin: { description: 'Otomatis diisi dari cakupan di atas. Isi manual hanya bila cakupan di atas dikosongkan.' },
                },
                { name: 'estimasiPengerjaan', label: 'Lama pengerjaan', type: 'text', defaultValue: '7–14 hari kerja' },
              ],
            },
          ],
        },
        {
          label: 'Model / jenis',
          fields: [
            {
              name: 'model',
              label: 'Pilihan model',
              type: 'array',
              minRows: 1,
              labels: { singular: 'Model', plural: 'Model' },
              admin: { initCollapsed: true },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'nama', label: 'Nama model', type: 'text', required: true },
                    { name: 'bentuk', label: 'Bentuk 3D', type: 'select', options: [...BENTUK], required: true },
                    rupiahField('tambahanPerM2', 'Tambahan per m²'),
                  ],
                },
                { name: 'keterangan', label: 'Keterangan', type: 'text' },
              ],
            },
          ],
        },
        {
          label: 'Warna rangka',
          fields: [
            {
              name: 'warna',
              label: 'Pilihan warna',
              type: 'array',
              minRows: 1,
              labels: { singular: 'Warna', plural: 'Warna' },
              admin: { initCollapsed: true },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'nama', label: 'Nama warna', type: 'text', required: true },
                    {
                      name: 'hex',
                      label: 'Kode warna',
                      type: 'text',
                      required: true,
                      defaultValue: '#c9cdd1',
                      validate: (v: unknown) =>
                        typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? true : 'Format: #RRGGBB, contoh #2b2f33',
                    },
                    rupiahField('tambahanPerM2', 'Tambahan per m²'),
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Kaca',
          fields: [
            {
              name: 'kaca',
              label: 'Pilihan kaca',
              type: 'array',
              labels: { singular: 'Kaca', plural: 'Kaca' },
              admin: { initCollapsed: true },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'nama', label: 'Jenis kaca', type: 'text', required: true },
                    { name: 'tebalMm', label: 'Tebal (mm)', type: 'number', min: 0 },
                    rupiahField('tambahanPerM2', 'Tambahan per m²'),
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'warnaHex', label: 'Warna kaca (3D)', type: 'text', defaultValue: '#bfe3d6' },
                    { name: 'opasitas', label: 'Opasitas 3D (0–1)', type: 'number', min: 0, max: 1, defaultValue: 0.3 },
                    { name: 'buram', label: 'Buram / frosted', type: 'checkbox' },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Ukuran',
          fields: [
            {
              name: 'labelTinggi',
              label: 'Sebutan ukuran kedua',
              type: 'text',
              defaultValue: 'Tinggi',
              admin: { description: 'Untuk kanopi biasanya "Panjang".' },
            },
            {
              name: 'ukuran',
              label: 'Batas ukuran (cm)',
              type: 'group',
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'lebarMin', label: 'Lebar min', type: 'number', defaultValue: 60 },
                    { name: 'lebarMax', label: 'Lebar maks', type: 'number', defaultValue: 300 },
                    { name: 'lebarDefault', label: 'Lebar awal', type: 'number', defaultValue: 90 },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'tinggiMin', label: 'Tinggi min', type: 'number', defaultValue: 60 },
                    { name: 'tinggiMax', label: 'Tinggi maks', type: 'number', defaultValue: 300 },
                    { name: 'tinggiDefault', label: 'Tinggi awal', type: 'number', defaultValue: 210 },
                  ],
                },
              ],
            },
            {
              name: 'ukuranStandar',
              label: 'Ukuran standar (pilihan cepat)',
              type: 'array',
              admin: { initCollapsed: true },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'label', type: 'text', required: true },
                    { name: 'lebar', label: 'Lebar (cm)', type: 'number', required: true },
                    { name: 'tinggi', label: 'Tinggi (cm)', type: 'number', required: true },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Aksesoris & fitur',
          fields: [
            {
              name: 'aksesoris',
              label: 'Aksesoris tambahan',
              type: 'array',
              admin: { initCollapsed: true },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'nama', type: 'text', required: true },
                    rupiahField('harga', 'Harga per unit', true),
                  ],
                },
              ],
            },
            {
              name: 'fitur',
              label: 'Poin keunggulan',
              type: 'array',
              fields: [{ name: 'teks', type: 'text', required: true }],
            },
            {
              name: 'foto',
              label: 'Foto proyek',
              type: 'array',
              fields: [{ name: 'gambar', type: 'upload', relationTo: 'media', required: true }],
            },
          ],
        },
      ],
    },
  ],
}
