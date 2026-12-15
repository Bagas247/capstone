'use client'

import { ContactShadows, Environment, Html, Lightformer, Line, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'

import { adaLampu, normalisasi, pilihan, type Konfigurasi, type ProdukData, type Slot } from '@/lib/harga'

import { Bukaan, Kanopi, Partisi, Railing, type Tampilan } from './bagian3d'
import { Perabot } from './perabot3d'

// Satuan meter. Lantai rumah & teras di y = LANTAI.
const LANTAI = 0.3
const TINGGI = 3.0
const PUNCAK = LANTAI + TINGGI
const X_KIRI = -3.6
const X_KANAN = 3.6
const X_UJUNG_FASAD = 1.6 // fasad depan berhenti di sini, sisanya dipotong supaya isi rumah terlihat
const Z_BELAKANG = -3.2
const Z_TERAS = 3.0

const POS = {
  pintu: { x: 0 },
  jendela: { x: -2.35, ambang: 0.9 },
  partisi: { x: 2.6, z: -1.5 },
  railing: { x: -2.2, z: Z_TERAS - 0.15 },
  perabot: { x: 2.6, z: Z_BELAKANG + 0.1 },
}

const jepit = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

type Ukuran = { w: number; h: number }

/** Ukuran 3D tiap slot: dari cm konfigurasi, dijepit supaya muat di diorama. */
const ukuranSlot = (slot: Slot, k: Konfigurasi): Ukuran => {
  const w = k.lebar / 100
  const h = k.tinggi / 100
  switch (slot) {
    case 'pintu':
      return { w: jepit(w, 0.7, 2.6), h: jepit(h, 1.8, 2.85) }
    case 'jendela':
      return { w: jepit(w, 0.4, 2.0), h: jepit(h, 0.4, 1.8) }
    case 'kanopi':
      return { w: jepit(w, 1.5, 3.4), h: jepit(h, 1.0, 2.5) }
    case 'partisi':
      return { w: jepit(w, 0.6, 1.8), h: jepit(h, 1.8, 2.9) }
    case 'railing':
      return { w: jepit(w, 1.0, 2.8), h: jepit(h, 0.9, 1.2) }
    case 'perabot':
      return { w: jepit(w, 0.4, 1.8), h: jepit(h, 0.25, 2.3) }
  }
}

const tampilanDari = (p: ProdukData, k: Konfigurasi): Tampilan => {
  const { model, warna, kaca } = pilihan(p, k)
  return {
    bentuk: model?.bentuk ?? 'jendela-mati',
    rangka: warna?.hex ?? '#c4c8cc',
    kaca: {
      warna: kaca?.warnaHex ?? '#cfe8de',
      opasitas: kaca?.opasitas ?? 0.25,
      buram: !!kaca?.buram,
    },
  }
}

// ---------- dinding dengan lubang ----------

type Lubang = { x0: number; x1: number; y0: number; y1: number }

const DindingDepan = ({ lubang, m }: { lubang: Lubang[]; m: THREE.Material }) => {
  const xs = [X_KIRI, X_UJUNG_FASAD, ...lubang.flatMap((l) => [l.x0, l.x1])]
    .filter((x) => x >= X_KIRI && x <= X_UJUNG_FASAD)
    .sort((a, b) => a - b)
  const potong: ReactNode[] = []
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i]
    const b = xs[i + 1]
    if (b - a < 0.001) continue
    const tengah = (a + b) / 2
    const l = lubang.find((q) => tengah > q.x0 && tengah < q.x1)
    const bagian = l
      ? [
          [LANTAI, l.y0],
          [l.y1, PUNCAK],
        ]
      : [[LANTAI, PUNCAK]]
    bagian.forEach(([y0, y1], j) => {
      if (y1 - y0 < 0.001) return
      potong.push(
        <mesh key={`${i}-${j}`} position={[tengah, (y0 + y1) / 2, 0]} material={m} castShadow receiveShadow>
          <boxGeometry args={[b - a, y1 - y0, 0.2]} />
        </mesh>,
      )
    })
  }
  return <group>{potong}</group>
}

// ---------- garis ukuran (kuning meteran) ----------

