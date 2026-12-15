// Penghubung ke Midtrans (Snap): pembayaran online lewat virtual account bank, e-wallet, QRIS, dan kartu.
// Aktif bila MIDTRANS_SERVER_KEY diisi di .env. Tanpa itu, website tetap jalan dengan transfer manual.
import type { StatusBayar } from './bayar'
import { sha512 } from './rahasia'

export const midtransAktif = () => !!process.env.MIDTRANS_SERVER_KEY
export const midtransProduksi = () => process.env.MIDTRANS_PRODUCTION === 'true'

// MIDTRANS_SNAP_URL / MIDTRANS_API_URL hanya untuk menguji dengan server tiruan di komputer sendiri (tests/e2e/midtrans.mjs).
// Diabaikan total di mode produksi supaya uang asli tidak mungkin diarahkan ke alamat lain.
const urlUji = (nama: string) => (midtransProduksi() ? undefined : process.env[nama] || undefined)
const urlSnap = () =>
  urlUji('MIDTRANS_SNAP_URL') ??
  (midtransProduksi() ? 'https://app.midtrans.com/snap/v1/transactions' : 'https://app.sandbox.midtrans.com/snap/v1/transactions')
const urlApi = () => urlUji('MIDTRANS_API_URL') ?? (midtransProduksi() ? 'https://api.midtrans.com/v2' : 'https://api.sandbox.midtrans.com/v2')

const header = () => ({
  Accept: 'application/json',
  'Content-Type': 'application/json',
  Authorization: `Basic ${Buffer.from(`${process.env.MIDTRANS_SERVER_KEY ?? ''}:`).toString('base64')}`,
})

export type TransaksiSnap = {
  orderId: string
  jumlah: number
  namaItem: string
  nama: string
  email?: string | null
  hp?: string | null
  urlSelesai: string
  jamKedaluwarsa: number
}

export class GalatMidtrans extends Error {}

export const buatTransaksiSnap = async (t: TransaksiSnap): Promise<{ token: string; redirectUrl: string }> => {
  const jam = Math.max(1, Math.min(24 * 7, Math.round(t.jamKedaluwarsa)))
  const res = await fetch(urlSnap(), {
    method: 'POST',
    headers: header(),
    signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({
      transaction_details: { order_id: t.orderId, gross_amount: Math.round(t.jumlah) },
      item_details: [{ id: t.orderId, price: Math.round(t.jumlah), quantity: 1, name: t.namaItem.slice(0, 50) }],
      customer_details: {
        first_name: t.nama.slice(0, 50),
        ...(t.email ? { email: t.email } : {}),
        ...(t.hp ? { phone: t.hp } : {}),
      },
      callbacks: { finish: t.urlSelesai },
      expiry: { unit: 'hours', duration: jam },
    }),
  }).catch((e) => {
    throw new GalatMidtrans(`Tidak bisa menghubungi Midtrans: ${(e as Error).message}`)
  })
  const json = (await res.json().catch(() => null)) as { token?: string; redirect_url?: string; error_messages?: string[] } | null
  if (!res.ok || !json?.token || !json.redirect_url) {
    throw new GalatMidtrans(json?.error_messages?.join('; ') || `Midtrans menolak permintaan (HTTP ${res.status}).`)
  }
  return { token: json.token, redirectUrl: json.redirect_url }
}

export type NotifikasiMidtrans = {
  order_id?: string
  status_code?: string
  gross_amount?: string
  signature_key?: string
  transaction_status?: string
  fraud_status?: string
  payment_type?: string
  transaction_id?: string
  [k: string]: unknown
}

/** Ambil status terbaru langsung dari Midtrans (dipakai untuk memastikan notifikasi tidak dipalsukan). */
export const cekStatusMidtrans = async (orderId: string): Promise<NotifikasiMidtrans | null> => {
  const res = await fetch(`${urlApi()}/${encodeURIComponent(orderId)}/status`, {
    headers: header(),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null)
  if (!res) return null
  const json = (await res.json().catch(() => null)) as NotifikasiMidtrans | null
  if (!json) return null
  // 404 = transaksi belum pernah dibuka pembeli di Midtrans
  if (json.status_code === '404') return null
  return json
}

/** Batalkan transaksi yang belum dibayar (bila tagihan diganti). Gagal diam-diam: tidak boleh menghalangi proses. */
export const batalkanMidtrans = async (orderId: string) => {
  if (!midtransAktif()) return
  await fetch(`${urlApi()}/${encodeURIComponent(orderId)}/cancel`, {
    method: 'POST',
    headers: header(),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null)
}

/** signature_key = SHA512(order_id + status_code + gross_amount + server key) */
export const signatureMidtrans = (n: Pick<NotifikasiMidtrans, 'order_id' | 'status_code' | 'gross_amount'>, serverKey: string) =>
  sha512(`${n.order_id ?? ''}${n.status_code ?? ''}${n.gross_amount ?? ''}${serverKey}`)

export const signatureSah = (n: NotifikasiMidtrans, serverKey = process.env.MIDTRANS_SERVER_KEY ?? '') =>
  !!serverKey && !!n.signature_key && signatureMidtrans(n, serverKey) === n.signature_key

/** Terjemahkan status Midtrans ke status tagihan kita. */
export const petaStatusMidtrans = (n: Pick<NotifikasiMidtrans, 'transaction_status' | 'fraud_status'>): StatusBayar => {
  switch (n.transaction_status) {
    case 'settlement':
      return 'lunas'
    case 'capture':
      return n.fraud_status && n.fraud_status !== 'accept' ? 'menunggu' : 'lunas'
    case 'pending':
    case 'authorize':
      return 'menunggu'
    case 'expire':
      return 'kedaluwarsa'
    case 'refund':
    case 'partial_refund':
    case 'chargeback':
    case 'partial_chargeback':
      return 'batal'
    default:
      return 'gagal' // deny, cancel, failure, dll.
  }
}
