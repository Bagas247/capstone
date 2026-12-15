const TAHAP = [
  ['baru', 'Diterima'],
  ['dihubungi', 'Ditinjau'],
  ['survei', 'Survei'],
  ['dikirim', 'Penawaran'],
  ['deal', 'Produksi'],
  ['selesai', 'Terpasang'],
] as const

export const LABEL_STATUS: Record<string, string> = {
  baru: 'Baru masuk',
  dihubungi: 'Sedang ditinjau',
  survei: 'Jadwal survei',
  dikirim: 'Penawaran dikirim',
  deal: 'Deal, sedang produksi',
  selesai: 'Selesai dipasang',
  batal: 'Dibatalkan',
}

/** Garis kemajuan pesanan dari diterima sampai terpasang. */
export const Linimasa = ({ status }: { status?: string | null }) => {
  if (status === 'batal') return <p className="status status--batal">Dibatalkan</p>
  const posisi = Math.max(0, TAHAP.findIndex(([s]) => s === status))
  return (
    <ol className="linimasa" aria-label={`Status: ${LABEL_STATUS[status ?? 'baru']}`}>
      {TAHAP.map(([s, label], i) => (
        <li key={s} className={i < posisi ? 'lewat' : i === posisi ? 'kini' : undefined} aria-current={i === posisi ? 'step' : undefined}>
          <span>{label}</span>
        </li>
      ))}
    </ol>
  )
}