const GarisUkuran = ({ dari, ke, label, geser, tampil }: { dari: V3; ke: V3; label: string; geser: V3; tampil: boolean }) => {
  const a = new THREE.Vector3(...dari).add(new THREE.Vector3(...geser))
  const b = new THREE.Vector3(...ke).add(new THREE.Vector3(...geser))
  const tengah = a.clone().add(b).multiplyScalar(0.5)
  const arahGeser = new THREE.Vector3(...geser).normalize().multiplyScalar(0.08)
  return (
    <group visible={tampil}>
      <Line points={[a, b]} color="#f2c230" lineWidth={2.5} />
      <Line points={[a.clone().sub(arahGeser), a.clone().add(arahGeser)]} color="#f2c230" lineWidth={2.5} />
      <Line points={[b.clone().sub(arahGeser), b.clone().add(arahGeser)]} color="#f2c230" lineWidth={2.5} />
      <Html position={tengah} center zIndexRange={[20, 0]} style={{ display: tampil ? undefined : 'none' }}>
        <span className="label-ukuran">{label}</span>
      </Html>
    </group>
  )
}

type V3 = [number, number, number]

// ---------- slot yang bisa diklik ----------

const SlotKlik = ({
  slot,
  nama,
  aktif,
  disorot,
  onPilih,
  onSorot,
  labelPos,
  children,
}: {
  slot: Slot
  nama: string
  aktif: boolean
  disorot: boolean
  onPilih: (s: Slot) => void
  onSorot: (s: Slot | null) => void
  labelPos: V3
  children: ReactNode
}) => (
  <group
    onClick={(e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation()
      onPilih(slot)
    }}
    onPointerOver={(e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      onSorot(slot)
    }}
    onPointerOut={() => onSorot(null)}
  >
    {children}
    <Html
      position={labelPos}
      center
      zIndexRange={[30, 0]}
      style={{ pointerEvents: 'none', display: disorot && !aktif ? undefined : 'none' }}
    >
      <span className="label-slot">
        {nama}
        <small>Klik untuk mengatur</small>
      </span>
    </Html>
  </group>
)

// ---------- adegan ----------

export type Sudut = 'depan' | 'atas' | 'dalam'

type Props = {
  produkPerSlot: Partial<Record<Slot, ProdukData>>
  konfigurasi: Record<string, Konfigurasi>
  slugAktif: string | null
  onPilih: (slug: string) => void
  buka: Partial<Record<Slot, boolean>>
  malam: boolean
  sudut: { nama: Sudut; kali: number }
  onKanvas?: (c: HTMLCanvasElement) => void
}

// ---------- kamera: terbang ke produk yang dipilih ----------

type Titik = { pos: V3; target: V3 }
const KAMERA: Record<Slot | Sudut, Titik> = {
  depan: { pos: [3.2, 4.4, 11], target: [0, 1.4, 0] },
  atas: { pos: [0.01, 12.5, 5.5], target: [0, 0.4, 0] },
  dalam: { pos: [1.2, 1.75, -2.7], target: [-0.6, 1.4, 0] },
  pintu: { pos: [0.9, 2.1, 5.4], target: [0, 1.35, 0] },
  jendela: { pos: [-3.3, 2.1, 4.3], target: [-2.35, 1.75, 0] },
  kanopi: { pos: [3.6, 4.6, 7.2], target: [0, 2.3, 1.2] },
  partisi: { pos: [3.1, 3.0, 3.4], target: [2.6, 1.4, -1.5] },
  railing: { pos: [-0.8, 2.1, 6.3], target: [-2.2, 0.8, 2.85] },
  perabot: { pos: [2.3, 2.0, 0.4], target: [2.6, 1.0, -2.7] },
}

