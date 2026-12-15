'use client'

import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'

import type { Bentuk } from '@/lib/harga'

export type Tampilan = {
  bentuk: Bentuk
  rangka: string // hex warna rangka
  kaca: { warna: string; opasitas: number; buram: boolean }
}

// ---------- material ----------

export const useBuang = <T extends THREE.Material>(m: T) => {
  useEffect(() => () => m.dispose(), [m])
  return m
}

export const useRangka = (hex: string) =>
  useBuang(
    useMemo(() => {
      const c = new THREE.Color(hex)
      const hsl = { h: 0, s: 0, l: 0 }
      c.getHSL(hsl)
      // warna terang & netral → kesan aluminium anodize (lebih metalik)
      const metalik = hsl.s < 0.15 && hsl.l > 0.55
      return new THREE.MeshStandardMaterial({
        color: c,
        metalness: metalik ? 0.75 : 0.35,
        roughness: metalik ? 0.32 : 0.5,
      })
    }, [hex]),
  )

export const useKaca = (k: Tampilan['kaca']) =>
  useBuang(
    useMemo(
      () =>
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(k.warna),
          transparent: true,
          opacity: Math.min(0.95, Math.max(0.08, k.opasitas)),
          roughness: k.buram ? 0.95 : 0.05,
          metalness: k.buram ? 0 : 0.2,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      [k.warna, k.opasitas, k.buram],
    ),
  )

const useLed = () =>
  useBuang(useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff4d6', emissive: '#ffd27a', emissiveIntensity: 3 }), []))

// ---------- gerak halus (buka/tutup) ----------

/** Grup yang posisinya/rotasinya bergerak halus menuju target. */
export const Gerak = ({
  posisi = [0, 0, 0],
  x,
  rx = 0,
  ry = 0,
  children,
}: {
  posisi?: [number, number, number]
  x?: number
  rx?: number
  ry?: number
  children: ReactNode
}) => {
  const ref = useRef<THREE.Group>(null)
  const invalidate = useThree((s) => s.invalidate)
  const tx = x ?? posisi[0]
  // render ulang hanya saat target berubah (frameloop "demand" — hemat baterai)
  useEffect(() => invalidate(), [rx, ry, tx, invalidate])
  useFrame((state, dt) => {
    const g = ref.current
    if (!g) return
    const d = Math.min(dt, 0.05)
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, rx, 5, d)
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, ry, 5, d)
    g.position.x = THREE.MathUtils.damp(g.position.x, tx, 5, d)
    if (Math.abs(g.rotation.x - rx) + Math.abs(g.rotation.y - ry) + Math.abs(g.position.x - tx) > 0.0005) state.invalidate()
  })
  return (
    <group ref={ref} position={posisi}>
      {children}
    </group>
  )
}

// ---------- primitif ----------

type V3 = [number, number, number]

export const Balok = ({ p, s, m }: { p: V3; s: V3; m: THREE.Material }) => (
  <mesh position={p} material={m} castShadow receiveShadow>
    <boxGeometry args={s} />
  </mesh>
)

export const Bingkai = ({
  x0,
  x1,
  y0,
  y1,
  t,
  d,
  z = 0,
  m,
  bawah = true,
}: {
  x0: number
  x1: number
  y0: number
  y1: number
  t: number
  d: number
  z?: number
  m: THREE.Material
  bawah?: boolean
}) => {
  const w = x1 - x0
  const h = y1 - y0
  const cx = (x0 + x1) / 2
  return (
    <group>
      <Balok p={[cx, y1 - t / 2, z]} s={[w, t, d]} m={m} />
      {bawah && <Balok p={[cx, y0 + t / 2, z]} s={[w, t, d]} m={m} />}
      <Balok p={[x0 + t / 2, (y0 + y1) / 2, z]} s={[t, h, d]} m={m} />
      <Balok p={[x1 - t / 2, (y0 + y1) / 2, z]} s={[t, h, d]} m={m} />
    </group>
  )
}

const Kaca = ({ x0, x1, y0, y1, z = 0, m }: { x0: number; x1: number; y0: number; y1: number; z?: number; m: THREE.Material }) => (
  <mesh position={[(x0 + x1) / 2, (y0 + y1) / 2, z]} material={m} renderOrder={2}>
    <boxGeometry args={[Math.max(0.01, x1 - x0), Math.max(0.01, y1 - y0), 0.008]} />
  </mesh>
)

