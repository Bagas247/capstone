import crypto from 'crypto'
import { APIError, type CollectionConfig } from 'payload'

import { developerSaja, isDeveloper, isStaf, stafSaja } from '@/access'
import { sisaTagihan } from '@/lib/bayar'
import { bolehLewat, ipDari } from '@/lib/batas'
import { hitungGaransi } from '@/lib/garansi'
import { susunItem } from '@/lib/item'
import { kabarkanPembeli, kabarkanStaf, rp, urlAdminPenawaran } from '@/lib/notifikasi'
import { periksaJadwalPasang } from '@/lib/pasang'
import { ambilLayanan, ambilPengaturan, buatTagihan, catatSistem } from '@/lib/pembayaran'
import { rentangHari, kunciHari, tambahHari, tglJam, tglPanjang } from '@/lib/waktu'

export const STATUS_PENAWARAN = [
  { label: 'Baru masuk', value: 'baru' },
  { label: 'Sedang ditinjau', value: 'dihubungi' },
  { label: 'Jadwal survei', value: 'survei' },
  { label: 'Penawaran dikirim', value: 'dikirim' },
  { label: 'Deal / produksi', value: 'deal' },
  { label: 'Selesai dipasang', value: 'selesai' },
  { label: 'Batal', value: 'batal' },
] as const

const hanyaStaf = ({ req }: { req: { user?: unknown } }) => isStaf(req.user as { roles?: string[] } | null)
/** Kolom yang hanya boleh diubah sistem (server), tidak lewat panel admin maupun API publik. */
const hanyaSistem = () => false
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Konteks yang diset server saat pembeli/admin mengubah isi pesanan lewat halaman "Ubah pesanan". */
type KonteksUbah = { revisiPesanan?: boolean; ubahItem?: boolean }

const waktuMs = (v: unknown) => (v ? new Date(v as string).getTime() : null)

/** Pesan yang dicatat di percakapan setiap kali status pesanan berubah. */
const KABAR_STATUS: Record<string, string> = {
  dihubungi: 'Permintaan Anda sedang ditinjau oleh tim kami.',
  survei: 'Jadwal survei lokasi sudah ditetapkan.',
  dikirim: 'Penawaran dengan harga final sudah siap. Buka halaman pesanan untuk meninjau, lalu setujui bila sudah cocok.',
  deal: 'Pesanan Anda masuk tahap produksi.',
  selesai: 'Pekerjaan Anda sudah selesai dipasang.',
  batal: 'Pesanan ini dibatalkan.',
}

