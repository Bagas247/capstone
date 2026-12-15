import { APIError, type CollectionConfig } from 'payload'

import { developerSaja, isStaf, stafSaja } from '@/access'
import { sisaTagihan, type StatusBayar } from '@/lib/bayar'
import { efekStatusBerubah } from '@/lib/pembayaran'
import { nomorInvoice } from '@/lib/rahasia'

export const STATUS_BAYAR_OPSI = [
  { label: 'Menunggu pembayaran', value: 'menunggu' },
  { label: 'Menunggu verifikasi admin', value: 'verifikasi' },
  { label: 'Lunas', value: 'lunas' },
  { label: 'Bukti ditolak', value: 'ditolak' },
  { label: 'Gagal', value: 'gagal' },
  { label: 'Kedaluwarsa', value: 'kedaluwarsa' },
  { label: 'Dibatalkan', value: 'batal' },
] as const

const tidakBisaDiubah = () => false

/** Satu tagihan (DP, pelunasan, atau pembayaran penuh) untuk satu pesanan. */
export const Pembayaran: CollectionConfig = {
  slug: 'pembayaran',
  labels: { singular: 'Pembayaran', plural: 'Pembayaran' },
  admin: {
    group: 'Penjualan',
    useAsTitle: 'nomor',
    defaultColumns: ['nomor', 'penawaran', 'jenis', 'jumlah', 'status', 'metode', 'createdAt'],
    listSearchableFields: ['nomor', 'orderIdGateway'],
    description:
      'Untuk menerima transfer manual: buka tagihan berstatus "Menunggu verifikasi admin", periksa bukti, lalu ubah status menjadi Lunas (atau Bukti ditolak + alasan).',
  },
  defaultSort: '-createdAt',
  access: {
    create: stafSaja, // tagihan dibuat sistem (server) atau admin yang mencatat pembayaran tunai
    read: ({ req }) => {
      if (!req.user) return false
      if (isStaf(req.user)) return true
      return { 'penawaran.pelanggan': { equals: req.user.id } }
    },
    update: stafSaja,
    delete: developerSaja,
  },
  hooks: {
    beforeValidate: [
      ({ data, operation, req }) => {
        if (operation !== 'create' || !data) return data
        data.nomor ||= nomorInvoice()
        if (data.metode === 'manual') {
          data.status = 'lunas'
          data.dibayarPada ||= new Date().toISOString()
          data.diverifikasiOleh = req.user?.name ?? req.user?.email ?? 'Admin'
        }
        data.status ||= 'menunggu'
        return data
      },
    ],
    beforeChange: [
      async ({ data, operation, originalDoc, req }) => {
        if (operation === 'create') {
          const id = typeof data.penawaran === 'object' ? data.penawaran?.id : data.penawaran
          const p = await req.payload.findByID({ collection: 'penawaran', id, depth: 0, overrideAccess: true, req }).catch(() => null)
          if (!p) throw new APIError('Pesanan tidak ditemukan.', 400)
          if (!(Number(p.hargaFinal) > 0)) throw new APIError('Isi "Harga final" di pesanan dulu sebelum membuat tagihan.', 400)
          const jumlah = Math.round(Number(data.jumlah))
          if (!Number.isFinite(jumlah) || jumlah < 1) throw new APIError('Jumlah tagihan tidak valid.', 400)
          if (jumlah > sisaTagihan(p.hargaFinal ?? 0, p.totalDibayar ?? 0)) {
            throw new APIError('Jumlah melebihi sisa tagihan pesanan ini.', 400)
          }
          data.jumlah = jumlah
          data.tenggat ||= new Date(Date.now() + 48 * 3600_000).toISOString()
          return data
        }

        const lama = originalDoc?.status as StatusBayar | undefined
        if (data.status && lama && data.status !== lama) {
          if (lama === 'lunas' && data.status !== 'batal') {
            throw new APIError('Pembayaran yang sudah lunas hanya bisa dibatalkan (misalnya karena dikembalikan).', 400)
          }
          if (data.status === 'ditolak' && !(data.alasanTolak ?? originalDoc?.alasanTolak)) {
            throw new APIError('Isi alasan penolakan supaya pembeli tahu apa yang harus diperbaiki.', 400)
          }
          if (data.status === 'lunas') {
            data.dibayarPada = originalDoc?.dibayarPada ?? new Date().toISOString()
            data.diverifikasiOleh ||= req.user?.name ?? req.user?.email ?? 'Admin'
          }
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        if (operation === 'update' && previousDoc?.status === doc.status) return
        await efekStatusBerubah(req.payload, doc, operation === 'create' ? null : (previousDoc?.status as StatusBayar), req)
      },
    ],
  },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'nomor', label: 'Nomor invoice', type: 'text', unique: true, index: true, admin: { readOnly: true } },
        { name: 'status', type: 'select', options: [...STATUS_BAYAR_OPSI], defaultValue: 'menunggu', required: true, index: true },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'penawaran',
          label: 'Pesanan',
          type: 'relationship',
          relationTo: 'penawaran',
          required: true,
          index: true,
          access: { update: tidakBisaDiubah },
        },
        {
          name: 'jenis',
          type: 'select',
          required: true,
          defaultValue: 'dp',
          access: { update: tidakBisaDiubah },
          options: [
            { label: 'Uang muka (DP)', value: 'dp' },
            { label: 'Pelunasan', value: 'pelunasan' },
            { label: 'Pembayaran penuh', value: 'lunas' },
          ],
        },
        { name: 'jumlah', label: 'Jumlah (Rp)', type: 'number', required: true, min: 1, access: { update: tidakBisaDiubah } },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'metode',
          label: 'Cara bayar',
          type: 'select',
          options: [
            { label: 'Pembayaran online (Midtrans)', value: 'midtrans' },
            { label: 'Transfer bank manual', value: 'transfer' },
            { label: 'Simulasi (uji coba)', value: 'simulasi' },
            { label: 'Dicatat admin (tunai / transfer)', value: 'manual' },
          ],
          admin: { description: 'Pilih "Dicatat admin" untuk mencatat pembayaran tunai/transfer yang diterima di luar website.' },
        },
        { name: 'metodeDetail', label: 'Detail (dari gateway)', type: 'text', admin: { readOnly: true } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'tenggat', label: 'Batas bayar', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, HH:mm' } } },
        {
          name: 'dibayarPada',
          label: 'Dibayar pada',
          type: 'date',
          admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, HH:mm' } },
        },
        { name: 'diverifikasiOleh', label: 'Diverifikasi oleh', type: 'text', admin: { readOnly: true } },
      ],
    },
    {
      name: 'bukti',
      label: 'Bukti transfer dari pembeli',
      type: 'upload',
      relationTo: 'bukti-bayar',
      admin: { readOnly: true },
    },
    { name: 'catatanPembeli', label: 'Catatan dari pembeli', type: 'textarea', admin: { readOnly: true } },
    {
      name: 'alasanTolak',
      label: 'Alasan penolakan (dibaca pembeli)',
      type: 'textarea',
      admin: { condition: (data) => data?.status === 'ditolak', description: 'Contoh: nominal tidak sesuai, foto buram.' },
    },
    // Pengingat otomatis (dikelola tugas berkala; mencegah email ganda)
    { name: 'pengingatKe', type: 'number', defaultValue: 0, admin: { hidden: true }, access: { update: tidakBisaDiubah } },
    { name: 'pengingatPada', type: 'date', admin: { hidden: true }, access: { update: tidakBisaDiubah } },
    // Teknis (gateway)
    { name: 'orderIdGateway', type: 'text', index: true, admin: { readOnly: true, position: 'sidebar', description: 'ID transaksi di Midtrans' } },
    { name: 'snapToken', type: 'text', admin: { hidden: true } },
    { name: 'redirectUrl', type: 'text', admin: { hidden: true } },
    { name: 'gatewayDibuat', type: 'date', admin: { hidden: true } },
    {
      name: 'logGateway',
      label: 'Catatan terakhir dari gateway',
      type: 'json',
      access: { read: ({ req }) => isStaf(req.user), update: ({ req }) => isStaf(req.user) },
      admin: { readOnly: true, position: 'sidebar' },
    },
  ],
}
