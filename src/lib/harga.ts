// Dipakai bersama oleh browser (estimasi langsung) dan server (hitung ulang saat penawaran disimpan,
// supaya harga tidak bisa dimanipulasi dari browser).

export const BENTUK = [
  { value: 'pintu-swing-1', label: 'Pintu swing 1 daun' },
  { value: 'pintu-swing-2', label: 'Pintu swing 2 daun' },
  { value: 'pintu-sliding', label: 'Pintu geser (sliding)' },
  { value: 'pintu-lipat', label: 'Pintu lipat (folding)' },
  { value: 'pintu-panel', label: 'Pintu panel (bawah solid)' },
  { value: 'pintu-solid', label: 'Pintu panel penuh (ACP / spandrel)' },
  { value: 'jendela-casement-1', label: 'Jendela casement 1 daun' },
  { value: 'jendela-casement-2', label: 'Jendela casement 2 daun' },
  { value: 'jendela-sliding', label: 'Jendela geser' },
  { value: 'jendela-mati', label: 'Jendela mati (fix)' },
  { value: 'jendela-jungkit', label: 'Jendela jungkit' },
  { value: 'kanopi-datar', label: 'Kanopi datar' },
  { value: 'kanopi-lengkung', label: 'Kanopi lengkung' },
  { value: 'partisi-frameless', label: 'Partisi kaca tanpa rangka' },
  { value: 'partisi-rangka', label: 'Partisi kaca berangka' },
  { value: 'partisi-shower', label: 'Shower screen' },
  { value: 'railing-frameless', label: 'Railing kaca tanpa tiang' },
  { value: 'railing-tiang', label: 'Railing kaca dengan tiang' },
  { value: 'perabot-kitchen', label: 'Kitchen set' },
  { value: 'perabot-lemari', label: 'Lemari' },
  { value: 'perabot-rak', label: 'Rak sepatu' },
  { value: 'perabot-aquarium', label: 'Aquarium' },
] as const

export type Bentuk = (typeof BENTUK)[number]['value']

export const SLOT = [
  { value: 'pintu', label: 'Pintu (dinding depan, tengah)' },
  { value: 'jendela', label: 'Jendela (dinding depan, kiri)' },
  { value: 'kanopi', label: 'Kanopi (atas teras)' },
  { value: 'partisi', label: 'Partisi kaca (dalam ruangan)' },
  { value: 'railing', label: 'Railing (tepi teras)' },
  { value: 'perabot', label: 'Perabot (dalam ruangan, dinding belakang)' },
] as const

export type Slot = (typeof SLOT)[number]['value']

type Baris = { id?: string | null }

export type ProdukData = {
  id: number | string
  nama: string
  slug: string
  kategori?: string | null
  slotRuangan?: Slot | null
  ringkasan?: string | null
  deskripsi?: string | null
  hargaDasarPerM2: number
  hargaMinimum?: number | null
  labelTinggi?: string | null
  garansi?: string | null
  jaminan?: ({ cakupan: string; bulan: number } & Baris)[] | null
  estimasiPengerjaan?: string | null
  fitur?: ({ teks: string } & Baris)[] | null
  model?:
    | ({ nama: string; bentuk: Bentuk; tambahanPerM2?: number | null; keterangan?: string | null } & Baris)[]
    | null
  warna?: ({ nama: string; hex: string; tambahanPerM2?: number | null } & Baris)[] | null
  kaca?:
    | ({
        nama: string
        tebalMm?: number | null
        tambahanPerM2?: number | null
        warnaHex?: string | null
        opasitas?: number | null
        buram?: boolean | null
      } & Baris)[]
    | null
  aksesoris?: ({ nama: string; harga: number } & Baris)[] | null
  ukuran?: {
    lebarMin?: number | null
    lebarMax?: number | null
    lebarDefault?: number | null
    tinggiMin?: number | null
    tinggiMax?: number | null
    tinggiDefault?: number | null
  } | null
  ukuranStandar?: ({ label: string; lebar: number; tinggi: number } & Baris)[] | null
  foto?: ({ gambar: number | { url?: string | null; alt?: string | null; width?: number | null; height?: number | null } } & Baris)[] | null
}

export type Konfigurasi = {
  modelId?: string | null
  warnaId?: string | null
  kacaId?: string | null
  aksesorisIds?: string[]
  lebar: number // cm
  tinggi: number // cm
  jumlah: number
}

export type Rincian = {
  luasM2: number
  hargaPerM2: number
  hargaRangka: number
  hargaAksesoris: number
  hargaPerUnit: number
  minimumDipakai: boolean
  total: number
  baris: { label: string; nilai: number }[]
}

const angka = (v: unknown, cadangan = 0) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : cadangan
}

export const batasUkuran = (p: ProdukData) => ({
  lebarMin: angka(p.ukuran?.lebarMin, 40),
  lebarMax: angka(p.ukuran?.lebarMax, 600),
  tinggiMin: angka(p.ukuran?.tinggiMin, 40),
  tinggiMax: angka(p.ukuran?.tinggiMax, 400),
})

