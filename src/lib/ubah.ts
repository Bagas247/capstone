import 'server-only'

import { bolehUbahItem, bolehUbahKontak } from './bayar'
import { susunItem } from './item'
import { kabarkanPembeli, kabarkanStaf, rp, urlAdminPenawaran } from './notifikasi'
import { batalkanTerbuka, catatSistem, GalatBayar } from './pembayaran'
import type { Akses } from './pesanan'
import { selisihItem } from './selisih'

export type PerubahanMasuk = {
  kontak?: { nama?: unknown; whatsapp?: unknown; alamat?: unknown; catatan?: unknown }
  items?: { produk?: unknown; konfigurasi?: unknown }[]
}

const NOMOR_HP = /^(\+?62|0)8[0-9]{7,12}$/
const teks = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

const pelaku = (a: Akses) => (a.peran === 'staf' ? `tim kami (${a.user?.name ?? a.user?.email ?? 'admin'})` : `pembeli (${a.penawaran.nama})`)

/** Rapikan dan periksa data pemesan. Hanya kolom yang berubah yang dikembalikan. */
const periksaKontak = (masuk: NonNullable<PerubahanMasuk['kontak']>, lama: Akses['penawaran']) => {
  const hasil: { nama?: string; whatsapp?: string | null; alamat?: string | null; catatan?: string | null } = {}
  const ubah: string[] = []

  if (masuk.nama !== undefined) {
    const nama = teks(masuk.nama)
    if (!nama) throw new GalatBayar('Nama tidak boleh kosong.')
    if (nama.length > 80) throw new GalatBayar('Nama maksimal 80 huruf.')
    if (nama !== lama.nama) {
      hasil.nama = nama
      ubah.push('nama')
    }
  }
  if (masuk.whatsapp !== undefined) {
    const hp = teks(masuk.whatsapp).replace(/[\s-]/g, '')
    if (hp && !NOMOR_HP.test(hp)) throw new GalatBayar('Nomor HP tidak valid. Contoh: 0812 3456 7890')
    if (hp !== (lama.whatsapp ?? '')) {
      hasil.whatsapp = hp || null
      ubah.push('nomor HP')
    }
  }
  if (masuk.alamat !== undefined) {
    const alamat = teks(masuk.alamat)
    if (alamat.length > 200) throw new GalatBayar('Alamat maksimal 200 huruf.')
    if (alamat !== (lama.alamat ?? '')) {
      hasil.alamat = alamat || null
      ubah.push('alamat pemasangan')
    }
  }
  if (masuk.catatan !== undefined) {
    const catatan = teks(masuk.catatan)
    if (catatan.length > 1000) throw new GalatBayar('Catatan maksimal 1000 huruf.')
    if (catatan !== (lama.catatan ?? '')) {
      hasil.catatan = catatan || null
      ubah.push('catatan')
    }
  }
  return { data: hasil, ubah }
}

/**
 * Ubah pesanan oleh pembeli (pemilik / pemegang tautan) atau admin.
 *
 * - Data pemesan boleh dilengkapi sampai pekerjaan selesai.
 * - Isi pesanan (produk, ukuran, warna, kaca, jumlah) hanya boleh diubah sebelum ada uang masuk dan selama tidak
 *   ada bukti transfer yang sedang diperiksa. Harga dihitung ulang di server. Harga final dan persetujuan lama
 *   dibatalkan (angka yang disetujui tidak boleh tetap berlaku untuk isi yang berbeda), tagihan yang belum
 *   dibayar ditutup, dan tim menetapkan harga final yang baru.
 */
