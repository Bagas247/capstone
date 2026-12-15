import { bolehLewat } from '@/lib/batas'
import { asalSah, bacaJson, batasi, galat, jawab, tangani, teks } from '@/lib/rute'
import { payloadKu } from '@/lib/server'

export const dynamic = 'force-dynamic'

/**
 * Minta tautan atur ulang sandi lewat email. Jawabannya selalu sama, ada atau tidaknya akun,
 * supaya tidak bisa dipakai menebak email yang terdaftar. Dibatasi agar tidak jadi alat spam email.
 */
export const POST = tangani(async (req) => {
  if (!asalSah(req)) return galat('Permintaan ditolak.', 403)
  const terlalu = batasi(req, 'lupa-sandi', 5)
  if (terlalu) return terlalu
  const email = teks((await bacaJson(req)).email, 120).toLowerCase()
  const biasa = jawab({ ok: true })
  if (!email || !email.includes('@')) return biasa
  if (!bolehLewat(`lupa-sandi-email:${email}`, 3, 60 * 60_000)) return biasa

  const payload = await payloadKu()
  // Kegagalan dicatat di log server tetapi tidak dibedakan ke klien (jawaban tetap sama).
  await payload.forgotPassword({ collection: 'users', data: { email }, disableEmail: false }).catch((e) => {
    payload.logger.error({ err: e, msg: 'Lupa sandi: gagal membuat/mengirim tautan' })
  })
  return biasa
})
