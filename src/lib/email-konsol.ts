import type { EmailAdapter, SendEmailOptions } from 'payload'

const dariHtml = (html: string) =>
  html
    .replace(/<a [^>]*href="([^"]+)"[^>]*>[^<]*<\/a>/gi, '$1')
    .replace(/<\/(p|div|h\d|li|tr)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

/**
 * Pengganti email saat SMTP belum diisi. Payload bawaan hanya mencetak penerima + subjek, sehingga tautan
 * (reset sandi, halaman pesanan, tagihan) tidak bisa dilihat siapa pun. Di sini isi lengkap dicetak ke log server
 * supaya uji coba/demo tetap bisa jalan. Di produksi isi TIDAK dicetak (tautan reset berisi token rahasia);
 * isi SMTP_* di .env agar email benar-benar terkirim.
 */
export const emailKonsol = (): EmailAdapter<void> => ({ payload }) => ({
  name: 'konsol',
  defaultFromAddress: 'noreply@localhost',
  defaultFromName: 'Website',
  sendEmail: async (m: SendEmailOptions) => {
    const kepada = Array.isArray(m.to) ? m.to.join(', ') : String(m.to ?? '')
    if (process.env.NODE_ENV === 'production') {
      payload.logger.warn(`Email TIDAK terkirim (SMTP belum diisi). Kepada: ${kepada} | Subjek: ${m.subject}`)
      return
    }
    const isi = m.text ? String(m.text) : m.html ? dariHtml(String(m.html)) : ''
    payload.logger.info(`[EMAIL UJI, tidak dikirim] Kepada: ${kepada} | Subjek: ${m.subject}\n${isi}`)
  },
})
