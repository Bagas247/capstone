// Hanya untuk server (memakai modul crypto Node).
import crypto from 'crypto'

/** Bandingkan dua teks rahasia tanpa membocorkan isi/panjangnya lewat waktu respons. */
export const samaAman = (a: string, b: string) => {
  const x = crypto.createHash('sha256').update(a).digest()
  const y = crypto.createHash('sha256').update(b).digest()
  return crypto.timingSafeEqual(x, y)
}

export const tokenAcak = () => crypto.randomBytes(16).toString('base64url')

/** Nomor invoice: INV-TTBBHH-XXXXXX */
export const nomorInvoice = (t = new Date()) => {
  const kode = `${String(t.getFullYear()).slice(2)}${String(t.getMonth() + 1).padStart(2, '0')}${String(t.getDate()).padStart(2, '0')}`
  return `INV-${kode}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
}

/** Nomor klaim garansi: KLM-TTBBHH-XXXXXX */
export const nomorKlaim = (t = new Date()) => nomorInvoice(t).replace(/^INV-/, 'KLM-')

export const sha512 =(teks: string) => crypto.createHash('sha512').update(teks).digest('hex')