/** Daun pintu/jendela dengan sisi kiri di x0. */
const Daun = ({
  x0,
  x1,
  y0,
  y1,
  z = 0,
  mr,
  mk,
  solidBawah = 0,
  pegangan,
}: {
  x0: number
  x1: number
  y0: number
  y1: number
  z?: number
  mr: THREE.Material
  mk: THREE.Material
  solidBawah?: number
  pegangan?: 'kiri' | 'kanan'
}) => {
  const t = 0.045
  const ySolid = y0 + (y1 - y0) * solidBawah
  return (
    <group>
      <Bingkai x0={x0} x1={x1} y0={y0} y1={y1} t={t} d={0.045} z={z} m={mr} />
      {solidBawah > 0 && (
        <>
          <Balok p={[(x0 + x1) / 2, (y0 + ySolid) / 2, z]} s={[x1 - x0 - t, ySolid - y0, 0.02]} m={mr} />
          <Balok p={[(x0 + x1) / 2, ySolid, z]} s={[x1 - x0, t, 0.045]} m={mr} />
        </>
      )}
      {solidBawah < 0.98 && <Kaca x0={x0 + t} x1={x1 - t} y0={Math.max(y0 + t, ySolid)} y1={y1 - t} z={z} m={mk} />}
      {pegangan && (
        <Balok
          p={[pegangan === 'kanan' ? x1 - t - 0.04 : x0 + t + 0.04, y0 + Math.min(1.05, (y1 - y0) * 0.5), z + 0.045]}
          s={[0.025, Math.min(0.5, (y1 - y0) * 0.3), 0.025]}
          m={mr}
        />
      )}
    </group>
  )
}

// ---------- pintu & jendela (titik asal: tengah-bawah lubang) ----------

export const Bukaan = ({ w, h, v, buka }: { w: number; h: number; v: Tampilan; buka: boolean }) => {
  const mr = useRangka(v.rangka)
  const mk = useKaca(v.kaca)
  const k = 0.06 // tebal kusen
  const pintu = v.bentuk.startsWith('pintu')
  const x0 = -w / 2 + k
  const x1 = w / 2 - k
  const y0 = pintu ? 0.01 : k
  const y1 = h - k
  const iw = x1 - x0

  const kusen = <Bingkai x0={-w / 2} x1={w / 2} y0={0} y1={h} t={k} d={0.1} m={mr} bawah={!pintu} />

  switch (v.bentuk) {
    case 'pintu-swing-1':
    case 'pintu-panel':
    case 'pintu-solid':
      return (
        <group>
          {kusen}
          <Gerak posisi={[x0, 0, 0.02]} ry={buka ? -1.25 : 0}>
            <Daun x0={0} x1={iw} y0={y0} y1={y1} mr={mr} mk={mk} solidBawah={v.bentuk === 'pintu-panel' ? 0.42 : v.bentuk === 'pintu-solid' ? 1 : 0} pegangan="kanan" />
          </Gerak>
        </group>
      )
    case 'pintu-swing-2':
      return (
        <group>
          {kusen}
          <Gerak posisi={[x0, 0, 0.02]} ry={buka ? -1.15 : 0}>
            <Daun x0={0} x1={iw / 2} y0={y0} y1={y1} mr={mr} mk={mk} pegangan="kanan" />
          </Gerak>
          <Gerak posisi={[x1, 0, 0.02]} ry={buka ? 1.15 : 0}>
            <Daun x0={-iw / 2} x1={0} y0={y0} y1={y1} mr={mr} mk={mk} pegangan="kiri" />
          </Gerak>
        </group>
      )
    case 'pintu-sliding':
    case 'jendela-sliding': {
      const lap = 0.05
      const lebarDaun = iw / 2 + lap
      return (
        <group>
          {kusen}
          <Daun x0={x0} x1={x0 + lebarDaun} y0={y0} y1={y1} z={-0.025} mr={mr} mk={mk} pegangan="kanan" />
          <Gerak posisi={[x1 - lebarDaun, 0, 0.025]} x={buka ? x0 + 0.08 : x1 - lebarDaun}>
            <Daun x0={0} x1={lebarDaun} y0={y0} y1={y1} mr={mr} mk={mk} pegangan="kiri" />
          </Gerak>
        </group>
      )
    }
    case 'pintu-lipat': {
      const n = 4
      const lw = iw / n
      return (
        <group>
          {kusen}
          {Array.from({ length: n }, (_, i) => (
            <Gerak
              key={i}
              posisi={[x0 + lw * i + lw / 2, 0, 0.02]}
              x={buka ? x0 + 0.06 + i * 0.07 : x0 + lw * i + lw / 2}
              ry={buka ? (i % 2 ? -1.35 : 1.35) : i % 2 ? -0.06 : 0.06}
            >
              <Daun x0={-lw / 2} x1={lw / 2} y0={y0} y1={y1} mr={mr} mk={mk} pegangan={i === n - 1 ? 'kiri' : undefined} />
            </Gerak>
          ))}
        </group>
      )
    }
    case 'jendela-casement-1':
      return (
        <group>
          {kusen}
          <Gerak posisi={[x0, 0, 0.03]} ry={buka ? -1.0 : 0}>
            <Daun x0={0} x1={iw} y0={y0} y1={y1} mr={mr} mk={mk} pegangan="kanan" />
          </Gerak>
        </group>
      )
    case 'jendela-casement-2':
      return (
        <group>
          {kusen}
          <Gerak posisi={[x0, 0, 0.03]} ry={buka ? -0.95 : 0}>
            <Daun x0={0} x1={iw / 2} y0={y0} y1={y1} mr={mr} mk={mk} pegangan="kanan" />
          </Gerak>
          <Gerak posisi={[x1, 0, 0.03]} ry={buka ? 0.95 : 0}>
            <Daun x0={-iw / 2} x1={0} y0={y0} y1={y1} mr={mr} mk={mk} pegangan="kiri" />
          </Gerak>
        </group>
      )
    case 'jendela-jungkit':
      return (
        <group>
          {kusen}
          <Gerak posisi={[0, y1, 0.03]} rx={buka ? -0.55 : 0}>
            <Daun x0={x0} x1={x1} y0={y0 - y1} y1={0} mr={mr} mk={mk} />
          </Gerak>
        </group>
      )
    default:
      return (
        <group>
          {kusen}
          <Kaca x0={x0} x1={x1} y0={y0} y1={y1} m={mk} />
        </group>
      )
  }
}

