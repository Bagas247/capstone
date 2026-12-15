'use client'

import { useMemo } from 'react'
import * as THREE from 'three'

import { Balok, Bingkai, Gerak, useBuang, useKaca, useRangka, type Tampilan } from './bagian3d'

// Perabot aluminium. Titik asal: tengah-bawah, menempel dinding belakang, menghadap +z.

const useBahan = (warna: string, opsi: THREE.MeshStandardMaterialParameters = {}) =>
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useBuang(useMemo(() => new THREE.MeshStandardMaterial({ color: warna, roughness: 0.6, ...opsi }), [warna]))

/** Deretan pintu lemari berengsel, dari x0 sampai x1. */
const PintuKabinet = ({
  x0,
  x1,
  y0,
  y1,
  z,
  n,
  mr,
  mk,
  buka,
}: {
  x0: number
  x1: number
  y0: number
  y1: number
  z: number
  n: number
  mr: THREE.Material
  mk: THREE.Material
  buka: boolean
}) => {
  const lw = (x1 - x0) / n
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const kiri = i % 2 === 0
        const engsel = kiri ? x0 + i * lw : x0 + (i + 1) * lw
        const ax = kiri ? 0.004 : -lw + 0.004
        const bx = kiri ? lw - 0.004 : -0.004
        return (
          <Gerak key={i} posisi={[engsel, 0, z]} ry={buka ? (kiri ? -1.3 : 1.3) : 0}>
            <Bingkai x0={ax} x1={bx} y0={y0} y1={y1} t={0.025} d={0.025} m={mr} />
            <mesh position={[(ax + bx) / 2, (y0 + y1) / 2, 0]} material={mk} renderOrder={2}>
              <boxGeometry args={[Math.max(0.02, lw - 0.05), Math.max(0.02, y1 - y0 - 0.05), 0.008]} />
            </mesh>
            <Balok
              p={[kiri ? lw - 0.05 : -lw + 0.05, (y0 + y1) / 2, 0.025]}
              s={[0.015, Math.min(0.25, (y1 - y0) * 0.4), 0.015]}
              m={mr}
            />
          </Gerak>
        )
      })}
    </>
  )
}

/** Badan kabinet: dinding samping/belakang, rak dalam, list rangka depan. */
const Kabinet = ({
  w,
  y0,
  y1,
  d,
  rak,
  mr,
  mDalam,
}: {
  w: number
  y0: number
  y1: number
  d: number
  rak: number
  mr: THREE.Material
  mDalam: THREE.Material
}) => {
  const h = y1 - y0
  return (
    <group>
      <Balok p={[0, (y0 + y1) / 2, -d + 0.01]} s={[w, h, 0.02]} m={mDalam} />
      {[-1, 1].map((sx) => (
        <Balok key={sx} p={[sx * (w / 2 - 0.01), (y0 + y1) / 2, -d / 2]} s={[0.02, h, d]} m={mDalam} />
      ))}
      <Balok p={[0, y0 + 0.01, -d / 2]} s={[w, 0.02, d]} m={mDalam} />
      <Balok p={[0, y1 - 0.01, -d / 2]} s={[w, 0.02, d]} m={mDalam} />
      {Array.from({ length: rak }, (_, i) => (
        <Balok key={i} p={[0, y0 + ((i + 1) * h) / (rak + 1), -d / 2]} s={[w - 0.04, 0.015, d - 0.03]} m={mDalam} />
      ))}
      <Bingkai x0={-w / 2} x1={w / 2} y0={y0} y1={y1} t={0.03} d={0.03} z={-0.015} m={mr} />
    </group>
  )
}

