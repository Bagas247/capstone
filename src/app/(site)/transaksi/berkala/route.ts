import { isStaf } from '@/access'
import { catatJejak, jalankanTugasBerkala } from '@/lib/berkala'
import { samaAman } from '@/lib/rahasia'
import { asalSah, galat, jawab, tangani } from '@/lib/rute'
import { payloadKu } from '@/lib/server'

export const dynamic = 'force-dynamic'

/**
 * Jalankan tugas berkala sekarang. Dua cara masuk:
 *  - cron server: header "Authorization: Bearer <TUGAS_RAHASIA>" (isi TUGAS_RAHASIA di .env);
 *  - admin/developer yang sedang login.
 * Bukan untuk publik: tanpa salah satunya dijawab 404.
 */
export const POST = tangani(async (req) => {
  const payload = await payloadKu()
  const rahasia = process.env.TUGAS_RAHASIA
  const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  const lewatKunci = !!rahasia && rahasia.length >= 16 && !!bearer && samaAman(bearer, rahasia)
  if (!lewatKunci) {
    if (!asalSah(req)) return galat('Permintaan ditolak.', 403) // jalur cookie login: lindungi dari CSRF
    const { user } = await payload.auth({ headers: req.headers })
    if (!isStaf(user)) return galat('Tidak ditemukan.', 404)
  }
  const hasil = await jalankanTugasBerkala(payload)
  catatJejak(hasil)
  return jawab({ ok: true, ...hasil })
})