/** true bila bentuk ini punya bagian yang bisa dibuka. */
export const bisaDibuka = (b: Bentuk) =>
  b.startsWith('pintu') || (b.startsWith('jendela') && b !== 'jendela-mati') || b === 'partisi-shower' || (b.startsWith('perabot-') && b !== 'perabot-aquarium')

// ---------- kanopi (titik asal: tengah dinding, di ketinggian lantai teras) ----------

export const Kanopi = ({
  w,
  panjang,
  v,
  tinggiDinding,
  nyala,
}: {
  w: number
  panjang: number
  v: Tampilan
  tinggiDinding: number
  nyala: boolean
}) => {
  const mr = useRangka(v.rangka)
  const mk = useKaca(v.kaca)
  const led = useLed()
  const yBelakang = tinggiDinding - 0.12
  const yDepan = tinggiDinding - 0.12 - panjang * 0.12
  const lengkung = v.bentuk === 'kanopi-lengkung'
  const n = lengkung ? 10 : 1
  const titik: [number, number][] = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n
    const z = 0.1 + t * (panjang - 0.1)
    const y = yBelakang + (yDepan - yBelakang) * t + (lengkung ? Math.sin(Math.PI * t) * 0.35 : 0)
    return [z, y]
  })
  const jumlahUsuk = Math.max(2, Math.round(w / 0.9) + 1)
  const [zDepan, yUjung] = titik[n]

  return (
    <group>
      {titik.slice(0, -1).map(([z1, y1], i) => {
        const [z2, y2] = titik[i + 1]
        const len = Math.hypot(z2 - z1, y2 - y1)
        const sudut = Math.atan2(y2 - y1, z2 - z1)
        return (
          <group key={i} position={[0, (y1 + y2) / 2, (z1 + z2) / 2]} rotation={[-sudut, 0, 0]}>
            <mesh material={mk} renderOrder={2}>
              <boxGeometry args={[w, 0.012, len + 0.002]} />
            </mesh>
            {Array.from({ length: jumlahUsuk }, (_, j) => (
              <Balok key={j} p={[-w / 2 + 0.03 + (j * (w - 0.06)) / (jumlahUsuk - 1), -0.05, 0]} s={[0.05, 0.08, len + 0.01]} m={mr} />
            ))}
          </group>
        )
      })}
      <Balok p={[0, yBelakang - 0.05, 0.08]} s={[w, 0.1, 0.06]} m={mr} />
      <Balok p={[0, yUjung - 0.06, zDepan]} s={[w, 0.12, 0.08]} m={mr} />
      {[-1, 1].map((s) => (
        <Balok key={s} p={[s * (w / 2 - 0.06), (yUjung - 0.06) / 2, zDepan]} s={[0.08, yUjung - 0.06, 0.08]} m={mr} />
      ))}
      {nyala && (
        <>
          <mesh position={[0, yUjung - 0.125, zDepan - 0.02]} material={led}>
            <boxGeometry args={[w - 0.2, 0.012, 0.03]} />
          </mesh>
          <pointLight position={[0, yUjung - 0.3, zDepan * 0.6]} intensity={6} distance={6} color="#ffcf87" decay={1.6} />
        </>
      )}
    </group>
  )
}

// ---------- partisi (titik asal: tengah-bawah) ----------