const KameraRig = ({ slotAktif, sudut }: { slotAktif: Slot | null; sudut: Props['sudut'] }) => {
  const controls = useThree((s) => s.controls) as unknown as {
    target: THREE.Vector3
    update: () => void
    addEventListener: (e: string, f: () => void) => void
    removeEventListener: (e: string, f: () => void) => void
  } | null
  const camera = useThree((s) => s.camera)
  const ukuran = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  const tujuan = useRef<{ pos: THREE.Vector3; target: THREE.Vector3; sampai: number } | null>(null)
  const pertama = useRef(true)

  const set = (t: Titik) => {
    const target = new THREE.Vector3(...t.target)
    const pos = new THREE.Vector3(...t.pos)
    // layar tegak (HP): mundurkan kamera supaya objek tetap muat
    const aspek = ukuran.width / Math.max(1, ukuran.height)
    if (aspek < 1) pos.sub(target).multiplyScalar(Math.min(1.9, 1 / aspek) * 0.9).add(target)
    tujuan.current = { pos, target, sampai: performance.now() + 2600 }
    invalidate()
  }

  // pilihan produk / tombol sudut pandang
  useEffect(() => {
    if (!controls) return
    if (pertama.current) {
      pertama.current = false
      const kurangiGerak = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      if (!kurangiGerak && !slotAktif) camera.position.set(11, 10, 20) // pembukaan: terbang masuk sekali
    }
    set(slotAktif ? KAMERA[slotAktif] : KAMERA[sudut.nama])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls, slotAktif, sudut.kali])

  // pengguna mulai memutar → lepaskan animasi
  useEffect(() => {
    if (!controls) return
    const lepas = () => (tujuan.current = null)
    controls.addEventListener('start', lepas)
    return () => controls.removeEventListener('start', lepas)
  }, [controls])

  useFrame((_, dt) => {
    const t = tujuan.current
    if (!t || !controls) return
    const k = 1 - Math.exp(-3.2 * Math.min(dt, 0.05))
    camera.position.lerp(t.pos, k)
    controls.target.lerp(t.target, k)
    controls.update()
    invalidate()
    if ((camera.position.distanceTo(t.pos) < 0.01 && controls.target.distanceTo(t.target) < 0.01) || performance.now() > t.sampai) {
      tujuan.current = null
    }
  })
  return null
}

