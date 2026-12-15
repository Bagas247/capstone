// Inti sistem pembayaran di sisi server. Semua perubahan status uang lewat sini, sehingga
// total terbayar, status pesanan, pesan sistem, dan email selalu sejalan (dan aman diulang).
import type { Payload, PayloadRequest } from 'payload'

import type { Pembayaran, Penawaran } from '@/payload-types'

import {
  jumlahTagihan,
  LABEL_JENIS,
  persenDpAman,
  ringkasBayar,
  STATUS_TERBUKA,
  sudahLewat,
  tenggatTagihan,
  WAKTU_BAWAAN,
  type JenisBayar,
  type StatusBayar,
} from './bayar'
import { GARANSI_CADANGAN_BULAN, hitungGaransi } from './garansi'
import { tglJam, tglPanjang } from './waktu'
import {
  batalkanMidtrans,
  buatTransaksiSnap,
  cekStatusMidtrans,
  midtransAktif,
  petaStatusMidtrans,
  type NotifikasiMidtrans,
} from './midtrans'
import { kabarkanPembeli, kabarkanStaf, rp, urlAdminPenawaran, urlPesanan, urlSitus } from './notifikasi'
import { nomorInvoice } from './rahasia'

/** Galat yang pesannya aman ditampilkan ke pengguna. */
export class GalatBayar extends Error {
  constructor(
    pesan: string,
    public status = 400,
  ) {
    super(pesan)
  }
}

const o = (req?: PayloadRequest) => ({ overrideAccess: true as const, ...(req ? { req } : {}) })

export const simulasiAktif = () => process.env.PEMBAYARAN_SIMULASI === 'true' && process.env.NODE_ENV !== 'production'

export type PengaturanBayar = {
  persenDp: number
  batasBayarJam: number
  batasPelunasanHari: number
  masaBerlakuPenawaranHari: number
  pengingatJam: number
  rekening: { bank: string; nomor: string; atasNama: string }[]
  petunjuk: string
  online: boolean
  simulasi: boolean
}

const angkaAtau = (v: unknown, cadangan: number, min: number, maks: number) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? Math.min(maks, Math.max(min, Math.round(n))) : cadangan
}

export const ambilPengaturan = async (payload: Payload, req?: PayloadRequest): Promise<PengaturanBayar> => {
  const g = await payload.findGlobal({ slug: 'pengaturan-bayar', depth: 0, ...o(req) }).catch(() => null)
  return {
    persenDp: persenDpAman(g?.persenDp),
    batasBayarJam: angkaAtau(g?.batasBayarJam, WAKTU_BAWAAN.batasBayarJam, 1, 336),
    batasPelunasanHari: angkaAtau(g?.batasPelunasanHari, WAKTU_BAWAAN.batasPelunasanHari, 1, 60),
    masaBerlakuPenawaranHari: angkaAtau(g?.masaBerlakuPenawaranHari, WAKTU_BAWAAN.masaBerlakuPenawaranHari, 1, 90),
    pengingatJam: angkaAtau(g?.pengingatJam, WAKTU_BAWAAN.pengingatJam, 1, 168),
    rekening: (g?.rekening ?? [])
      .filter((r) => r.bank && r.nomor)
      .map((r) => ({ bank: r.bank, nomor: r.nomor, atasNama: r.atasNama ?? '' })),
    petunjuk: g?.petunjuk ?? '',
    online: midtransAktif(),
    simulasi: simulasiAktif(),
  }
}

export type PengaturanLayanan = {
  garansiBawaanBulan: number
  kapasitasPasangPerHari: number
  ketentuanGaransi: string[]
}