export const Partisi = ({ w, h, v, buka }: { w: number; h: number; v: Tampilan; buka: boolean }) => {
  const mr = useRangka(v.rangka)
  const mk = useKaca(v.kaca)
  if (v.bentuk === 'partisi-rangka') {
    const kolom = Math.max(1, Math.round(w / 0.9))
    return (
      <group>
        <Bingkai x0={-w / 2} x1={w / 2} y0={0} y1={h} t={0.05} d={0.08} m={mr} />
        <Balok p={[0, 1.0, 0]} s={[w, 0.05, 0.08]} m={mr} />
        {Array.from({ length: kolom - 1 }, (_, i) => (
          <Balok key={i} p={[-w / 2 + ((i + 1) * w) / kolom, h / 2, 0]} s={[0.05, h, 0.08]} m={mr} />
        ))}
        <Kaca x0={-w / 2 + 0.05} x1={w / 2 - 0.05} y0={0.05} y1={h - 0.05} m={mk} />
      </group>
    )
  }
  if (v.bentuk === 'partisi-shower') {
    const tetap = w * 0.55
    return (
      <group>
        <Kaca x0={-w / 2} x1={-w / 2 + tetap} y0={0.02} y1={h} m={mk} />
        <Balok p={[-w / 2 + tetap / 2, 0.015, 0]} s={[tetap, 0.03, 0.04]} m={mr} />
        <Balok p={[-w / 2 + tetap / 2, h + 0.01, -0.3]} s={[0.02, 0.02, 0.6]} m={mr} />
        <Gerak posisi={[-w / 2 + tetap + 0.01, 0, 0]} ry={buka ? -1.2 : -0.05}>
          <Kaca x0={0} x1={w - tetap - 0.02} y0={0.05} y1={h - 0.02} m={mk} />
          {[0.3, h - 0.3].map((y) => (
            <Balok key={y} p={[0.04, y, 0]} s={[0.07, 0.1, 0.03]} m={mr} />
          ))}
          <Balok p={[w - tetap - 0.12, 1.05, 0.03]} s={[0.025, 0.45, 0.025]} m={mr} />
        </Gerak>
      </group>
    )
  }
  return (
    <group>
      <Kaca x0={-w / 2} x1={w / 2} y0={0.04} y1={h} m={mk} />
      <Balok p={[0, 0.02, 0]} s={[w, 0.04, 0.05]} m={mr} />
      {[-1, 1].map((sx) => (
        <Balok key={sx} p={[sx * (w / 2 - 0.05), h - 0.06, 0]} s={[0.08, 0.06, 0.03]} m={mr} />
      ))}
    </group>
  )
}

// ---------- railing (titik asal: tengah-bawah) ----------

export const Railing = ({ panjang, h, v, nyala }: { panjang: number; h: number; v: Tampilan; nyala: boolean }) => {
  const mr = useRangka(v.rangka)
  const mk = useKaca(v.kaca)
  const led = useLed()
  const x0 = -panjang / 2
  const lampu = nyala && (
    <>
      <mesh position={[0, 0.005, 0.07]} material={led}>
        <boxGeometry args={[panjang, 0.01, 0.02]} />
      </mesh>
      <pointLight position={[0, 0.25, 0.4]} intensity={3} distance={3} color="#ffcf87" decay={1.6} />
    </>
  )
  if (v.bentuk === 'railing-frameless') {
    const n = Math.max(1, Math.ceil(panjang / 1.2))
    const lw = panjang / n
    return (
      <group>
        <Balok p={[0, 0.06, 0]} s={[panjang, 0.12, 0.1]} m={mr} />
        {Array.from({ length: n }, (_, i) => (
          <Kaca key={i} x0={x0 + i * lw + 0.006} x1={x0 + (i + 1) * lw - 0.006} y0={0.1} y1={h} m={mk} />
        ))}
        <Balok p={[0, h + 0.01, 0]} s={[panjang, 0.03, 0.035]} m={mr} />
        {lampu}
      </group>
    )
  }
  const n = Math.max(1, Math.ceil(panjang / 1.0))
  const lw = panjang / n
  return (
    <group>
      {Array.from({ length: n + 1 }, (_, i) => (
        <mesh key={i} position={[x0 + i * lw, (h + 0.05) / 2, 0]} material={mr} castShadow>
          <cylinderGeometry args={[0.025, 0.025, h + 0.05, 16]} />
        </mesh>
      ))}
      {Array.from({ length: n }, (_, i) => (
        <Kaca key={i} x0={x0 + i * lw + 0.05} x1={x0 + (i + 1) * lw - 0.05} y0={0.12} y1={h - 0.08} m={mk} />
      ))}
      <mesh position={[0, h + 0.05, 0]} rotation={[0, 0, Math.PI / 2]} material={mr} castShadow>
        <cylinderGeometry args={[0.03, 0.03, panjang + 0.06, 16]} />
      </mesh>
      {lampu}
    </group>
  )
}
