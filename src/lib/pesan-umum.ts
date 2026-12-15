import type { Payload } from 'payload'

import { kabarkanStaf, urlSitus } from './notifikasi'

type DocPesanUmum = { id: number; nama: string; email: string; isi: string; balasan?: string | null }

/** Beri tahu tim saat ada pertanyaan baru, dan kirim balasan admin ke email penanya. */
export const kirimBalasanUmum = async (payload: Payload, doc: DocPesanUmum, sebelum: { balasan?: string | null } | null) => {
  if (!sebelum) {
    await kabarkanStaf(payload, `Pertanyaan baru dari ${doc.nama}`, `${doc.nama} <${doc.email}>\n\n${doc.isi}`, `${urlSitus()}/admin/collections/pesan-umum/${doc.id}`)
    return
  }
  if (doc.balasan && doc.balasan !== sebelum.balasan) {
    try {
      await payload.sendEmail({
        to: doc.email,
        subject: 'Balasan atas pertanyaan Anda',
        text: `Halo ${doc.nama},\n\n${doc.balasan}\n\n— Pertanyaan Anda:\n${doc.isi}`,
      })
    } catch (e) {
      payload.logger.error({ err: e, msg: 'Gagal mengirim balasan pertanyaan umum' })
    }
  }
}
