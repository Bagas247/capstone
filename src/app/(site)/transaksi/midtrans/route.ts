import { cekStatusMidtrans, midtransAktif, signatureSah, type NotifikasiMidtrans } from '@/lib/midtrans'
import { terapkanStatusMidtrans } from '@/lib/pembayaran'
import { payloadKu } from '@/lib/server'

export const dynamic = 'force-dynamic'

const ok = (pesan = 'ok') => Response.json({ pesan })

/**
 * Notifikasi pembayaran dari Midtrans. Daftarkan alamat ini di dashboard Midtrans:
 *   Settings → Configuration → Payment Notification URL  =  https://DOMAIN-ANDA/transaksi/midtrans
 *
 * Keamanan: (1) tanda tangan SHA512 harus cocok dengan kunci server, (2) status dikonfirmasi ulang
 * langsung ke Midtrans, (3) jumlah harus sama dengan tagihan. Isi notifikasi sendiri tidak dipercaya.
 */
export async function POST(req: Request) {
  if (!midtransAktif()) return Response.json({ pesan: 'Tidak aktif.' }, { status: 404 })
  let n: NotifikasiMidtrans
  try {
    n = (await req.json()) as NotifikasiMidtrans
  } catch {
    return Response.json({ pesan: 'Format salah.' }, { status: 400 })
  }
  if (!signatureSah(n)) return Response.json({ pesan: 'Tanda tangan tidak sah.' }, { status: 403 })

  const orderId = String(n.order_id ?? '')
  const nomor = orderId.split('~')[0]
  const payload = await payloadKu()
  const { docs } = await payload.find({
    collection: 'pembayaran',
    where: { nomor: { equals: nomor } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const d = docs[0]
  if (!d) return ok('Tagihan tidak dikenal (diabaikan).') // mis. uji coba dari dashboard Midtrans

  const resmi = await cekStatusMidtrans(orderId)
  if (!resmi) return ok('Transaksi belum ada di Midtrans (diabaikan).')
  await terapkanStatusMidtrans(payload, d, resmi)
  return ok()
}
