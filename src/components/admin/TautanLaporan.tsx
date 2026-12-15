/** Menu "Laporan" di navigasi samping panel admin (di bawah daftar koleksi). */
export const TautanLaporan = () => (
  <div style={{ padding: '12px 0 0' }}>
    <p style={{ margin: '0 0 6px', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.6 }}>Laporan</p>
    <a className="nav__link" href="/admin/laporan" style={{ display: 'block', padding: '4px 0', textDecoration: 'none' }}>
      <span className="nav__link-label">Laporan usaha</span>
    </a>
    <a className="nav__link" href="/admin/laporan?jenis=pemasangan" style={{ display: 'block', padding: '4px 0', textDecoration: 'none' }}>
      <span className="nav__link-label">Jadwal pemasangan</span>
    </a>
    <a className="nav__link" href="/admin/laporan?jenis=garansi" style={{ display: 'block', padding: '4px 0', textDecoration: 'none' }}>
      <span className="nav__link-label">Garansi & klaim</span>
    </a>
  </div>
)
