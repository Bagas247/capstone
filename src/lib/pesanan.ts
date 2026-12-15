import 'server-only'

import type { Payload } from 'payload'

import { isStaf } from '@/access'
import type { KlaimGaransi, Pembayaran, Penawaran, Pesan, User } from '@/payload-types'

import {
  bolehBatalPembeli,
  bolehSetujui,
  bolehUbahItem,
  bolehUbahKontak,
  hitungDp,
  penawaranKedaluwarsa,
  rencanaBayar,
  sisaTagihan,
  type StatusBayar,
  type TahapBayar,
} from './bayar'
import { bolehKlaim, hitungGaransi, type RingkasGaransi, type StatusKlaim } from './garansi'
import { ambilLayanan, ambilPengaturan, periksaKedaluwarsa, sinkronMidtrans, type PengaturanBayar } from './pembayaran'
import { payloadKu } from './server'
import { samaAman } from './rahasia'

export type PeranAkses = 'staf' | 'pemilik' | 'tamu'

export type Akses = { payload: Payload; user: User | null; penawaran: Penawaran; peran: PeranAkses }

/**
 * Cari pesanan dan tentukan hak akses: staf, pemilik akun, atau pemegang tautan rahasia.
 * Mengembalikan null (dianggap "tidak ada") untuk siapa pun yang tidak berhak, supaya nomor tidak bisa ditebak.
 */
export const cariPesanan = async (nomor: string, token: string | null | undefined, headers: Headers): Promise<Akses | null> => {
  if (!nomor || nomor.length > 60) return null
  const payload = await payloadKu()
  const { user } = await payload.auth({ headers })
  const { docs } = await payload.find({
    collection: 'penawaran',
    where: { nomor: { equals: nomor } },
    limit: 1,
    depth: 1,
    overrideAccess: true,
  })
  const penawaran = docs[0]
  if (!penawaran) return null
  const u = (user as User | null) ?? null
  const idPelanggan = typeof penawaran.pelanggan === 'object' ? penawaran.pelanggan?.id : penawaran.pelanggan
  if (isStaf(u)) return { payload, user: u, penawaran, peran: 'staf' }
  if (u && idPelanggan === u.id) return { payload, user: u, penawaran, peran: 'pemilik' }
  if (token && penawaran.token && samaAman(token, penawaran.token)) return { payload, user: u, penawaran, peran: 'tamu' }
  return null
}

export type DataTagihan = {
  nomor: string
  jenis: string
  jumlah: number
  status: StatusBayar
  metode: string | null
  metodeDetail: string | null
  tenggat: string | null
  dibayarPada: string | null
  alasanTolak: string | null
  adaBukti: boolean
}

export type DataPesan = { id: number; dari: 'pembeli' | 'staf' | 'sistem'; nama: string; isi: string; waktu: string }

export type DataKlaim = {
  nomor: string
  namaItem: string
  judul: string
  deskripsi: string
  status: StatusKlaim
  dibuat: string
  jadwalPerbaikan: string | null
  tanggapan: string | null
  jumlahFoto: number
}

export type DataPasang = {
  jadwal: string | null
  tim: string | null
  catatan: string | null
  dikonfirmasi: string | null
  permintaanUlang: string | null
  /** Pembeli masih bisa mengonfirmasi / meminta jadwal lain. */
  bisaTanggapi: boolean
}

export type DataPesanan = {
  nomor: string
  nama: string
  status: string
  statusBayar: string
  email: string | null
  whatsapp: string | null
  alamat: string | null
  catatan: string | null
  dibuat: string
  berlakuSampai: string | null
  penawaranKedaluwarsa: boolean
  revisi: number
  bisaUbahItem: boolean
  bisaUbahKontak: boolean
  tanggalSelesai: string | null
  pasang: DataPasang
  garansi: RingkasGaransi & { ketentuan: string[] }
  bisaKlaim: boolean
  klaim: DataKlaim[]
  rencana: TahapBayar[]
  waktuBayar: { batasBayarJam: number; batasPelunasanHari: number }
  items: { namaProduk: string; rincian: string; jumlah: number; subtotal: number }[]
  desainUrl: string | null
  estimasi: number
  hargaFinal: number
  jadwalSurvei: string | null
  pesanUntukPembeli: string | null
  disetujui: boolean
  pilihanBayar: string | null
  persenDp: number
  jumlahDp: number
  totalDibayar: number
  sisa: number
  bisaSetujui: boolean
  bisaBatal: boolean
  tagihan: DataTagihan[]
  pesan: DataPesan[]
  belumDibaca: number
  pengaturan: Pick<PengaturanBayar, 'rekening' | 'petunjuk' | 'online' | 'simulasi' | 'persenDp'>
}