/** Aturan garansi & pemasangan. Bila belum pernah disimpan, dipakai nilai bawaan. */
export const ambilLayanan = async (payload: Payload, req?: PayloadRequest): Promise<PengaturanLayanan> => {
  const g = await payload.findGlobal({ slug: 'pengaturan-layanan', depth: 0, ...o(req) }).catch(() => null)
  const kapasitas = Number(g?.kapasitasPasangPerHari)
  return {
    garansiBawaanBulan: angkaAtau(g?.garansiBawaanBulan, GARANSI_CADANGAN_BULAN, 1, 120),
    kapasitasPasangPerHari: Number.isFinite(kapasitas) && kapasitas >= 0 ? Math.round(kapasitas) : 3,
    ketentuanGaransi: (g?.ketentuanGaransi ?? '')
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean),
  }
}

/** Pesan otomatis di percakapan pesanan (riwayat kejadian yang terlihat pembeli & admin). */
export const catatSistem = (payload: Payload, penawaranId: number, isi: string, req?: PayloadRequest) =>
  payload.create({
    collection: 'pesan',
    data: { penawaran: penawaranId, dari: 'sistem', nama: 'Sistem', isi, dibacaPembeli: true, dibacaStaf: true },
    ...o(req),
  })

const idDari = (v: number | { id: number }) => (typeof v === 'object' ? v.id : v)

/**
 * Hitung ulang uang yang sudah masuk dari semua tagihan lunas, lalu perbarui pesanan.
 * Pembayaran pertama yang lunas otomatis memindahkan pesanan ke "Deal / produksi".
 */
export const sinkronPenawaran = async (payload: Payload, penawaranId: number, req?: PayloadRequest) => {
  const lunas = await payload.find({
    collection: 'pembayaran',
    where: { and: [{ penawaran: { equals: penawaranId } }, { status: { equals: 'lunas' } }] },
    pagination: false,
    depth: 0,
    ...o(req),
  })
  const total = lunas.docs.reduce((s, d) => s + (d.jumlah ?? 0), 0)
  const p = await payload.findByID({ collection: 'penawaran', id: penawaranId, depth: 0, ...o(req) })
  const ringkas = ringkasBayar(p.hargaFinal ?? 0, total)

  const data: Partial<Penawaran> = {}
  if ((p.totalDibayar ?? 0) !== total) data.totalDibayar = total
  if (p.statusBayar !== ringkas) data.statusBayar = ringkas
  if (total > 0 && ['baru', 'dihubungi', 'survei', 'dikirim'].includes(p.status ?? 'baru')) {
    data.status = 'deal'
    data.riwayatStatus = [
      ...(p.riwayatStatus ?? []).map(({ id: _id, ...r }) => r),
      { status: 'deal', waktu: new Date().toISOString(), oleh: 'Sistem (pembayaran diterima)' },
    ]
  }
  if (!Object.keys(data).length) return { penawaran: p, total }
  const baru = await payload.update({ collection: 'penawaran', id: penawaranId, data, ...o(req) })
  return { penawaran: baru, total }
}

export const batalkanTerbuka = async (payload: Payload, d: Pembayaran, req?: PayloadRequest) => {
  if (d.metode === 'midtrans' && d.orderIdGateway) await batalkanMidtrans(d.orderIdGateway)
  await payload.update({ collection: 'pembayaran', id: d.id, data: { status: 'batal' }, ...o(req) })
}

/**
 * Buat (atau pakai ulang) tagihan untuk satu pesanan. Satu pesanan hanya punya satu tagihan terbuka:
 * tagihan lain yang belum dibayar dibatalkan supaya pembeli tidak membayar dua kali.
 */
