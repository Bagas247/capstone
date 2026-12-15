// Cadangkan database + foto ke folder backups/<tanggal-jam>. Jalankan: npm run backup
// Menyimpan 14 cadangan terakhir, yang lebih lama dihapus otomatis.
import fs from 'fs'
import path from 'path'
import { DatabaseSync } from 'node:sqlite'

const akar = path.resolve(import.meta.dirname, '..')
const stempel = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19)
const tujuan = path.join(akar, 'backups', stempel)
fs.mkdirSync(tujuan, { recursive: true })

// Lokasi database mengikuti DATABASE_URL (di server/Docker biasanya file:/data/kaca.db).
const db = path.resolve(akar, (process.env.DATABASE_URL || 'file:./kaca.db').replace(/^file:/, ''))
if (fs.existsSync(db)) {
  // VACUUM INTO menghasilkan salinan yang konsisten walau server sedang jalan
  const koneksi = new DatabaseSync(db)
  koneksi.exec(`VACUUM INTO '${path.join(tujuan, 'kaca.db').replace(/'/g, "''")}'`)
  koneksi.close()
}
for (const folder of ['public/media', 'public/desain', 'bukti-bayar']) {
  const asal = path.join(akar, folder)
  if (fs.existsSync(asal)) fs.cpSync(asal, path.join(tujuan, folder), { recursive: true })
}

const semua = fs.readdirSync(path.join(akar, 'backups')).sort()
for (const lama of semua.slice(0, Math.max(0, semua.length - 14))) {
  fs.rmSync(path.join(akar, 'backups', lama), { recursive: true, force: true })
}
console.log(`Cadangan tersimpan di backups/${stempel}`)
