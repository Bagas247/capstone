// Daftar pengunjung yang sedang membuka website, disimpan di memori server.
// Cukup untuk satu server (VPS / dev). Kalau nanti di-hosting serverless, ganti ke Redis/DB.

export type Kehadiran = {
  sid: string
  nama: string
  peran: string
  halaman: string
  perangkat: string
  terakhir: number
  mulai: number
}

const BATAS_ONLINE_MS = 45_000
const MAKS_SESI = 5_000

const g = globalThis as unknown as { __kehadiran?: Map<string, Kehadiran> }
const peta = (g.__kehadiran ??= new Map())

export const catatKehadiran = (k: Omit<Kehadiran, 'terakhir' | 'mulai'>) => {
  const lama = peta.get(k.sid)
  peta.set(k.sid, { ...k, mulai: lama?.mulai ?? Date.now(), terakhir: Date.now() })
  if (peta.size > MAKS_SESI) bersihkan()
}

export const bersihkan = () => {
  const batas = Date.now() - BATAS_ONLINE_MS
  for (const [sid, k] of peta) if (k.terakhir < batas) peta.delete(sid)
}

export const daftarOnline = (): Kehadiran[] => {
  bersihkan()
  return [...peta.values()].sort((a, b) => b.terakhir - a.terakhir)
}