export const buatTagihan = async (payload: Payload, penawaranId: number, jenis: JenisBayar, req?: PayloadRequest) => {
  const p = await payload.findByID({ collection: 'penawaran', id: penawaranId, depth: 0, ...o(req) })
  if (p.status === 'batal') throw new GalatBayar('Pesanan ini sudah dibatalkan.')
  if (!(Number(p.hargaFinal) > 0)) throw new GalatBayar('Harga final belum ditetapkan oleh admin.')
  if (!p.disetujuiPada) throw new GalatBayar('Penawaran belum disetujui.')

  const set = await ambilPengaturan(payload, req)
  const jumlah = jumlahTagihan(jenis, p.hargaFinal ?? 0, p.totalDibayar ?? 0, p.persenDp ?? set.persenDp)
  if (jumlah <= 0) throw new GalatBayar('Pesanan ini sudah lunas.')

  const terbuka = await payload.find({
    collection: 'pembayaran',
    where: { and: [{ penawaran: { equals: penawaranId } }, { status: { in: [...STATUS_TERBUKA] } }] },
    pagination: false,
    depth: 0,
    ...o(req),
  })
  if (terbuka.docs.some((d) => d.status === 'verifikasi')) {
    throw new GalatBayar('Ada pembayaran yang sedang diverifikasi admin. Tunggu hasilnya dulu.', 409)
  }
  for (const d of terbuka.docs) {
    if (d.jenis === jenis && d.jumlah === jumlah && !sudahLewat(d.tenggat)) return d
  }
  for (const d of terbuka.docs) await batalkanTerbuka(payload, d, req)

  return payload.create({
    collection: 'pembayaran',
    data: {
      nomor: nomorInvoice(),
      penawaran: penawaranId,
      jenis,
      jumlah,
      status: 'menunggu',
      // DP / bayar penuh: hitungan jam sejak tagihan dibuat. Pelunasan: hitungan hari sejak serah terima.
      tenggat: tenggatTagihan(jenis, set).toISOString(),
    },
    ...o(req),
  })
}

/** Tandai tagihan kedaluwarsa bila lewat tenggat (setelah dicek ke Midtrans kalau pembayarannya online). */
export const periksaKedaluwarsa = async (payload: Payload, d: Pembayaran): Promise<Pembayaran> => {
  if (d.status !== 'menunggu' || !sudahLewat(d.tenggat)) return d
  if (d.metode === 'midtrans') {
    const dis = await sinkronMidtrans(payload, d)
    if (dis.status !== 'menunggu') return dis
  }
  return payload.update({ collection: 'pembayaran', id: d.id, data: { status: 'kedaluwarsa' }, overrideAccess: true })
}

/** Terapkan status dari Midtrans ke tagihan (dipakai notifikasi webhook dan sinkron manual). */
export const terapkanStatusMidtrans = async (payload: Payload, d: Pembayaran, n: NotifikasiMidtrans): Promise<Pembayaran> => {
  const baru: StatusBayar = petaStatusMidtrans(n)
  const jumlahMidtrans = Number(n.gross_amount)
  if (Number.isFinite(jumlahMidtrans) && Math.round(jumlahMidtrans) !== d.jumlah) {
    payload.logger.error(`Midtrans ${n.order_id}: jumlah ${n.gross_amount} tidak cocok dengan tagihan ${d.nomor} (${d.jumlah}). Diabaikan.`)
    return d
  }
  // Uang yang sudah masuk tidak diturunkan kembali, kecuali refund.
  if (d.status === 'lunas' && baru !== 'batal') return d
  if (d.status === baru && d.metodeDetail === (n.payment_type ?? d.metodeDetail)) return d
  if (d.status === 'batal' && baru !== 'lunas') return d

  return payload.update({
    collection: 'pembayaran',
    id: d.id,
    data: {
      status: baru,
      metodeDetail: n.payment_type ?? d.metodeDetail,
      ...(baru === 'lunas' ? { dibayarPada: new Date().toISOString(), diverifikasiOleh: 'Midtrans (otomatis)' } : {}),
      logGateway: n as unknown as Record<string, unknown>,
    },
    overrideAccess: true,
  })
}

/** Tanya Midtrans status terbaru tagihan ini, lalu terapkan. */
export const sinkronMidtrans = async (payload: Payload, d: Pembayaran): Promise<Pembayaran> => {
  if (!midtransAktif() || d.metode !== 'midtrans' || !d.orderIdGateway || d.status !== 'menunggu') return d
  const n = await cekStatusMidtrans(d.orderIdGateway)
  return n ? terapkanStatusMidtrans(payload, d, n) : d
}

