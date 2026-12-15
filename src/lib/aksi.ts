import 'server-only'

import { GalatBayar } from './pembayaran'
import { cariPesanan, type Akses } from './pesanan'
import { teks } from './rute'

/** Ambil pesanan + hak akses dari isi permintaan. Hanya pembeli (pemilik/tautan) yang boleh, kecuali bolehStaf. */
export const aksesDariBody = async (
  req: Request,
  body: Record<string, unknown>,
  opsi: { bolehStaf?: boolean } = {},
): Promise<Akses> => {
  const a = await cariPesanan(teks(body.nomor, 60), teks(body.t, 60) || null, req.headers)
  if (!a || (a.peran === 'staf' && !opsi.bolehStaf)) throw new GalatBayar('Pesanan tidak ditemukan.', 404)
  return a
}
