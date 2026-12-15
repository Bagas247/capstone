/**
 * Ganti sandi satu akun (dipakai bila sandi hilang).
 * Jalankan: node --env-file=.env --import tsx src/reset-sandi.ts email@contoh.com SandiBaru123
 */
import { getPayload } from 'payload'

import config from '@payload-config'

const [email, sandi] = process.argv.slice(2)

const jalankan = async () => {
  if (!email || !sandi || sandi.length < 8) {
    console.error('Pemakaian: reset-sandi.ts <email> <sandi-baru (min. 8 karakter)>')
    process.exit(1)
  }
  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'users',
    where: { email: { equals: email.toLowerCase() } },
    limit: 1,
    overrideAccess: true,
  })
  if (!docs[0]) {
    console.error(`Akun ${email} tidak ditemukan.`)
    process.exit(1)
  }
  // Buka juga kunci akun bila terkunci karena salah sandi berulang kali.
  await payload.update({
    collection: 'users',
    id: docs[0].id,
    data: { password: sandi, loginAttempts: 0, lockUntil: null },
    overrideAccess: true,
  })
  console.log(`Sandi ${email} sudah diganti.`)
  process.exit(0)
}

jalankan().catch((e) => {
  console.error(e)
  process.exit(1)
})
