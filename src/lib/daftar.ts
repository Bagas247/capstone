import type { Konfigurasi } from '@/lib/harga'

export type ItemDaftar = { uid: string; slug: string; konfigurasi: Konfigurasi }

const KUNCI = 'rk_daftar_v1'

export const bacaDaftar = (): ItemDaftar[] => {
  try {
    const raw = localStorage.getItem(KUNCI)
    const data = raw ? JSON.parse(raw) : []
    return Array.isArray(data)
      ? data.filter((x) => x && typeof x.slug === 'string' && typeof x.uid === 'string' && x.konfigurasi)
      : []
  } catch {
    return []
  }
}

export const simpanDaftar = (d: ItemDaftar[]) => {
  try {
    localStorage.setItem(KUNCI, JSON.stringify(d))
  } catch {
    /* penyimpanan diblokir: daftar tetap jalan selama halaman terbuka */
  }
}

export const uidBaru = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2)

// ---------- tautan "bagikan desain" ----------
// Format ringkas: m.w.k.l.t.j.a1-a2  (id baris Payload bisa panjang, jadi pakai indeks urutan)

type Daftar = { id?: string | null }[] | null | undefined

const idx = (list: Daftar, id?: string | null) => Math.max(0, list?.findIndex((x) => x.id === id) ?? 0)

export const kodeDesain = (
  p: { model?: Daftar; warna?: Daftar; kaca?: Daftar; aksesoris?: Daftar },
  k: Konfigurasi,
) =>
  [
    idx(p.model, k.modelId),
    idx(p.warna, k.warnaId),
    idx(p.kaca, k.kacaId),
    k.lebar,
    k.tinggi,
    k.jumlah,
    (k.aksesorisIds ?? []).map((a) => idx(p.aksesoris, a)).join('-'),
  ].join('.')

export const bacaKodeDesain = (
  p: { model?: Daftar; warna?: Daftar; kaca?: Daftar; aksesoris?: Daftar },
  kode: string | null,
): Partial<Konfigurasi> | null => {
  if (!kode || !/^[0-9.\-]+$/.test(kode)) return null
  const [m, w, g, l, t, j, a] = kode.split('.')
  const ambil = (list: Daftar, i?: string) => list?.[Number(i)]?.id ?? null
  return {
    modelId: ambil(p.model, m),
    warnaId: ambil(p.warna, w),
    kacaId: ambil(p.kaca, g),
    lebar: Number(l),
    tinggi: Number(t),
    jumlah: Number(j) || 1,
    aksesorisIds: (a ? a.split('-') : []).map((i) => ambil(p.aksesoris, i)).filter((x): x is string => !!x),
  }
}