/** Mulai pembayaran online: buat transaksi Snap dan kembalikan tautan bayar. */
export const mulaiMidtrans = async (payload: Payload, d: Pembayaran, p: Penawaran) => {
  if (!midtransAktif()) throw new GalatBayar('Pembayaran online belum diaktifkan.', 503)
  // Pakai ulang transaksi yang masih segar (token Snap berlaku 24 jam).
  const umur = d.gatewayDibuat ? Date.now() - new Date(d.gatewayDibuat).getTime() : Infinity
  if (d.metode === 'midtrans' && d.redirectUrl && d.orderIdGateway && umur < 20 * 3600_000) return d.redirectUrl

  if (d.orderIdGateway) await batalkanMidtrans(d.orderIdGateway)
  const orderId = `${d.nomor}~${Date.now().toString(36)}`
  const sisaJam = Math.max(1, Math.ceil((new Date(d.tenggat ?? Date.now() + 48 * 3600_000).getTime() - Date.now()) / 3600_000))
  const { token, redirectUrl } = await buatTransaksiSnap({
    orderId,
    jumlah: d.jumlah,
    namaItem: `${LABEL_JENIS[d.jenis as JenisBayar]} ${p.nomor}`,
    nama: p.nama,
    email: p.email,
    hp: p.whatsapp,
    urlSelesai: urlPesanan(p.nomor ?? '', p.token),
    jamKedaluwarsa: Math.min(sisaJam, 24 * 7),
  })
  await payload.update({
    collection: 'pembayaran',
    id: d.id,
    data: { metode: 'midtrans', orderIdGateway: orderId, snapToken: token, redirectUrl, gatewayDibuat: new Date().toISOString() },
    overrideAccess: true,
  })
  return redirectUrl
}

/**
 * Dipanggil otomatis setiap kali status satu tagihan berubah (lihat hook di koleksi Pembayaran):
 * hitung ulang total, catat di percakapan, dan kirim email ke pihak yang berkepentingan.
 */
