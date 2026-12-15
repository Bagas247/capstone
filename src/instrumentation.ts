// Dijalankan Next.js sekali saat server menyala. Dipakai untuk menyalakan tugas berkala (kedaluwarsa tagihan,
// pengingat pembayaran dan pemasangan). Lihat lib/penjadwal.ts.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { mulaiPenjadwal } = await import('./lib/penjadwal')
  mulaiPenjadwal()
}
