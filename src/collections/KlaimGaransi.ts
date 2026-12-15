import { APIError, type CollectionConfig } from 'payload'

import { developerSaja, isStaf, stafSaja } from '@/access'
import { LABEL_STATUS_KLAIM, type StatusKlaim } from '@/lib/garansi'
import { kabarkanPembeli, kabarkanStaf, urlAdmin } from '@/lib/notifikasi'
import { catatSistem } from '@/lib/pembayaran'
import { tglJam } from '@/lib/waktu'

export const STATUS_KLAIM_OPSI = (Object.entries(LABEL_STATUS_KLAIM) as [StatusKlaim, string][]).map(([value, label]) => ({ label, value }))

const idDari = (v: number | { id: number }) => (typeof v === 'object' ? v.id : v)

/**
 * Klaim garansi dari pembeli. Pembeli mengajukan lewat halaman pesanan (server yang menyimpan dan memeriksa
 * bahwa garansi masih aktif); tim menanganinya di panel dan setiap perubahan dikabarkan ke pembeli.
 */
export const KlaimGaransi: CollectionConfig = {
  slug: 'klaim-garansi',
  labels: { singular: 'Klaim garansi', plural: 'Klaim garansi' },
  admin: {
    group: 'Penjualan',
    useAsTitle: 'nomor',
    defaultColumns: ['nomor', 'penawaran', 'namaItem', 'judul', 'status', 'createdAt'],
    listSearchableFields: ['nomor', 'judul', 'namaItem'],
    description: 'Klaim kerusakan dari pembeli selama garansi aktif. Ubah status dan tulis tanggapan: pembeli otomatis dikabari lewat percakapan dan email.',
  },
  defaultSort: '-createdAt',
  access: {
    create: stafSaja, // klaim pembeli dibuat oleh server setelah memeriksa garansi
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
      ({ data, operation, originalDoc, req }) => {
        if (operation === 'create') {
          data.status = data.status || 'baru'
          return data
        }
        const lama = originalDoc?.status as StatusKlaim | undefined
        if (data.status && lama && data.status !== lama) {
          if (data.status === 'ditolak' && !(data.tanggapan ?? originalDoc?.tanggapan)) {
            throw new APIError('Tulis tanggapan (alasan) supaya pembeli tahu kenapa klaim tidak dapat diproses.', 400)
          }
          if (data.status === 'dijadwalkan' && !(data.jadwalPerbaikan ?? originalDoc?.jadwalPerbaikan)) {
            throw new APIError('Isi "Jadwal perbaikan" sebelum mengubah status ke Perbaikan dijadwalkan.', 400)
          }
          data.ditanganiOleh = req.user?.name ?? req.user?.email ?? 'Admin'
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        const payload = req.payload
        const penawaranId = idDari(doc.penawaran as number | { id: number })
        const p = await payload.findByID({ collection: 'penawaran', id: penawaranId, depth: 0, overrideAccess: true, req }).catch(() => null)
        if (!p) return
        const info = { nomor: p.nomor, token: p.token, email: p.email, nama: p.nama }

        if (operation === 'create') {
          await catatSistem(payload, p.id, `Klaim garansi ${doc.nomor} diterima: "${doc.judul}". Tim kami akan meninjau dan menanggapi di halaman ini.`, req)
          await kabarkanPembeli(payload, info, `Klaim garansi ${doc.nomor} diterima`, `Klaim garansi Anda untuk "${doc.namaItem ?? 'pesanan'}" sudah masuk.\n"${doc.judul}"\n\nKami akan meninjaunya dan menanggapi lewat halaman pesanan dan email ini.`)
          await kabarkanStaf(payload, `Klaim garansi baru ${doc.nomor} (${p.nomor})`, `${p.nama} mengajukan klaim untuk ${doc.namaItem ?? 'pesanan'}:\n"${doc.judul}"\n\n${doc.deskripsi}`, urlAdmin('klaim-garansi', doc.id))
          return
        }

        const statusBerubah = previousDoc?.status !== doc.status
        const jadwalBerubah = !!doc.jadwalPerbaikan && doc.jadwalPerbaikan !== previousDoc?.jadwalPerbaikan
        if (!statusBerubah && !jadwalBerubah) return

        const label = LABEL_STATUS_KLAIM[(doc.status ?? 'baru') as StatusKlaim]
        const jadwal = doc.jadwalPerbaikan ? `\nJadwal perbaikan: ${tglJam(doc.jadwalPerbaikan)}.` : ''
        const tanggapan = doc.tanggapan ? `\nTanggapan tim: ${doc.tanggapan}` : ''
        await catatSistem(payload, p.id, `Klaim garansi ${doc.nomor}: ${label}.${jadwal}${tanggapan}`.replace(/\n/g, ' '), req)
        await kabarkanPembeli(payload, info, `Klaim garansi ${doc.nomor}: ${label}`, `Status klaim "${doc.judul}" sekarang: ${label}.${jadwal}${tanggapan}`)
      },
    ],
  },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'nomor', label: 'Nomor klaim', type: 'text', unique: true, index: true, admin: { readOnly: true } },
        { name: 'status', type: 'select', options: STATUS_KLAIM_OPSI, defaultValue: 'baru', required: true, index: true },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'penawaran', label: 'Pesanan', type: 'relationship', relationTo: 'penawaran', required: true, index: true, access: { update: () => false } },
        { name: 'namaItem', label: 'Produk yang diklaim', type: 'text', access: { update: () => false } },
      ],
    },
    { name: 'judul', label: 'Ringkasan masalah', type: 'text', required: true, maxLength: 120, access: { update: () => false } },
    { name: 'deskripsi', label: 'Penjelasan dari pembeli', type: 'textarea', required: true, maxLength: 2000, access: { update: () => false } },
    {
      name: 'foto',
      label: 'Foto kerusakan dari pembeli',
      type: 'array',
      maxRows: 4,
      access: { update: () => false },
      admin: { readOnly: true },
      fields: [{ name: 'berkas', type: 'upload', relationTo: 'bukti-bayar', required: true }],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'jadwalPerbaikan',
          label: 'Jadwal perbaikan / pemeriksaan',
          type: 'date',
          admin: { date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, HH:mm' } },
        },
        { name: 'ditanganiOleh', label: 'Ditangani oleh', type: 'text', admin: { readOnly: true } },
      ],
    },
    {
      name: 'tanggapan',
      label: 'Tanggapan untuk pembeli',
      type: 'textarea',
      maxLength: 1500,
      admin: { description: 'Dibaca pembeli di halaman pesanan dan email. Wajib diisi bila klaim ditolak.' },
    },
  ],
}
