// Dipakai oleh koleksi Penawaran (hook), jadi TIDAK boleh mengimpor 'server-only': CLI migrasi dan seed berjalan di luar Next.
import { APIError, type Payload, type PayloadRequest } from 'payload'

import { jaminanProduk } from './garansi'
import { hitungHarga, normalisasi, ringkasKonfigurasi, type ProdukData } from './harga'
import { ambilLayanan } from './pembayaran'

export const MAKS_ITEM = 30

type ItemMasuk = { produk?: unknown; konfigurasi?: unknown }

export type ItemTersusun = {
  produk: number
  namaProduk: string
  konfigurasi: ReturnType<typeof normalisasi>
  ringkasan: string
  hargaSatuan: number
  subtotal: number
  /** Cakupan garansi produk pada saat pesanan dibuat (disalin, supaya perubahan produk kelak tidak mengubah janji yang sudah dibuat). */
  jaminan: { cakupan: string; bulan: number }[]
}

/**
 * Susun item pesanan dari masukan pembeli/admin. Harga, ringkasan, dan garansi SELALU dihitung ulang di server
 * dari data produk terkini; angka dari browser tidak dipercaya. Dipakai saat pesanan dibuat dan saat diubah.
 */
export const susunItem = async (payload: Payload, masuk: ItemMasuk[], req?: PayloadRequest) => {
  if (!masuk.length) throw new APIError('Daftar pesanan masih kosong.', 400)
  if (masuk.length > MAKS_ITEM) throw new APIError(`Maksimal ${MAKS_ITEM} item per permintaan.`, 400)

  const layanan = await ambilLayanan(payload, req)
  const cache = new Map<string, ProdukData>()
  const items: ItemTersusun[] = []
  let total = 0

  for (const it of masuk) {
    const produkMasuk = it.produk as { id?: number | string } | number | string | null | undefined
    const id = typeof produkMasuk === 'object' && produkMasuk ? produkMasuk.id : produkMasuk
    if (!id) throw new APIError('Ada item tanpa produk.', 400)

    let produk = cache.get(String(id))
    if (!produk) {
      produk = (await payload
        .findByID({ collection: 'produk', id, depth: 0, overrideAccess: true, ...(req ? { req } : {}) })
        .catch(() => null)) as unknown as ProdukData
      if (!produk) throw new APIError('Produk tidak ditemukan, muat ulang halaman.', 400)
      cache.set(String(id), produk)
    }

    const konf = normalisasi(produk, (it.konfigurasi ?? {}) as object)
    const r = hitungHarga(produk, konf)
    total += r.total
    items.push({
      produk: produk.id as number,
      namaProduk: produk.nama,
      konfigurasi: konf,
      ringkasan: ringkasKonfigurasi(produk, konf),
      hargaSatuan: r.hargaPerUnit,
      subtotal: r.total,
      jaminan: jaminanProduk(produk as unknown as { jaminan?: unknown; garansi?: string | null }, layanan.garansiBawaanBulan),
    })
  }
  return { items, total }
}
