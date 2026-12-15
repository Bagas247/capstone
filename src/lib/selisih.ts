// Ringkasan perubahan isi pesanan untuk percakapan dan email (murni, tanpa database).

export type ItemRingkas = { namaProduk?: string | null; ringkasan?: string | null }

/** "Ukuran: 90 × 210 cm" → { label: "Ukuran", nilai: "90 × 210 cm" } */
const urai = (ringkasan: string | null | undefined) => {
  const peta = new Map<string, string>()
  for (const baris of (ringkasan ?? '').split('\n')) {
    const i = baris.indexOf(':')
    if (i <= 0) continue
    const label = baris.slice(0, i).trim()
    if (label === 'Produk') continue
    peta.set(label, baris.slice(i + 1).trim())
  }
  return peta
}

/**
 * Bandingkan isi pesanan lama dan baru. Item dipasangkan menurut nama produk (urutan pertama yang cocok).
 * Hasil: satu baris per perubahan, misalnya "Pintu Aluminium · Ukuran: 90 × 210 cm → 100 × 210 cm".
 */
export const selisihItem = (lama: ItemRingkas[], baru: ItemRingkas[]): string[] => {
  const sisaLama = lama.map((x, i) => ({ x, i, dipakai: false }))
  const hasil: string[] = []

  for (const b of baru) {
    const cocok = sisaLama.find((l) => !l.dipakai && (l.x.namaProduk ?? '') === (b.namaProduk ?? ''))
    if (!cocok) {
      hasil.push(`Ditambah: ${b.namaProduk ?? 'produk'}`)
      continue
    }
    cocok.dipakai = true
    const a = urai(cocok.x.ringkasan)
    const c = urai(b.ringkasan)
    for (const label of new Set([...a.keys(), ...c.keys()])) {
      const x = a.get(label)
      const y = c.get(label)
      if (x === y) continue
      hasil.push(`${b.namaProduk ?? 'Produk'} · ${label}: ${x ?? '(tidak ada)'} → ${y ?? '(dihapus)'}`)
    }
  }
  for (const l of sisaLama) if (!l.dipakai) hasil.push(`Dihapus: ${l.x.namaProduk ?? 'produk'}`)
  return hasil
}
