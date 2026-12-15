// Pemberitahuan lewat email (pengganti chat WhatsApp). Tanpa SMTP, isi email dicetak di log server saat dev/uji
// (lihat lib/email-konsol.ts). Pengiriman tidak pernah menggagalkan proses utama.
import type { Payload } from 'payload'

export const urlSitus = () => (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')

export const urlPesanan = (nomor: string, token?: string | null) =>
  `${urlSitus()}/pesanan/${encodeURIComponent(nomor)}${token ? `?t=${encodeURIComponent(token)}` : ''}`

export const urlAdmin = (koleksi: string, id: number | string) => `${urlSitus()}/admin/collections/${koleksi}/${id}`
export const urlAdminPenawaran = (id: number | string) => urlAdmin('penawaran', id)

const kirim = async (payload: Payload, to: string | null | undefined, subject: string, text: string) => {
  if (!to) return
  try {
    await payload.sendEmail({ to, subject, text })
  } catch (e) {
    payload.logger.error({ err: e, msg: `Gagal kirim email "${subject}"` })
  }
}

const namaToko = async (payload: Payload) => {
  const p = await payload.findGlobal({ slug: 'perusahaan', depth: 0, overrideAccess: true }).catch(() => null)
  return { nama: p?.namaPendek || p?.nama || 'Toko', email: process.env.EMAIL_NOTIFIKASI || p?.kontak?.email || null }
}

type DataPembeli = { nomor?: string | null; token?: string | null; email?: string | null; nama?: string | null }

/** Email ke pembeli, lengkap dengan tautan halaman pesanannya. */
export const kabarkanPembeli = async (payload: Payload, p: DataPembeli, subject: string, isi: string) => {
  if (!p.email) return
  const toko = await namaToko(payload)
  const tautan = p.nomor ? `\n\nBuka pesanan Anda:\n${urlPesanan(p.nomor, p.token)}` : ''
  await kirim(payload, p.email, `[${toko.nama}] ${subject}`, `Halo ${p.nama ?? ''},\n\n${isi}${tautan}\n\nSalam,\n${toko.nama}`)
}

/** Email ke tim penjualan. */
export const kabarkanStaf = async (payload: Payload, subject: string, isi: string, tautanAdmin?: string) => {
  const toko = await namaToko(payload)
  await kirim(payload, toko.email, `[Admin] ${subject}`, `${isi}${tautanAdmin ? `\n\nBuka di panel admin:\n${tautanAdmin}` : ''}`)
}

export const rp = (n: number) => `Rp ${Math.round(n).toLocaleString('id-ID')}`