export const Penawaran: CollectionConfig = {
  slug: 'penawaran',
  labels: { singular: 'Pesanan / penawaran', plural: 'Pesanan & penawaran' },
  admin: {
    group: 'Penjualan',
    useAsTitle: 'nomor',
    defaultColumns: ['nomor', 'nama', 'email', 'estimasi', 'hargaFinal', 'status', 'statusBayar', 'jadwalPasang', 'createdAt'],
    listSearchableFields: ['nomor', 'nama', 'email', 'whatsapp', 'alamat'],
  },
  defaultSort: '-createdAt',
  access: {
    create: () => true, // tamu boleh minta penawaran tanpa daftar
    read: ({ req }) => {
      if (!req.user) return false
      if (isStaf(req.user)) return true
      return { pelanggan: { equals: req.user.id } }
    },
    update: stafSaja,
    delete: developerSaja,
  },
  hooks: {
    beforeValidate: [
      ({ data, operation, req }) => {
        if (operation !== 'create' || !data) return data
        if (data.situs) throw new APIError('Permintaan ditolak.', 400) // honeypot: diisi bot
        if (!isStaf(req.user) && !bolehLewat(`penawaran:${ipDari(req.headers)}`, 6, 10 * 60_000)) {
          throw new APIError('Terlalu banyak permintaan dari jaringan ini. Coba lagi 10 menit lagi.', 429)
        }
        // Email dipakai untuk semua kabar (penawaran, tagihan, pesan), jadi wajib bagi pembeli.
        const email = String(data.email ?? (!isStaf(req.user) ? req.user?.email : '') ?? '').trim().toLowerCase()
        if (!isStaf(req.user) && !EMAIL.test(email)) throw new APIError('Isi alamat email yang benar. Kabar pesanan dikirim ke sana.', 400)
        data.email = email || undefined
        return data
      },
    ],
    beforeChange: [
      async ({ data, operation, req, originalDoc }) => {
        if (operation === 'update') {
          const ctx = (req.context ?? {}) as KonteksUbah
          // Isi pesanan hanya berubah lewat jalur resmi "Ubah pesanan" (yang menghitung ulang harga di server).
          if (!ctx.ubahItem) {
            delete data.items
            delete data.estimasi
          }
          const statusLama = originalDoc?.status as string | undefined
          const statusBaru = data.status && data.status !== statusLama ? (data.status as string) : null
          const status = (data.status ?? statusLama) as string | undefined

          // Perubahan status yang membutuhkan harga final
          if (statusBaru && ['dikirim', 'deal', 'selesai'].includes(statusBaru)) {
            const final = Number(data.hargaFinal ?? originalDoc?.hargaFinal)
            if (!(final > 0)) throw new APIError('Isi "Harga final" dulu sebelum mengubah status ke ' + statusBaru + '.', 400)
          }
          // Setelah pembeli menyetujui, angka yang disetujui tidak boleh berubah diam-diam.
          if (originalDoc?.disetujuiPada && !ctx.revisiPesanan) {
            if (data.hargaFinal !== undefined && Number(data.hargaFinal) !== Number(originalDoc.hargaFinal)) {
              throw new APIError('Harga final sudah disetujui pembeli dan tidak bisa diubah. Untuk mengubahnya, pakai "Ubah pesanan" (hanya bisa sebelum ada pembayaran) atau hubungi pembeli lewat percakapan.', 400)
            }
            if (data.persenDp !== undefined && Number(data.persenDp) !== Number(originalDoc.persenDp)) {
              throw new APIError('Persentase DP sudah disetujui pembeli dan tidak bisa diubah.', 400)
            }
          }
          if (statusLama === 'batal' && statusBaru && !isDeveloper(req.user)) {
            throw new APIError('Pesanan yang sudah dibatalkan tidak bisa dibuka kembali. Minta pembeli membuat pesanan baru (atau hubungi developer).', 400)
          }
          if (statusBaru === 'selesai' && statusLama !== 'deal') {
            throw new APIError('Pesanan hanya bisa ditandai selesai setelah berstatus "Deal / produksi" (pembayaran pertama sudah diterima).', 400)
          }

          // Tanggal serah terima = awal garansi. Diisi sistem saat selesai (boleh dikoreksi admin), dikosongkan bila dibuka lagi.
          if (statusBaru === 'selesai') {
            const eksplisit = data.tanggalSelesai && waktuMs(data.tanggalSelesai) !== waktuMs(originalDoc?.tanggalSelesai)
            if (!eksplisit) data.tanggalSelesai = new Date().toISOString()
          } else if (statusBaru && statusLama === 'selesai') {
            data.tanggalSelesai = null
          }

          // Masa berlaku penawaran dihitung sejak penawaran dikirim (kecuali admin mengisi tanggal sendiri).
          if (statusBaru === 'dikirim') {
            const eksplisit = data.berlakuSampai && waktuMs(data.berlakuSampai) !== waktuMs(originalDoc?.berlakuSampai)
            if (!eksplisit) {
              const set = await ambilPengaturan(req.payload, req)
              data.berlakuSampai = tambahHari(new Date(), set.masaBerlakuPenawaranHari).toISOString()
            }
          }

          // Jadwal pemasangan: hanya setelah deal, tidak di masa lalu, dan tidak melebihi kapasitas harian.
          if (data.jadwalPasang !== undefined && waktuMs(data.jadwalPasang) !== waktuMs(originalDoc?.jadwalPasang)) {
            if (data.jadwalPasang) {
              const jadwal = new Date(data.jadwalPasang as string)
              const { dari, sampai } = rentangHari(kunciHari(jadwal))
              const [layanan, lain] = await Promise.all([
                ambilLayanan(req.payload, req),
                req.payload.count({
                  collection: 'penawaran',
                  where: {
                    and: [
                      { status: { in: ['deal', 'selesai'] } },
                      { jadwalPasang: { greater_than_equal: dari.toISOString() } },
                      { jadwalPasang: { less_than_equal: sampai.toISOString() } },
                      ...(originalDoc?.id ? [{ id: { not_equals: originalDoc.id } }] : []),
                    ],
                  },
                  overrideAccess: true,
                  req,
                }),
              ])
              const galat = periksaJadwalPasang({ jadwal, status, jumlahLainHariItu: lain.totalDocs, kapasitas: layanan.kapasitasPasangPerHari })
              if (galat) throw new APIError(galat, 400)
            }
            // Jadwal baru = pembeli perlu konfirmasi ulang dan pengingat dikirim ulang.
            data.jadwalPasangDikonfirmasi = null
            data.permintaanJadwalUlang = null
            data.pengingatPasangPada = null
          }

          // Catat perubahan status ke riwayat (kecuali sistem sudah mencatatnya sendiri)
          if (data.status && originalDoc?.status !== data.status) {
            const riwayat = Array.isArray(data.riwayatStatus) ? data.riwayatStatus : null
            const sudah = riwayat?.at(-1)?.status === data.status
            if (!sudah) {
              data.riwayatStatus = [
                ...((originalDoc?.riwayatStatus as object[]) ?? []),
                { status: data.status, waktu: new Date().toISOString(), oleh: req.user?.name ?? req.user?.email ?? '-' },
              ]
            }
          }
          return data
        }

        const { items, total } = await susunItem(req.payload, Array.isArray(data.items) ? data.items : [], req)

        const t = new Date()
        const kode = `${String(t.getFullYear()).slice(2)}${String(t.getMonth() + 1).padStart(2, '0')}${String(t.getDate()).padStart(2, '0')}`
        const status = isStaf(req.user) && data.status ? data.status : 'baru'
        const pengaturan = await ambilPengaturan(req.payload, req)
        return {
          ...data,
          items,
          nomor: `PNW-${kode}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
          token: crypto.randomBytes(16).toString('base64url'),
          estimasi: total,
          // Tamu tidak boleh menautkan permintaan ke akun orang lain; hanya staf yang boleh mengisi manual (temuan T-1).
          pelanggan: !req.user ? undefined : isStaf(req.user) ? data.pelanggan : req.user.id,
          status,
          riwayatStatus: [{ status, waktu: t.toISOString(), oleh: data.nama ?? '-' }],
          // kolom internal tidak boleh diisi dari luar
          hargaFinal: isStaf(req.user) ? data.hargaFinal : undefined,
          jadwalSurvei: isStaf(req.user) ? data.jadwalSurvei : undefined,
          jadwalPasang: undefined,
          timPasang: undefined,
          catatanPasang: undefined,
          berlakuSampai: undefined,
          tanggalSelesai: undefined,
          persenDp: isStaf(req.user) && data.persenDp ? data.persenDp : pengaturan.persenDp,
          disetujuiPada: undefined,
          pilihanBayar: undefined,
          totalDibayar: 0,
          statusBayar: 'belum',
          revisi: 0,
        }
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        const payload = req.payload
        const ctx = (req.context ?? {}) as KonteksUbah
        const info = { nomor: doc.nomor, token: doc.token, email: doc.email, nama: doc.nama }

        if (operation === 'create') {
          const ringkas = ((doc.items as { ringkasan: string }[]) ?? []).map((i) => i.ringkasan).join('\n\n')
          await catatSistem(payload, doc.id, 'Permintaan penawaran Anda sudah kami terima. Tim kami akan meninjau dan memberi kabar di halaman ini.', req)
          await kabarkanPembeli(
            payload,
            info,
            `Permintaan ${doc.nomor} diterima`,
            `Permintaan penawaran Anda sudah masuk.\nEstimasi: ${rp(doc.estimasi ?? 0)} (harga final ditetapkan setelah survei).\n\nSimpan tautan di bawah: dari sana Anda bisa memantau status, mengubah pesanan sebelum harga final disepakati, menyetujui penawaran, membayar, dan berkirim pesan dengan tim kami.`,
          )
          await kabarkanStaf(
            payload,
            `Penawaran baru ${doc.nomor} dari ${doc.nama}`,
            `${doc.nama} (${doc.email ?? '-'}${doc.whatsapp ? `, ${doc.whatsapp}` : ''})\n${doc.alamat ?? ''}\n\n${ringkas}\n\nEstimasi: ${rp(doc.estimasi ?? 0)}`,
            urlAdminPenawaran(doc.id),
          )
          return
        }

        // --- pembaruan ---
        const statusBerubah = previousDoc?.status !== doc.status
        const survei = doc.jadwalSurvei && waktuMs(doc.jadwalSurvei) !== waktuMs(previousDoc?.jadwalSurvei)
        const pasangBerubah = waktuMs(doc.jadwalPasang) !== waktuMs(previousDoc?.jadwalPasang)
        const sisa = sisaTagihan(doc.hargaFinal ?? 0, doc.totalDibayar ?? 0)

        // Perubahan status akibat "Ubah pesanan" sudah dijelaskan sendiri oleh jalur itu.
        if (statusBerubah && KABAR_STATUS[doc.status ?? ''] && !ctx.revisiPesanan) {
          let isi = KABAR_STATUS[doc.status ?? '']
          if (doc.status === 'dikirim') {
            isi += ` Harga final: ${rp(doc.hargaFinal ?? 0)}${doc.berlakuSampai ? `, berlaku sampai ${tglPanjang(doc.berlakuSampai)}` : ''}.`
          }
          if (doc.status === 'selesai') {
            const g = hitungGaransi({ status: doc.status, statusBayar: doc.statusBayar, tanggalSelesai: doc.tanggalSelesai, items: doc.items as { namaProduk?: string | null; jaminan?: unknown }[] })
            if (sisa > 0) {
              const set = await ambilPengaturan(payload, req)
              isi += ` Sisa pembayaran ${rp(sisa)}: tagihan pelunasan terbit otomatis dan jatuh tempo ${set.batasPelunasanHari} hari lagi. Garansi aktif setelah lunas.`
            } else if (g.fase === 'aktif') {
              isi += ` Pesanan sudah lunas; garansi aktif sampai ${tglPanjang(g.berakhirTerakhir)}.`
            }
          }
          await catatSistem(payload, doc.id, isi, req)
          if (doc.status !== 'deal') {
            const label = STATUS_PENAWARAN.find((s) => s.value === doc.status)?.label ?? doc.status
            await kabarkanPembeli(payload, info, `Status pesanan ${doc.nomor}: ${label}`, `${isi}${doc.pesanUntukPembeli ? `\n\nPesan dari tim:\n${doc.pesanUntukPembeli}` : ''}`)
          }
        }
        if (survei) {
          const kapan = tglJam(doc.jadwalSurvei)
          await catatSistem(payload, doc.id, `Survei dijadwalkan ${kapan}.`, req)
          if (!(statusBerubah && doc.status === 'survei')) {
            await kabarkanPembeli(payload, info, `Jadwal survei ${doc.nomor}`, `Survei lokasi dijadwalkan ${kapan}.`)
          }
        }

        // Jadwal pemasangan ditetapkan, diubah, atau dibatalkan.
        if (pasangBerubah) {
          if (doc.jadwalPasang) {
            const rincian = `Pemasangan dijadwalkan ${tglJam(doc.jadwalPasang)}${doc.timPasang ? ` oleh ${doc.timPasang}` : ''}.${doc.catatanPasang ? ` Catatan: ${doc.catatanPasang}` : ''}`
            await catatSistem(payload, doc.id, `${rincian} Mohon konfirmasi kehadiran di halaman pesanan.`, req)
            await kabarkanPembeli(
              payload,
              info,
              `Jadwal pemasangan ${doc.nomor}`,
              `${rincian}\n\nPastikan lokasi sudah siap dan ada yang menerima tim kami. Konfirmasi jadwal ini, atau ajukan jadwal lain, lewat halaman pesanan.`,
            )
          } else if (previousDoc?.jadwalPasang) {
            await catatSistem(payload, doc.id, 'Jadwal pemasangan dibatalkan. Jadwal baru akan diinformasikan di halaman ini.', req)
            await kabarkanPembeli(payload, info, `Jadwal pemasangan ${doc.nomor} dibatalkan`, 'Jadwal pemasangan sebelumnya dibatalkan. Kami akan mengabari jadwal yang baru.')
          }
        }

        // Pekerjaan selesai: tagih sisa pembayaran otomatis (jatuh tempo sesuai Pengaturan pembayaran).
        if (statusBerubah && doc.status === 'selesai' && doc.disetujuiPada && sisa > 0) {
          await buatTagihan(payload, doc.id, 'pelunasan', req).catch((e) => payload.logger.error({ err: e, msg: 'Gagal membuat tagihan pelunasan otomatis' }))
        }
        // Dibatalkan admin: tutup tagihan yang belum dibayar, dan ingatkan tim bila sudah ada uang masuk.
        if (statusBerubah && doc.status === 'batal') {
          const terbuka = await payload.find({
            collection: 'pembayaran',
            where: { and: [{ penawaran: { equals: doc.id } }, { status: { in: ['menunggu', 'ditolak'] } }] },
            pagination: false,
            depth: 0,
            overrideAccess: true,
            req,
          })
          for (const d of terbuka.docs) await payload.update({ collection: 'pembayaran', id: d.id, data: { status: 'batal' }, overrideAccess: true, req })
          if ((doc.totalDibayar ?? 0) > 0) {
            await kabarkanStaf(
              payload,
              `Pesanan ${doc.nomor} dibatalkan, ada uang masuk ${rp(doc.totalDibayar ?? 0)}`,
              `${doc.nama} sudah membayar ${rp(doc.totalDibayar ?? 0)}. Proses pengembalian dana sesuai kesepakatan, lalu ubah status pembayaran yang dikembalikan menjadi "Dibatalkan" di menu Pembayaran supaya laporan uang masuk akurat.${doc.alasanBatal ? `\nAlasan: ${doc.alasanBatal}` : ''}`,
              urlAdminPenawaran(doc.id),
            )
          }
        }
      },
    ],
  },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'nomor', label: 'Nomor', type: 'text', index: true, admin: { readOnly: true }, access: { update: hanyaSistem } },
        { name: 'status', type: 'select', options: [...STATUS_PENAWARAN], defaultValue: 'baru', access: { update: hanyaStaf } },
        {
          name: 'statusBayar',
          label: 'Pembayaran',
          type: 'select',
          defaultValue: 'belum',
          index: true,
          options: [
            { label: 'Belum dibayar', value: 'belum' },
            { label: 'DP terbayar', value: 'dp' },
            { label: 'Lunas', value: 'lunas' },
          ],
          admin: { readOnly: true },
          access: { update: hanyaSistem },
        },
      ],
    },
    {
      name: 'suratPenawaran',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/TautanSurat#TautanSurat' } },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Pesanan',
          fields: [
            {
              name: 'items',
              label: 'Item pesanan',
              type: 'array',
              admin: { readOnly: true, description: 'Untuk mengubah isi pesanan pakai tombol "Ubah isi pesanan" di atas: harga dihitung ulang otomatis dan pembeli dikabari.' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'produk', type: 'relationship', relationTo: 'produk', required: true },
                    { name: 'namaProduk', label: 'Nama produk', type: 'text' },
                  ],
                },
                { name: 'ringkasan', label: 'Rincian', type: 'textarea' },
                {
                  type: 'row',
                  fields: [
                    { name: 'hargaSatuan', label: 'Harga satuan (Rp)', type: 'number' },
                    { name: 'subtotal', label: 'Subtotal (Rp)', type: 'number' },
                  ],
                },
                { name: 'konfigurasi', type: 'json', admin: { hidden: true } },
                { name: 'jaminan', type: 'json', admin: { hidden: true } },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'estimasi',
                  label: 'Total estimasi (Rp)',
                  type: 'number',
                  admin: { readOnly: true, description: 'Dihitung otomatis dari daftar harga saat permintaan dibuat atau diubah.' },
                  access: { update: hanyaSistem },
                },
                { name: 'revisi', label: 'Jumlah revisi isi pesanan', type: 'number', defaultValue: 0, admin: { readOnly: true }, access: { update: hanyaSistem } },
              ],
            },
            { name: 'desain', label: 'Gambar desain dari showroom', type: 'upload', relationTo: 'desain', admin: { readOnly: true } },
          ],
        },
        {
          label: 'Pemesan',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'nama', label: 'Nama pemesan', type: 'text', required: true, maxLength: 80 },
                { name: 'email', label: 'Email', type: 'email', index: true },
              ],
            },
            {
              name: 'whatsapp',
              label: 'No. HP (opsional)',
              type: 'text',
              validate: (v: unknown) =>
                !v || (typeof v === 'string' && /^(\+?62|0)8[0-9]{7,12}$/.test(v.replace(/[\s-]/g, '')))
                  ? true
                  : 'Nomor HP tidak valid. Contoh: 0812 3456 7890',
            },
            { name: 'alamat', label: 'Alamat / lokasi pemasangan', type: 'text', maxLength: 200 },
            { name: 'catatan', label: 'Catatan pemesan', type: 'textarea', maxLength: 1000 },
            {
              name: 'pelanggan',
              label: 'Akun pembeli',
              type: 'relationship',
              relationTo: 'users',
              admin: { readOnly: true },
              access: { update: hanyaStaf },
            },
          ],
        },
        {
          label: 'Tindak lanjut',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'jadwalSurvei',
                  label: 'Jadwal survei',
                  type: 'date',
                  admin: { date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, HH:mm' } },
                  access: { update: hanyaStaf },
                },
                {
                  name: 'hargaFinal',
                  label: 'Harga final setelah survei (Rp)',
                  type: 'number',
                  min: 0,
                  admin: { description: 'Isi, lalu ubah status ke "Penawaran dikirim". Pembeli bisa menyetujui & membayar setelah itu.' },
                  access: { update: hanyaStaf },
                },
              ],
            },
            {
              name: 'berlakuSampai',
              label: 'Penawaran berlaku sampai',
              type: 'date',
              admin: {
                date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, HH:mm' },
                description: 'Terisi otomatis saat penawaran dikirim (sesuai Pengaturan pembayaran). Ubah tanggalnya untuk memperpanjang bila pembeli minta waktu.',
              },
              access: { update: hanyaStaf },
            },
            {
              name: 'pesanUntukPembeli',
              label: 'Catatan di surat penawaran',
              type: 'textarea',
              admin: { description: 'Tampil di halaman pesanan pembeli dan surat penawaran. Untuk bertukar pesan, pakai tab Percakapan.' },
              access: { update: hanyaStaf, create: hanyaStaf },
            },
            {
              name: 'catatanAdmin',
              label: 'Catatan internal (tidak terlihat pembeli)',
              type: 'textarea',
              access: { read: hanyaStaf, create: hanyaStaf, update: hanyaStaf },
            },
            {
              name: 'alasanBatal',
              label: 'Alasan pembatalan',
              type: 'text',
              maxLength: 300,
              admin: { condition: (data) => data?.status === 'batal' },
              access: { update: hanyaStaf },
            },
            {
              name: 'riwayatStatus',
              label: 'Riwayat status',
              type: 'array',
              admin: { readOnly: true, initCollapsed: true },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'status', type: 'text' },
                    { name: 'waktu', type: 'date', admin: { date: { displayFormat: 'd MMM yyyy, HH:mm' } } },
                    { name: 'oleh', type: 'text' },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Pemasangan & garansi',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'jadwalPasang',
                  label: 'Jadwal pemasangan',
                  type: 'date',
                  admin: {
                    date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, HH:mm' },
                    description: 'Bisa diisi setelah pesanan berstatus "Deal / produksi". Pembeli langsung dikabari dan diminta konfirmasi. Sistem menolak tanggal yang melebihi kapasitas harian.',
                  },
                  access: { update: hanyaStaf },
                },
                { name: 'timPasang', label: 'Tim / teknisi pemasang', type: 'text', maxLength: 80, access: { update: hanyaStaf } },
              ],
            },
            {
              name: 'catatanPasang',
              label: 'Catatan pemasangan untuk pembeli',
              type: 'textarea',
              maxLength: 500,
              admin: { description: 'Terlihat pembeli. Contoh: "Mohon sediakan listrik dan akses lantai 2."' },
              access: { update: hanyaStaf },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'jadwalPasangDikonfirmasi',
                  label: 'Jadwal dikonfirmasi pembeli pada',
                  type: 'date',
                  admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, HH:mm' } },
                  access: { update: hanyaSistem },
                },
                {
                  name: 'tanggalSelesai',
                  label: 'Tanggal serah terima (awal garansi)',
                  type: 'date',
                  admin: {
                    date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, HH:mm' },
                    description: 'Terisi otomatis saat status diubah ke "Selesai dipasang". Koreksi di sini bila tanggal serah terima sebenarnya berbeda.',
                  },
                  access: { update: hanyaStaf },
                },
              ],
            },
            {
              name: 'permintaanJadwalUlang',
              label: 'Permintaan jadwal lain dari pembeli',
              type: 'textarea',
              admin: { readOnly: true, description: 'Pembeli meminta jadwal lain. Tetapkan jadwal baru di atas; permintaan ini otomatis dikosongkan.' },
              access: { update: hanyaSistem },
            },
            { name: 'pengingatPasangPada', type: 'date', admin: { hidden: true }, access: { update: hanyaSistem } },
            { name: 'pengingatBerlakuPada', type: 'date', admin: { hidden: true }, access: { update: hanyaSistem } },
          ],
        },
        {
          label: 'Pembayaran',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'persenDp',
                  label: 'Uang muka (DP), %',
                  type: 'number',
                  min: 10,
                  max: 100,
                  access: { update: hanyaStaf },
                  admin: { description: '100 = pembeli hanya bisa bayar penuh.' },
                },
                {
                  name: 'totalDibayar',
                  label: 'Sudah dibayar (Rp)',
                  type: 'number',
                  defaultValue: 0,
                  admin: { readOnly: true, description: 'Dihitung otomatis dari tagihan berstatus Lunas. Untuk mencatat pembayaran tunai, buat data di menu Pembayaran dengan cara bayar "Dicatat admin".' },
                  access: { update: hanyaSistem },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'disetujuiPada', label: 'Disetujui pembeli pada', type: 'date', admin: { readOnly: true, date: { displayFormat: 'd MMM yyyy, HH:mm' } }, access: { update: hanyaSistem } },
                {
                  name: 'pilihanBayar',
                  label: 'Pilihan pembeli',
                  type: 'select',
                  options: [
                    { label: 'DP dulu, sisanya setelah pemasangan', value: 'dp' },
                    { label: 'Bayar lunas sekarang', value: 'lunas' },
                  ],
                  admin: { readOnly: true },
                  access: { update: hanyaSistem },
                },
              ],
            },
            {
              name: 'daftarPembayaran',
              label: 'Tagihan & pembayaran',
              type: 'join',
              collection: 'pembayaran',
              on: 'penawaran',
              defaultSort: '-createdAt',
              admin: { defaultColumns: ['nomor', 'jenis', 'jumlah', 'status', 'metode'] },
            },
          ],
        },
        {
          label: 'Percakapan',
          fields: [
            {
              name: 'percakapan',
              type: 'ui',
              admin: { components: { Field: '@/components/admin/Percakapan#Percakapan' } },
            },
          ],
        },
      ],
    },
    // Tersembunyi
    { name: 'token', type: 'text', index: true, admin: { hidden: true }, access: { update: hanyaSistem } },
    {
      name: 'situs',
      type: 'text',
      admin: { hidden: true },
      validate: (v: unknown) => (!v ? true : 'Permintaan ditolak.'),
    },
  ],
}
