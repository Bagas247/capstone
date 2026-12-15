import type { GlobalConfig } from 'payload'

import { developerSaja, stafSaja } from '@/access'

/** Aturan dan tujuan pembayaran. Hanya developer yang boleh mengubah, karena menentukan ke mana uang pembeli masuk. */
export const PengaturanBayar: GlobalConfig = {
  slug: 'pengaturan-bayar',
  label: 'Pengaturan pembayaran',
  admin: {
    group: 'Pengaturan',
    description:
      'Rekening untuk transfer manual, aturan uang muka, dan batas waktu pembayaran. Pembayaran online (VA bank, e-wallet, QRIS) diaktifkan lewat kunci Midtrans di file .env.',
  },
  access: {
    read: stafSaja,
    update: developerSaja,
  },
  fields: [
    {
      type: 'collapsible',
      label: 'Sistem pembayaran: DP lalu pelunasan',
      admin: { initCollapsed: false },
      fields: [
        {
          name: 'persenDp',
          label: 'Uang muka (DP) default, %',
          type: 'number',
          defaultValue: 50,
          min: 10,
          max: 100,
          admin: {
            description:
              'Dipakai untuk pesanan baru. Tiap pesanan bisa diubah admin sebelum dikirim ke pembeli. Alurnya: DP dibayar setelah pembeli menyetujui harga final, sisanya dibayar setelah pemasangan selesai. 100 = pembeli hanya bisa bayar penuh.',
          },
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Batas waktu standar',
      admin: { initCollapsed: false },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'batasBayarJam',
              label: 'Batas bayar DP / bayar penuh (jam)',
              type: 'number',
              defaultValue: 48,
              min: 1,
              max: 336,
              admin: { description: 'Dihitung sejak tagihan dibuat. Lewat batas ini tagihan kedaluwarsa dan pembeli bisa membuat ulang.' },
            },
            {
              name: 'batasPelunasanHari',
              label: 'Batas bayar pelunasan (hari)',
              type: 'number',
              defaultValue: 7,
              min: 1,
              max: 60,
              admin: { description: 'Dihitung sejak pesanan ditandai "Selesai dipasang". Pembeli diingatkan lewat email sebelum dan sesudah jatuh tempo.' },
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'masaBerlakuPenawaranHari',
              label: 'Masa berlaku penawaran (hari)',
              type: 'number',
              defaultValue: 14,
              min: 1,
              max: 90,
              admin: { description: 'Dihitung sejak penawaran harga final dikirim. Setelah lewat, pembeli tidak bisa menyetujui sampai admin memperpanjang.' },
            },
            {
              name: 'pengingatJam',
              label: 'Kirim pengingat sebelum jatuh tempo (jam)',
              type: 'number',
              defaultValue: 24,
              min: 1,
              max: 168,
              admin: { description: 'Email pengingat otomatis ke pembeli untuk tagihan dan penawaran yang hampir habis.' },
            },
          ],
        },
      ],
    },
    {
      name: 'rekening',
      label: 'Rekening untuk transfer manual',
      type: 'array',
      admin: { description: 'Kosongkan bila tidak menerima transfer manual. Pastikan nomor rekening benar: ini yang dilihat pembeli.' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'bank', label: 'Bank', type: 'text', required: true, admin: { placeholder: 'BCA' } },
            { name: 'nomor', label: 'Nomor rekening', type: 'text', required: true },
            { name: 'atasNama', label: 'Atas nama', type: 'text', required: true },
          ],
        },
      ],
    },
    {
      name: 'petunjuk',
      label: 'Petunjuk tambahan untuk pembeli',
      type: 'textarea',
      admin: { description: 'Tampil di bawah daftar rekening. Contoh: "Cantumkan nomor invoice di berita transfer."' },
    },
  ],
}
