// Pembatas laju sederhana (per IP, di memori server) untuk mencegah spam formulir publik.

const g = globalThis as unknown as { __batas?: Map<string, number[]> }
const peta: Map<string, number[]> = (g.__batas ??= new Map())

/**
 * Alamat klien. Website harus berjalan di belakang Nginx yang mengisi X-Real-IP dengan alamat sambungan asli
 * (lihat deploy/nginx.conf), sehingga klien tidak bisa memalsukannya (temuan T-2). Bila hanya ada
 * X-Forwarded-For, dipakai entri paling kanan: itu yang ditambahkan proxy terdekat, bukan yang dikirim klien.
 */
export const ipDari = (headers: Headers | undefined | null) => {
  const nyata = headers?.get('x-real-ip')?.trim()
  if (nyata) return nyata
  const terusan = headers?.get('x-forwarded-for')?.split(',').map((s) => s.trim()).filter(Boolean)
  return terusan?.at(-1) || 'lokal'
}

/** true bila masih boleh; false bila sudah melewati `maks` kali dalam `jendelaMs`. */
export const bolehLewat = (kunci: string, maks: number, jendelaMs: number) => {
  const kini = Date.now()
  const daftar = (peta.get(kunci) ?? []).filter((t) => kini - t < jendelaMs)
  if (daftar.length >= maks) {
    peta.set(kunci, daftar)
    return false
  }
  daftar.push(kini)
  peta.set(kunci, daftar)
  if (peta.size > 10_000) peta.clear()
  return true
}