export const efekStatusBerubah = async (
  payload: Payload,
  d: Pembayaran,
  statusLama: StatusBayar | null,
  req?: PayloadRequest,
) => {
  const penawaranId = idDari(d.penawaran as number | { id: number })
  const status = d.status as StatusBayar
  const label = `${LABEL_JENIS[d.jenis as JenisBayar]} ${d.nomor} (${rp(d.jumlah)})`

  if (status === 'lunas' || statusLama === 'lunas') await sinkronPenawaran(payload, penawaranId, req)
  const p = await payload.findByID({ collection: 'penawaran', id: penawaranId, depth: 0, ...o(req) })

  const info = { nomor: p.nomor, token: p.token, email: p.email, nama: p.nama }
  const tautanAdmin = urlAdminPenawaran(p.id)

  if (statusLama === null && status === 'menunggu') {
    const batas = tglJam(d.tenggat ?? Date.now())
    await catatSistem(payload, p.id, `Tagihan ${label} dibuat. Bayar sebelum ${batas}.`, req)
    await kabarkanPembeli(payload, info, `Tagihan ${p.nomor}`, `Tagihan ${label} sudah dibuat. Silakan selesaikan pembayaran sebelum ${batas}.`)
  } else if (status === 'verifikasi') {
    await catatSistem(payload, p.id, `Bukti pembayaran ${label} diterima, menunggu pemeriksaan admin.`, req)
    await kabarkanStaf(payload, `Bukti transfer ${p.nomor} perlu diperiksa`, `${p.nama} mengirim bukti pembayaran ${label}.`, urlSitus() + `/admin/collections/pembayaran/${d.id}`)
  } else if (status === 'lunas') {
    const sisa = Math.max(0, (p.hargaFinal ?? 0) - (p.totalDibayar ?? 0))
    await catatSistem(
      payload,
      p.id,
      `Pembayaran ${label} diterima. ${sisa > 0 ? `Sisa tagihan ${rp(sisa)}.` : 'Pesanan Anda sudah lunas. Terima kasih!'}`,
      req,
    )
    await kabarkanPembeli(payload, info, `Pembayaran ${p.nomor} diterima`, `Pembayaran ${label} sudah kami terima.${sisa > 0 ? ` Sisa tagihan ${rp(sisa)}.` : ' Pesanan Anda sudah lunas.'}`)
    await kabarkanStaf(payload, `Pembayaran masuk ${p.nomor}`, `${p.nama}: ${label} lunas (${d.metode}).`, tautanAdmin)
    if ((p.totalDibayar ?? 0) > (p.hargaFinal ?? 0)) {
      await catatSistem(payload, p.id, `Catatan admin: total pembayaran melebihi harga final. Kelebihan ${rp((p.totalDibayar ?? 0) - (p.hargaFinal ?? 0))} akan dikembalikan.`, req)
    }
    // Pelunasan setelah serah terima: garansi baru aktif sekarang.
    if (sisa === 0 && p.status === 'selesai') {
      const g = hitungGaransi({ status: p.status, statusBayar: p.statusBayar, tanggalSelesai: p.tanggalSelesai, items: p.items as { namaProduk?: string | null; jaminan?: unknown }[] })
      if (g.fase === 'aktif') {
        await catatSistem(payload, p.id, `Garansi aktif sampai ${tglPanjang(g.berakhirTerakhir)}. Kartu garansi bisa dibuka dari halaman pesanan.`, req)
        await kabarkanPembeli(payload, info, `Garansi aktif untuk pesanan ${p.nomor}`, `Pesanan Anda sudah lunas dan garansi kini aktif (berlaku sampai ${tglPanjang(g.berakhirTerakhir)}).\nKartu garansi dan cara mengajukan klaim ada di halaman pesanan.`)
      }
    }
  } else if (status === 'ditolak') {
    await catatSistem(payload, p.id, `Bukti pembayaran ${label} ditolak. Alasan: ${d.alasanTolak || '-'}. Silakan unggah ulang bukti yang benar.`, req)
    await kabarkanPembeli(payload, info, `Bukti pembayaran ${p.nomor} ditolak`, `Bukti pembayaran ${label} belum bisa kami terima.\nAlasan: ${d.alasanTolak || '-'}\nSilakan unggah ulang buktinya.`)
  } else if (status === 'kedaluwarsa') {
    await catatSistem(payload, p.id, `Tagihan ${label} kedaluwarsa. Buat tagihan baru dari halaman pesanan.`, req)
    await kabarkanPembeli(payload, info, `Tagihan ${p.nomor} kedaluwarsa`, `Tagihan ${label} sudah melewati batas waktu. Anda bisa membuat tagihan baru dari halaman pesanan.`)
  } else if (status === 'gagal') {
    await catatSistem(payload, p.id, `Pembayaran ${label} gagal atau dibatalkan. Silakan coba lagi.`, req)
  }
}

/** Batalkan pesanan (oleh pembeli atau admin): tutup semua tagihan yang belum dibayar. */
export const batalkanPesanan = async (payload: Payload, penawaranId: number, oleh: string, alasan?: string) => {
  const p = await payload.findByID({ collection: 'penawaran', id: penawaranId, depth: 0, overrideAccess: true })
  if (p.status === 'batal') return p
  const baru = await payload.update({
    collection: 'penawaran',
    id: penawaranId,
    data: {
      status: 'batal',
      ...(alasan ? { alasanBatal: alasan.slice(0, 300) } : {}),
      riwayatStatus: [
        ...(p.riwayatStatus ?? []).map(({ id: _id, ...r }) => r),
        { status: 'batal', waktu: new Date().toISOString(), oleh },
      ],
    },
    overrideAccess: true,
  })
  const terbuka = await payload.find({
    collection: 'pembayaran',
    where: { and: [{ penawaran: { equals: penawaranId } }, { status: { in: ['menunggu', 'ditolak'] } }] },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  for (const d of terbuka.docs) await batalkanTerbuka(payload, d)
  await catatSistem(payload, penawaranId, `Pesanan dibatalkan oleh ${oleh}.${alasan ? ` Alasan: ${alasan}` : ''}`)
  return baru
}