const Adegan = ({ produkPerSlot, konfigurasi, slugAktif, onPilih, buka, malam }: Props) => {
  const [sorot, setSorot] = useState<Slot | null>(null)

  useEffect(() => {
    document.body.style.cursor = sorot ? 'pointer' : ''
    return () => {
      document.body.style.cursor = ''
    }
  }, [sorot])

  const mDinding = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f4f3ef', roughness: 0.9 }), [])
  const mDalam = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ebe8e1', roughness: 0.95 }), [])
  const mLantai = useMemo(() => new THREE.MeshStandardMaterial({ color: '#a7aea9', roughness: 0.85 }), [])
  const mLantaiDalam = useMemo(() => new THREE.MeshStandardMaterial({ color: '#c7b597', roughness: 0.75 }), [])
  useEffect(
    () => () => [mDinding, mDalam, mLantai, mLantaiDalam].forEach((m) => m.dispose()),
    [mDinding, mDalam, mLantai, mLantaiDalam],
  )

  const data = (slot: Slot) => {
    const p = produkPerSlot[slot]
    if (!p) return null
    const k = normalisasi(p, konfigurasi[p.slug] ?? {})
    return { p, k, u: ukuranSlot(slot, k), v: tampilanDari(p, normalisasi(p, k)) }
  }

  const pintu = data('pintu')
  const jendela = data('jendela')
  const kanopi = data('kanopi')
  const partisi = data('partisi')
  const railing = data('railing')
  const perabot = data('perabot')

  const lubang: Lubang[] = []
  if (pintu) lubang.push({ x0: POS.pintu.x - pintu.u.w / 2, x1: POS.pintu.x + pintu.u.w / 2, y0: LANTAI, y1: LANTAI + pintu.u.h })
  if (jendela) {
    const y0 = LANTAI + POS.jendela.ambang
    lubang.push({ x0: POS.jendela.x - jendela.u.w / 2, x1: POS.jendela.x + jendela.u.w / 2, y0, y1: y0 + jendela.u.h })
  }

  const aktif = (slot: Slot) => !!slugAktif && produkPerSlot[slot]?.slug === slugAktif
  const pilih = (slot: Slot) => {
    const p = produkPerSlot[slot]
    if (p) onPilih(p.slug)
  }
  const cm = (m: number) => `${Math.round(m * 100)} cm`
  const k = (slot: Slot) => {
    const d = data(slot)
    return d ? d.k : null
  }

  return (
    <>
      <color attach="background" args={[malam ? '#1b2226' : '#cdd3d0']} />
      <fog attach="fog" args={[malam ? '#1b2226' : '#cdd3d0', 20, 38]} />
      <hemisphereLight args={malam ? ['#7d8fa8', '#1b2226', 0.35] : ['#ffffff', '#9aa29e', 0.75]} />
      {malam && (
        <>
          <pointLight position={[-0.5, 2.7, -1.6]} intensity={9} distance={7} color="#ffc97a" decay={1.4} castShadow />
          <mesh position={[-0.5, 2.85, -1.6]}>
            <sphereGeometry args={[0.09, 16, 16]} />
            <meshStandardMaterial color="#fff2d0" emissive="#ffc97a" emissiveIntensity={4} />
          </mesh>
        </>
      )}
      <directionalLight
        position={[5, 9, 7]}
        intensity={malam ? 0.35 : 1.6}
        color={malam ? '#9fb3d1' : '#ffffff'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-bias={-0.0004}
      />
      <Environment resolution={128} frames={1}>
        <Lightformer intensity={2} position={[0, 5, 5]} scale={[10, 4, 1]} />
        <Lightformer intensity={1} position={[-6, 3, 0]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer intensity={0.6} color="#cfe8de" position={[6, 2, -2]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
      </Environment>

      {/* tanah, lantai rumah, teras */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#bcc3be" roughness={1} />
      </mesh>
      <mesh position={[0, LANTAI / 2, (Z_BELAKANG + 0) / 2]} material={mLantaiDalam} receiveShadow>
        <boxGeometry args={[X_KANAN - X_KIRI, LANTAI, -Z_BELAKANG]} />
      </mesh>
      <mesh position={[0, LANTAI / 2, Z_TERAS / 2]} material={mLantai} receiveShadow>
        <boxGeometry args={[X_KANAN - X_KIRI, LANTAI, Z_TERAS]} />
      </mesh>

      {/* dinding */}
      <DindingDepan lubang={lubang} m={mDinding} />
      <mesh position={[0, LANTAI + TINGGI / 2, Z_BELAKANG]} material={mDalam} receiveShadow castShadow>
        <boxGeometry args={[X_KANAN - X_KIRI, TINGGI, 0.2]} />
      </mesh>
      <mesh position={[X_KIRI, LANTAI + TINGGI / 2, Z_BELAKANG / 2]} material={mDalam} receiveShadow castShadow>
        <boxGeometry args={[0.2, TINGGI, -Z_BELAKANG]} />
      </mesh>
      <mesh position={[X_KANAN, LANTAI + TINGGI / 2, Z_BELAKANG / 2]} material={mDalam} receiveShadow castShadow>
        <boxGeometry args={[0.2, TINGGI, -Z_BELAKANG]} />
      </mesh>
      {/* sisi potong fasad (tepi tebal supaya terbaca sebagai potongan) */}
      <mesh position={[X_UJUNG_FASAD + 0.02, LANTAI + TINGGI / 2, 0]}>
        <boxGeometry args={[0.04, TINGGI, 0.21]} />
        <meshStandardMaterial color="#9aa29e" />
      </mesh>

      {pintu && (
        <SlotKlik
          slot="pintu"
          nama={pintu.p.nama}
          aktif={aktif('pintu')}
          disorot={sorot === 'pintu'}
          onPilih={pilih}
          onSorot={setSorot}
          labelPos={[POS.pintu.x, LANTAI + pintu.u.h + 0.35, 0.3]}
        >
          <group position={[POS.pintu.x, LANTAI, 0]}>
            <Bukaan w={pintu.u.w} h={pintu.u.h} v={pintu.v} buka={!!buka.pintu} />
          </group>
        </SlotKlik>
      )}

      {jendela && (
        <SlotKlik
          slot="jendela"
          nama={jendela.p.nama}
          aktif={aktif('jendela')}
          disorot={sorot === 'jendela'}
          onPilih={pilih}
          onSorot={setSorot}
          labelPos={[POS.jendela.x, LANTAI + POS.jendela.ambang + jendela.u.h + 0.3, 0.3]}
        >
          <group position={[POS.jendela.x, LANTAI + POS.jendela.ambang, 0]}>
            <Bukaan w={jendela.u.w} h={jendela.u.h} v={jendela.v} buka={!!buka.jendela} />
          </group>
        </SlotKlik>
      )}

      {kanopi && (
        <SlotKlik
          slot="kanopi"
          nama={kanopi.p.nama}
          aktif={aktif('kanopi')}
          disorot={sorot === 'kanopi'}
          onPilih={pilih}
          onSorot={setSorot}
          labelPos={[POS.pintu.x, PUNCAK + 0.4, kanopi.u.h / 2]}
        >
          <group position={[POS.pintu.x, LANTAI, 0]}>
            <Kanopi w={kanopi.u.w} panjang={kanopi.u.h} v={kanopi.v} tinggiDinding={TINGGI} nyala={malam && adaLampu(kanopi.p, kanopi.k)} />
          </group>
        </SlotKlik>
      )}

      {partisi && !aktif('perabot') && (
        <SlotKlik
          slot="partisi"
          nama={partisi.p.nama}
          aktif={aktif('partisi')}
          disorot={sorot === 'partisi'}
          onPilih={pilih}
          onSorot={setSorot}
          labelPos={[POS.partisi.x, LANTAI + partisi.u.h + 0.3, POS.partisi.z]}
        >
          <group position={[POS.partisi.x, LANTAI, POS.partisi.z]}>
            <Partisi w={partisi.u.w} h={partisi.u.h} v={partisi.v} buka={!!buka.partisi} />
          </group>
        </SlotKlik>
      )}

      {railing && (
        <SlotKlik
          slot="railing"
          nama={railing.p.nama}
          aktif={aktif('railing')}
          disorot={sorot === 'railing'}
          onPilih={pilih}
          onSorot={setSorot}
          labelPos={[POS.railing.x, LANTAI + railing.u.h + 0.35, POS.railing.z]}
        >
          <group position={[POS.railing.x, LANTAI, POS.railing.z]}>
            <Railing panjang={railing.u.w} h={railing.u.h} v={railing.v} nyala={malam && adaLampu(railing.p, railing.k)} />
          </group>
        </SlotKlik>
      )}

      {/* garis ukuran untuk produk yang sedang diatur */}
      {pintu && (
        <>
          <GarisUkuran tampil={aktif('pintu')}
            dari={[POS.pintu.x - pintu.u.w / 2, LANTAI + pintu.u.h, 0.15]}
            ke={[POS.pintu.x + pintu.u.w / 2, LANTAI + pintu.u.h, 0.15]}
            geser={[0, 0.18, 0]}
            label={cm(k('pintu')!.lebar / 100)}
          />
          <GarisUkuran tampil={aktif('pintu')}
            dari={[POS.pintu.x + pintu.u.w / 2, LANTAI, 0.15]}
            ke={[POS.pintu.x + pintu.u.w / 2, LANTAI + pintu.u.h, 0.15]}
            geser={[0.2, 0, 0]}
            label={cm(k('pintu')!.tinggi / 100)}
          />
        </>
      )}
      {jendela && (
        <>
          <GarisUkuran tampil={aktif('jendela')}
            dari={[POS.jendela.x - jendela.u.w / 2, LANTAI + POS.jendela.ambang + jendela.u.h, 0.15]}
            ke={[POS.jendela.x + jendela.u.w / 2, LANTAI + POS.jendela.ambang + jendela.u.h, 0.15]}
            geser={[0, 0.18, 0]}
            label={cm(k('jendela')!.lebar / 100)}
          />
          <GarisUkuran tampil={aktif('jendela')}
            dari={[POS.jendela.x - jendela.u.w / 2, LANTAI + POS.jendela.ambang, 0.15]}
            ke={[POS.jendela.x - jendela.u.w / 2, LANTAI + POS.jendela.ambang + jendela.u.h, 0.15]}
            geser={[-0.2, 0, 0]}
            label={cm(k('jendela')!.tinggi / 100)}
          />
        </>
      )}
      {kanopi && (
        <>
          <GarisUkuran tampil={aktif('kanopi')}
            dari={[POS.pintu.x - kanopi.u.w / 2, LANTAI + 0.02, kanopi.u.h + 0.1]}
            ke={[POS.pintu.x + kanopi.u.w / 2, LANTAI + 0.02, kanopi.u.h + 0.1]}
            geser={[0, 0, 0.15]}
            label={cm(k('kanopi')!.lebar / 100)}
          />
          <GarisUkuran tampil={aktif('kanopi')}
            dari={[POS.pintu.x + kanopi.u.w / 2, LANTAI + 0.02, 0.1]}
            ke={[POS.pintu.x + kanopi.u.w / 2, LANTAI + 0.02, kanopi.u.h + 0.1]}
            geser={[0.25, 0, 0]}
            label={cm(k('kanopi')!.tinggi / 100)}
          />
        </>
      )}
      {partisi && (
        <>
          <GarisUkuran tampil={aktif('partisi')}
            dari={[POS.partisi.x - partisi.u.w / 2, LANTAI + partisi.u.h, POS.partisi.z]}
            ke={[POS.partisi.x + partisi.u.w / 2, LANTAI + partisi.u.h, POS.partisi.z]}
            geser={[0, 0.15, 0]}
            label={cm(k('partisi')!.lebar / 100)}
          />
          <GarisUkuran tampil={aktif('partisi')}
            dari={[POS.partisi.x - partisi.u.w / 2, LANTAI, POS.partisi.z]}
            ke={[POS.partisi.x - partisi.u.w / 2, LANTAI + partisi.u.h, POS.partisi.z]}
            geser={[-0.18, 0, 0]}
            label={cm(k('partisi')!.tinggi / 100)}
          />
        </>
      )}
      {railing && (
        <>
          <GarisUkuran tampil={aktif('railing')}
            dari={[POS.railing.x - railing.u.w / 2, LANTAI + 0.01, POS.railing.z]}
            ke={[POS.railing.x + railing.u.w / 2, LANTAI + 0.01, POS.railing.z]}
            geser={[0, 0, 0.12]}
            label={cm(k('railing')!.lebar / 100)}
          />
          <GarisUkuran tampil={aktif('railing')}
            dari={[POS.railing.x + railing.u.w / 2, LANTAI, POS.railing.z]}
            ke={[POS.railing.x + railing.u.w / 2, LANTAI + railing.u.h, POS.railing.z]}
            geser={[0.18, 0, 0]}
            label={cm(k('railing')!.tinggi / 100)}
          />
        </>
      )}

      {perabot && (
        <SlotKlik
          slot="perabot"
          nama={perabot.p.nama}
          aktif={aktif('perabot')}
          disorot={sorot === 'perabot'}
          onPilih={pilih}
          onSorot={setSorot}
          labelPos={[POS.perabot.x, LANTAI + Math.max(perabot.u.h, 1) + 0.4, POS.perabot.z + 0.4]}
        >
          <group position={[POS.perabot.x, LANTAI, POS.perabot.z]}>
            <Perabot w={perabot.u.w} h={perabot.u.h} v={perabot.v} buka={!!buka.perabot} />
          </group>
        </SlotKlik>
      )}
      {perabot && (
        <>
          <GarisUkuran
            tampil={aktif('perabot')}
            dari={[POS.perabot.x - perabot.u.w / 2, LANTAI + 0.01, POS.perabot.z + 0.7]}
            ke={[POS.perabot.x + perabot.u.w / 2, LANTAI + 0.01, POS.perabot.z + 0.7]}
            geser={[0, 0, 0.1]}
            label={`${k('perabot')?.lebar} cm`}
          />
          <GarisUkuran
            tampil={aktif('perabot')}
            dari={[POS.perabot.x - perabot.u.w / 2, LANTAI, POS.perabot.z + 0.7]}
            ke={[POS.perabot.x - perabot.u.w / 2, LANTAI + perabot.u.h + (perabot.v.bentuk === 'perabot-aquarium' ? 0.75 : 0), POS.perabot.z + 0.7]}
            geser={[-0.15, 0, 0]}
            label={`${k('perabot')?.tinggi} cm`}
          />
        </>
      )}

      <ContactShadows position={[0, 0.005, 0]} opacity={malam ? 0.15 : 0.35} scale={20} blur={2.4} far={4} />
    </>
  )
}

export default function Ruangan(props: Props) {
  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap }}
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ position: [3.2, 4.4, 11], fov: 38 }}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      onCreated={({ gl }) => props.onKanvas?.(gl.domElement)}
      aria-label="Ruangan 3D berisi pintu, jendela, kanopi, partisi kaca, dan railing"
    >
      <Suspense fallback={null}>
        <Adegan {...props} />
      </Suspense>
      <OrbitControls target={[0, 1.4, 0]} enablePan={false} minDistance={1.5} maxDistance={20} minPolarAngle={0.05} maxPolarAngle={1.5} enableDamping makeDefault />
      <KameraRig
        slotAktif={(Object.keys(props.produkPerSlot) as Slot[]).find((s) => props.produkPerSlot[s]?.slug === props.slugAktif) ?? null}
        sudut={props.sudut}
      />
    </Canvas>
  )
}
