import { NextResponse } from 'next/server'

import { isStaf } from '@/access'
import { catatKehadiran, daftarOnline } from '@/lib/presence'
import { payloadKu } from '@/lib/server'

export const dynamic = 'force-dynamic'

const pengguna = async (req: Request) => {
  const payload = await payloadKu()
  const { user } = await payload.auth({ headers: req.headers })
  return user as { id: number; name?: string; email?: string; roles?: string[] } | null
}

export async function POST(req: Request) {
  let body: { sid?: unknown; halaman?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  const sid = typeof body.sid === 'string' ? body.sid.slice(0, 64) : ''
  if (!sid) return NextResponse.json({ ok: false }, { status: 400 })

  const user = await pengguna(req)
  const ua = req.headers.get('user-agent') ?? ''
  catatKehadiran({
    sid,
    nama: user?.name || user?.email || 'Tamu',
    peran: user?.roles?.[0] ?? 'tamu',
    halaman: typeof body.halaman === 'string' ? body.halaman.slice(0, 80) : '-',
    perangkat: /Mobi|Android|iPhone/i.test(ua) ? 'HP' : 'Komputer',
  })
  return NextResponse.json({ ok: true })
}

export async function GET(req: Request) {
  const user = await pengguna(req)
  if (!isStaf(user)) return NextResponse.json({ pesan: 'Khusus admin.' }, { status: 403 })
  return NextResponse.json({ online: daftarOnline() }, { headers: { 'Cache-Control': 'no-store' } })
}
