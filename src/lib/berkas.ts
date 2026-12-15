// Pemeriksaan berkas unggahan (hanya server). Jenis berkas dikenali dari ISI file, bukan dari nama atau tipe yang
// dikirim browser, karena keduanya bisa dipalsukan.

export type JenisBerkas = { mime: string; ext: string; gambar: boolean }

export const jenisDariIsi = (b: Buffer): JenisBerkas | null => {
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg', gambar: true }
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', ext: 'png', gambar: true }
  if (b.length > 12 && b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return { mime: 'image/webp', ext: 'webp', gambar: true }
  if (b.length > 5 && b.subarray(0, 5).toString('latin1') === '%PDF-') return { mime: 'application/pdf', ext: 'pdf', gambar: false }
  return null
}

export const MAKS_BYTE_BERKAS = 5 * 1024 * 1024