export const terapkanUbahan = async (a: Akses, masuk: PerubahanMasuk) => {
  const { payload } = a
  const p = a.penawaran
  if (p.status === 'batal') throw new GalatBayar('Pesanan ini sudah dibatalkan dan tidak bisa diubah.')
  if (!masuk.kontak && !masuk.items) throw new GalatBayar('Tidak ada yang diubah.')

  const info = { nomor: p.nomor, token: p.token, email: p.email, nama: p.nama }
  const siapa = pelaku(a)
  const oleh = a.peran === 'staf'
  const data: Record<string, unknown> = {}
  const catatan: string[] = []
  let itemBerubah = false
  let totalBaru = p.estimasi ?? 0
  let barisSelisih: string[] = []

  // ----- data pemesan -----
  let kontakBerubah: string[] = []
  if (masuk.kontak) {
    if (!bolehUbahKontak(p)) throw new GalatBayar('Data pemesan tidak bisa diubah lagi karena pekerjaan sudah selesai. Hubungi tim lewat percakapan pesanan.')
    const k = periksaKontak(masuk.kontak, p)
    Object.assign(data, k.data)
    kontakBerubah = k.ubah
    if (k.ubah.length) catatan.push(`Data pemesan diperbarui (${k.ubah.join(', ')}).`)
  }

  // ----- isi pesanan -----
  if (masuk.items) {
    const verifikasi = await payload.count({
      collection: 'pembayaran',
      where: { and: [{ penawaran: { equals: p.id } }, { status: { equals: 'verifikasi' } }] },
      overrideAccess: true,
    })
    if (!bolehUbahItem(p, verifikasi.totalDocs > 0)) {
      throw new GalatBayar(
        verifikasi.totalDocs > 0
          ? 'Ada bukti pembayaran yang sedang diperiksa admin, jadi isi pesanan belum bisa diubah. Tunggu hasilnya dulu.'
          : 'Isi pesanan tidak bisa diubah lagi karena pembayaran sudah masuk atau pekerjaan sudah berjalan. Tulis permintaan perubahan lewat percakapan pesanan.',
      )
    }
    const { items, total } = await susunItem(payload, masuk.items)
    const lama = ((p.items ?? []) as { namaProduk?: string | null; ringkasan?: string | null }[]).map((i) => ({ namaProduk: i.namaProduk, ringkasan: i.ringkasan }))
    barisSelisih = selisihItem(lama, items.map((i) => ({ namaProduk: i.namaProduk, ringkasan: i.ringkasan })))

    if (barisSelisih.length) {
      itemBerubah = true
      totalBaru = total
      Object.assign(data, {
        items,
        estimasi: total,
        revisi: (p.revisi ?? 0) + 1,
        // Harga final & persetujuan terikat pada isi pesanan yang lama: dibatalkan agar tim menetapkan ulang.
        hargaFinal: null,
        disetujuiPada: null,
        pilihanBayar: null,
        berlakuSampai: null,
      })
      if (p.status === 'dikirim') {
        data.status = 'dihubungi'
        data.riwayatStatus = [
          ...(p.riwayatStatus ?? []).map(({ id: _id, ...r }) => r),
          { status: 'dihubungi', waktu: new Date().toISOString(), oleh: `Sistem (pesanan diubah oleh ${oleh ? 'tim' : 'pembeli'})` },
        ]
      }
    }
  }

  if (!itemBerubah && !kontakBerubah.length) return { berubah: false as const }

  // Tutup tagihan yang belum dibayar sebelum isi pesanan berubah (agar tidak ada tagihan dengan nominal lama).
  let tagihanDitutup = 0
  if (itemBerubah) {
    const terbuka = await payload.find({
      collection: 'pembayaran',
      where: { and: [{ penawaran: { equals: p.id } }, { status: { in: ['menunggu', 'ditolak'] } }] },
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    for (const d of terbuka.docs) await batalkanTerbuka(payload, d)
    tagihanDitutup = terbuka.docs.length
  }

  await payload.update({
    collection: 'penawaran',
    id: p.id,
    data,
    overrideAccess: true,
    context: { revisiPesanan: true, ubahItem: itemBerubah },
  })

  // ----- kabar -----
  if (itemBerubah) {
    const hadFinal = (p.hargaFinal ?? 0) > 0
    const ringkas = barisSelisih.slice(0, 8).join('\n') + (barisSelisih.length > 8 ? `\n…dan ${barisSelisih.length - 8} perubahan lain` : '')
    await catatSistem(
      payload,
      p.id,
      `Isi pesanan diubah oleh ${siapa}. Estimasi baru ${rp(totalBaru)}.${hadFinal ? ' Harga final dan persetujuan sebelumnya dibatalkan' : ''}${tagihanDitutup ? `${hadFinal ? ', ' : ' '}tagihan yang belum dibayar ditutup` : ''}${hadFinal || tagihanDitutup ? '; tim akan menetapkan harga final yang baru.' : ''}\n${ringkas}`.replace(/\n/g, ' · '),
    )
    if (oleh) {
      await kabarkanPembeli(
        payload,
        info,
        `Pesanan ${p.nomor} diubah`,
        `Tim kami mengubah isi pesanan Anda:\n${ringkas}\n\nEstimasi baru: ${rp(totalBaru)}.${hadFinal ? '\nHarga final sebelumnya dibatalkan; Anda akan menerima penawaran harga final yang baru untuk disetujui.' : ''}`,
      )
    } else {
      await kabarkanStaf(
        payload,
        `Pesanan ${p.nomor} diubah pembeli`,
        `${p.nama} mengubah isi pesanan:\n${ringkas}\n\nEstimasi baru: ${rp(totalBaru)}.${hadFinal ? `\nHarga final ${rp(p.hargaFinal ?? 0)} dibatalkan: tetapkan harga final yang baru lalu kirim penawaran ulang.` : ''}`,
        urlAdminPenawaran(p.id),
      )
    }
  } else {
    await catatSistem(payload, p.id, `Data pemesan diperbarui oleh ${siapa} (${kontakBerubah.join(', ')}).`)
    if (!oleh) {
      await kabarkanStaf(
        payload,
        `Data pemesan ${p.nomor} diperbarui`,
        `${p.nama} memperbarui: ${kontakBerubah.join(', ')}.${data.alamat ? `\nAlamat baru: ${data.alamat}` : ''}${data.whatsapp ? `\nNo. HP baru: ${data.whatsapp}` : ''}`,
        urlAdminPenawaran(p.id),
      )
    }
  }

  return { berubah: true as const, itemBerubah, kontakBerubah, estimasi: totalBaru, perubahan: barisSelisih }
}