const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null)

/**
 * Susun data pesanan untuk halaman pembeli. Sekaligus merapikan tagihan: yang lewat batas ditandai kedaluwarsa,
 * dan pembayaran online yang masih menunggu ditanyakan ke Midtrans (supaya status benar walau notifikasi belum sampai).
 */
export const muatPesanan = async (a: Akses, opsi: { sinkron?: boolean } = {}): Promise<DataPesanan> => {
  const { payload } = a
  const id = a.penawaran.id

  let bayar = (
    await payload.find({ collection: 'pembayaran', where: { penawaran: { equals: id } }, sort: '-createdAt', pagination: false, depth: 0, overrideAccess: true })
  ).docs as Pembayaran[]

  if (opsi.sinkron !== false) {
    const diperbarui: Pembayaran[] = []
    for (const d of bayar) {
      let x = d
      if (x.status === 'menunggu') x = await sinkronMidtrans(payload, x).catch(() => x)
      if (x.status === 'menunggu') x = await periksaKedaluwarsa(payload, x).catch(() => x)
      diperbarui.push(x)
    }
    bayar = diperbarui
  }

  // Baca ulang pesanan: total terbayar bisa berubah oleh sinkron di atas.
  const p = (await payload.findByID({ collection: 'penawaran', id, depth: 1, overrideAccess: true })) as Penawaran
  const [set, layanan] = await Promise.all([ambilPengaturan(payload), ambilLayanan(payload)])
  const [pesan, klaimDocs] = await Promise.all([
    payload
      .find({ collection: 'pesan', where: { penawaran: { equals: id } }, sort: 'createdAt', limit: 300, depth: 0, overrideAccess: true })
      .then((r) => r.docs as Pesan[]),
    payload
      .find({ collection: 'klaim-garansi', where: { penawaran: { equals: id } }, sort: '-createdAt', pagination: false, depth: 0, overrideAccess: true })
      .then((r) => r.docs as KlaimGaransi[]),
  ])

  const hargaFinal = p.hargaFinal ?? 0
  const persenDp = p.persenDp ?? set.persenDp
  const dibayar = p.totalDibayar ?? 0
  const desain = typeof p.desain === 'object' && p.desain?.url ? p.desain.url : null
  const garansi = hitungGaransi({
    status: p.status,
    statusBayar: p.statusBayar,
    tanggalSelesai: p.tanggalSelesai,
    items: p.items as { namaProduk?: string | null; jaminan?: unknown }[] | null,
  })
  const adaVerifikasi = bayar.some((d) => d.status === 'verifikasi')
  const pasangBisaTanggapi = p.status === 'deal' && !!p.jadwalPasang && new Date(p.jadwalPasang).getTime() > Date.now() - 3600_000

  return {
    nomor: p.nomor ?? '',
    nama: p.nama,
    status: p.status ?? 'baru',
    statusBayar: p.statusBayar ?? 'belum',
    email: p.email ?? null,
    whatsapp: p.whatsapp ?? null,
    alamat: p.alamat ?? null,
    catatan: p.catatan ?? null,
    dibuat: p.createdAt,
    berlakuSampai: iso(p.berlakuSampai),
    penawaranKedaluwarsa: penawaranKedaluwarsa(p),
    revisi: p.revisi ?? 0,
    bisaUbahItem: bolehUbahItem(p, adaVerifikasi),
    bisaUbahKontak: bolehUbahKontak(p),
    tanggalSelesai: iso(p.tanggalSelesai),
    pasang: {
      jadwal: iso(p.jadwalPasang),
      tim: p.timPasang ?? null,
      catatan: p.catatanPasang ?? null,
      dikonfirmasi: iso(p.jadwalPasangDikonfirmasi),
      permintaanUlang: p.permintaanJadwalUlang ?? null,
      bisaTanggapi: pasangBisaTanggapi,
    },
    garansi: { ...garansi, ketentuan: layanan.ketentuanGaransi },
    bisaKlaim: bolehKlaim(garansi),
    klaim: klaimDocs.map((k) => ({
      nomor: k.nomor ?? '',
      namaItem: k.namaItem ?? '',
      judul: k.judul,
      deskripsi: k.deskripsi,
      status: (k.status ?? 'baru') as StatusKlaim,
      dibuat: k.createdAt,
      jadwalPerbaikan: iso(k.jadwalPerbaikan),
      tanggapan: k.tanggapan ?? null,
      jumlahFoto: k.foto?.length ?? 0,
    })),
    rencana: rencanaBayar(hargaFinal, persenDp, p.pilihanBayar as 'dp' | 'lunas' | null | undefined, dibayar, set),
    waktuBayar: { batasBayarJam: set.batasBayarJam, batasPelunasanHari: set.batasPelunasanHari },
    items: ((p.items ?? []) as NonNullable<Penawaran['items']>).map((it) => ({
      namaProduk: it.namaProduk ?? '',
      rincian: (it.ringkasan ?? '').split('\n').slice(1, -1).join('\n'),
      jumlah: (it.konfigurasi as { jumlah?: number } | null)?.jumlah ?? 1,
      subtotal: it.subtotal ?? 0,
    })),
    desainUrl: desain,
    estimasi: p.estimasi ?? 0,
    hargaFinal,
    jadwalSurvei: iso(p.jadwalSurvei),
    pesanUntukPembeli: p.pesanUntukPembeli ?? null,
    disetujui: !!p.disetujuiPada,
    pilihanBayar: p.pilihanBayar ?? null,
    persenDp,
    jumlahDp: hitungDp(hargaFinal, persenDp),
    totalDibayar: dibayar,
    sisa: sisaTagihan(hargaFinal, dibayar),
    bisaSetujui: bolehSetujui(p),
    bisaBatal: bolehBatalPembeli(p),
    tagihan: bayar.map((d) => ({
      nomor: d.nomor ?? '',
      jenis: d.jenis,
      jumlah: d.jumlah,
      status: d.status as StatusBayar,
      metode: d.metode ?? null,
      metodeDetail: d.metodeDetail ?? null,
      tenggat: iso(d.tenggat),
      dibayarPada: iso(d.dibayarPada),
      alasanTolak: d.alasanTolak ?? null,
      adaBukti: !!d.bukti,
    })),
    pesan: pesan.map((m) => ({
      id: m.id,
      dari: (m.dari ?? 'sistem') as DataPesan['dari'],
      nama: m.nama ?? '',
      isi: m.isi,
      waktu: m.createdAt,
    })),
    belumDibaca: pesan.filter((m) => m.dari === 'staf' && !m.dibacaPembeli).length,
    pengaturan: { rekening: set.rekening, petunjuk: set.petunjuk, online: set.online, simulasi: set.simulasi, persenDp: set.persenDp },
  }
}

/** Tandai pesan dari tim sebagai sudah dibaca pembeli (atau pesan pembeli sudah dibaca admin). */
export const tandaiDibaca = async (a: Akses) => {
  const staf = a.peran === 'staf'
  await a.payload.update({
    collection: 'pesan',
    where: {
      and: [
        { penawaran: { equals: a.penawaran.id } },
        staf ? { dari: { equals: 'pembeli' } } : { dari: { equals: 'staf' } },
        staf ? { dibacaStaf: { not_equals: true } } : { dibacaPembeli: { not_equals: true } },
      ],
    },
    data: staf ? { dibacaStaf: true } : { dibacaPembeli: true },
    overrideAccess: true,
  })
}