export const konfigurasiAwal = (p: ProdukData): Konfigurasi => ({
  modelId: p.model?.[0]?.id ?? null,
  warnaId: p.warna?.[0]?.id ?? null,
  kacaId: p.kaca?.[0]?.id ?? null,
  aksesorisIds: [],
  lebar: angka(p.ukuran?.lebarDefault, 90),
  tinggi: angka(p.ukuran?.tinggiDefault, 210),
  jumlah: 1,
})

/** Rapikan konfigurasi: buang id yang tidak ada, jepit ukuran ke batas produk. */
export const normalisasi = (p: ProdukData, k: Partial<Konfigurasi>): Konfigurasi => {
  const b = batasUkuran(p)
  const ada = <T extends Baris>(list: T[] | null | undefined, id?: string | null) =>
    list?.find((x) => x.id === id)?.id ?? list?.[0]?.id ?? null
  const jepit = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v)))
  const awal = konfigurasiAwal(p)
  return {
    modelId: ada(p.model, k.modelId),
    warnaId: ada(p.warna, k.warnaId),
    kacaId: ada(p.kaca, k.kacaId),
    aksesorisIds: (Array.isArray(k.aksesorisIds) ? k.aksesorisIds : []).filter((id) =>
      p.aksesoris?.some((a) => a.id === id),
    ),
    lebar: jepit(angka(k.lebar, awal.lebar), b.lebarMin, b.lebarMax),
    tinggi: jepit(angka(k.tinggi, awal.tinggi), b.tinggiMin, b.tinggiMax),
    jumlah: jepit(angka(k.jumlah, 1), 1, 500),
  }
}

export const pilihan = (p: ProdukData, k: Konfigurasi) => ({
  model: p.model?.find((x) => x.id === k.modelId),
  warna: p.warna?.find((x) => x.id === k.warnaId),
  kaca: p.kaca?.find((x) => x.id === k.kacaId),
  aksesoris: p.aksesoris?.filter((a) => k.aksesorisIds?.includes(a.id ?? '')) ?? [],
})

export const hitungHarga = (p: ProdukData, kMentah: Partial<Konfigurasi>): Rincian => {
  const k = normalisasi(p, kMentah)
  const { model, warna, kaca, aksesoris } = pilihan(p, k)

  const luasM2 = Math.round(((k.lebar * k.tinggi) / 10000) * 100) / 100
  const dasar = angka(p.hargaDasarPerM2)
  const tModel = angka(model?.tambahanPerM2)
  const tWarna = angka(warna?.tambahanPerM2)
  const tKaca = angka(kaca?.tambahanPerM2)
  const hargaPerM2 = dasar + tModel + tWarna + tKaca

  const rangkaMentah = Math.round(luasM2 * hargaPerM2)
  const minimum = angka(p.hargaMinimum)
  const minimumDipakai = minimum > rangkaMentah
  const hargaRangka = Math.max(rangkaMentah, minimum)
  const hargaAksesoris = aksesoris.reduce((s, a) => s + angka(a.harga), 0)
  const hargaPerUnit = hargaRangka + hargaAksesoris

  const baris = [
    { label: `Harga dasar · ${luasM2} m²`, nilai: Math.round(luasM2 * dasar) },
    ...(tModel ? [{ label: `Model ${model?.nama}`, nilai: Math.round(luasM2 * tModel) }] : []),
    ...(tWarna ? [{ label: `Warna ${warna?.nama}`, nilai: Math.round(luasM2 * tWarna) }] : []),
    ...(tKaca ? [{ label: `Kaca ${kaca?.nama}`, nilai: Math.round(luasM2 * tKaca) }] : []),
    ...(minimumDipakai ? [{ label: 'Penyesuaian harga minimum', nilai: minimum - rangkaMentah }] : []),
    ...aksesoris.map((a) => ({ label: a.nama, nilai: angka(a.harga) })),
  ]

  return {
    luasM2,
    hargaPerM2,
    hargaRangka,
    hargaAksesoris,
    hargaPerUnit,
    minimumDipakai,
    total: hargaPerUnit * k.jumlah,
    baris,
  }
}

export const rupiah = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(
    Math.round(n),
  )

/** Ringkasan teks konfigurasi untuk pesan WhatsApp / catatan admin. */
export const ringkasKonfigurasi = (p: ProdukData, kMentah: Partial<Konfigurasi>) => {
  const k = normalisasi(p, kMentah)
  const { model, warna, kaca, aksesoris } = pilihan(p, k)
  return [
    `Produk: ${p.nama}`,
    model && `Model: ${model.nama}`,
    warna && `Warna rangka: ${warna.nama}`,
    kaca && `Kaca: ${kaca.nama}${kaca.tebalMm ? ` ${kaca.tebalMm} mm` : ''}`,
    `Ukuran: ${k.lebar} × ${k.tinggi} cm`,
    aksesoris.length ? `Aksesoris: ${aksesoris.map((a) => a.nama).join(', ')}` : null,
    `Jumlah: ${k.jumlah} unit`,
  ]
    .filter(Boolean)
    .join('\n')
}

/** Aksesoris bernama lampu/LED dinyalakan di mode malam ruangan 3D. */
export const adaLampu = (p: ProdukData, k: Konfigurasi) =>
  pilihan(p, k).aksesoris.some((a) => /lampu|led/i.test(a.nama))