export const Perabot = ({ w, h, v, buka }: { w: number; h: number; v: Tampilan; buka: boolean }) => {
  const mr = useRangka(v.rangka)
  const mk = useKaca(v.kaca)
  const mDalam = useBahan('#e8e6e1', { roughness: 0.8 })
  const mGranit = useBahan('#2f3236', { roughness: 0.35, metalness: 0.1 })
  const mPasir = useBahan('#d9c9a8', { roughness: 1 })
  const mAir = useBuang(
    useMemo(
      () => new THREE.MeshStandardMaterial({ color: '#4fa3c7', transparent: true, opacity: 0.35, depthWrite: false }),
      [],
    ),
  )
  const jumlahPintu = (lebar: number) => Math.max(1, Math.round(lebar / 0.45))

  if (v.bentuk === 'perabot-aquarium') {
    const meja = 0.75
    const d = Math.min(0.5, Math.max(0.3, w * 0.4))
    const y0 = meja
    const dinding: [number, number, number, number, number, number][] = [
      [0, y0 + h / 2, d / 2, w, h, 0.008],
      [0, y0 + h / 2, -d / 2, w, h, 0.008],
      [w / 2, y0 + h / 2, 0, 0.008, h, d],
      [-w / 2, y0 + h / 2, 0, 0.008, h, d],
    ]
    return (
      <group position={[0, 0, d / 2 + 0.05]}>
        {[-1, 1].flatMap((sx) =>
          [-1, 1].map((sz) => (
            <Balok key={`${sx}${sz}`} p={[sx * (w / 2 - 0.02), meja / 2, sz * (d / 2 - 0.02)]} s={[0.04, meja, 0.04]} m={mr} />
          )),
        )}
        <Balok p={[0, meja - 0.02, 0]} s={[w, 0.04, d]} m={mr} />
        {dinding.map(([x, y, z, a, b, c], i) => (
          <mesh key={i} position={[x, y, z]} material={mk} renderOrder={2}>
            <boxGeometry args={[a, b, c]} />
          </mesh>
        ))}
        <mesh position={[0, y0 + (h * 0.85) / 2, 0]} material={mAir} renderOrder={1}>
          <boxGeometry args={[w - 0.02, h * 0.85, d - 0.02]} />
        </mesh>
        <Balok p={[0, y0 + 0.02, 0]} s={[w - 0.02, 0.04, d - 0.02]} m={mPasir} />
        {[y0, y0 + h].map((y) => (
          <group key={y}>
            <Balok p={[0, y, d / 2]} s={[w + 0.02, 0.025, 0.02]} m={mr} />
            <Balok p={[0, y, -d / 2]} s={[w + 0.02, 0.025, 0.02]} m={mr} />
            <Balok p={[w / 2, y, 0]} s={[0.02, 0.025, d]} m={mr} />
            <Balok p={[-w / 2, y, 0]} s={[0.02, 0.025, d]} m={mr} />
          </group>
        ))}
      </group>
    )
  }

  if (v.bentuk === 'perabot-kitchen') {
    const d = 0.6
    const tBawah = Math.min(0.88, h)
    const atas0 = 1.5
    const atas1 = Math.min(h, 2.3)
    return (
      <group position={[0, 0, d]}>
        <Kabinet w={w} y0={0.08} y1={tBawah} d={d} rak={1} mr={mr} mDalam={mDalam} />
        <Balok p={[0, 0.04, -d / 2]} s={[w - 0.04, 0.08, d - 0.06]} m={mr} />
        <PintuKabinet x0={-w / 2 + 0.02} x1={w / 2 - 0.02} y0={0.1} y1={tBawah - 0.02} z={0.005} n={jumlahPintu(w)} mr={mr} mk={mk} buka={buka} />
        <Balok p={[0, tBawah + 0.02, -d / 2 + 0.01]} s={[w + 0.02, 0.04, d + 0.02]} m={mGranit} />
        {atas1 - atas0 > 0.2 && (
          <group position={[0, 0, -d + 0.36]}>
            <Kabinet w={w} y0={atas0} y1={atas1} d={0.36} rak={1} mr={mr} mDalam={mDalam} />
            <PintuKabinet x0={-w / 2 + 0.02} x1={w / 2 - 0.02} y0={atas0 + 0.02} y1={atas1 - 0.02} z={0.005} n={jumlahPintu(w)} mr={mr} mk={mk} buka={buka} />
          </group>
        )}
      </group>
    )
  }

  // lemari & rak sepatu
  const rakSepatu = v.bentuk === 'perabot-rak'
  const d = rakSepatu ? 0.35 : 0.55
  const susun = rakSepatu ? Math.max(1, Math.round(h / 0.22) - 1) : Math.max(1, Math.round(h / 0.45) - 1)
  const n = rakSepatu ? Math.max(2, jumlahPintu(w)) : Math.max(2, Math.round(w / 0.5))
  return (
    <group position={[0, 0, d]}>
      <Kabinet w={w} y0={0.06} y1={h} d={d} rak={susun} mr={mr} mDalam={mDalam} />
      <Balok p={[0, 0.03, -d / 2]} s={[w - 0.04, 0.06, d - 0.06]} m={mr} />
      <PintuKabinet x0={-w / 2 + 0.02} x1={w / 2 - 0.02} y0={0.08} y1={h - 0.02} z={0.005} n={n} mr={mr} mk={mk} buka={buka} />
    </group>
  )
}
