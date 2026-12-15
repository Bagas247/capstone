import { NextResponse } from 'next/server'
import { APIError } from 'payload'

import { bolehLewat, ipDari } from './batas'
import { GalatBayar } from './pembayaran'

export const jawab = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } })

export const galat = (pesan: string, status = 400) => jawab({ pesan }, status)

/**
 * Perlindungan CSRF untuk aksi yang memakai cookie login: permintaan dari browser harus berasal dari situs ini.
 * Permintaan tanpa header Origin (curl, server lain) tidak membawa cookie browser sehingga tidak berisiko.
 */
export const asalSah = (req: Request) => {
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  const origin = req.headers.get('origin')
  if (origin) {
    if (origin === 'null') return false
    try {
      return new URL(origin).host === host
    } catch {
      return false
    }
  }
  const lintas = req.headers.get('sec-fetch-site')
  return !lintas || lintas === 'same-origin' || lintas === 'none'
}

/** Batasi laju per alamat IP. Mengembalikan respons 429 bila terlampaui, atau null bila boleh lanjut. */
export const batasi = (req: Request, nama: string, maks: number, menit = 10) =>
  bolehLewat(`${nama}:${ipDari(req.headers)}`, maks, menit * 60_000)
    ? null
    : galat(`Terlalu banyak percobaan. Coba lagi dalam ${menit} menit.`, 429)

export const bacaJson = async <T extends Record<string, unknown>>(req: Request): Promise<T> => {
  const teks = await req.text()
  if (teks.length > 20_000) throw new GalatBayar('Permintaan terlalu besar.', 413)
  try {
    const j = JSON.parse(teks || '{}')
    if (j && typeof j === 'object' && !Array.isArray(j)) return j as T
  } catch {
    /* jatuh ke galat di bawah */
  }
  throw new GalatBayar('Format permintaan tidak dikenali.', 400)
}

export const teks = (v: unknown, maks = 200) => (typeof v === 'string' ? v.trim().slice(0, maks) : '')

/** Bungkus handler: galat yang aman ditampilkan diteruskan, sisanya jadi pesan umum (detail hanya di log server). */
export const tangani =
  (fn: (req: Request) => Promise<Response>) =>
  async (req: Request): Promise<Response> => {
    try {
      return await fn(req)
    } catch (e) {
      if (e instanceof GalatBayar) return galat(e.message, e.status)
      if (e instanceof APIError) return galat(e.message, e.status)
      console.error('[rute]', e)
      return galat('Terjadi kesalahan di server. Coba lagi sebentar lagi.', 500)
    }
  }
