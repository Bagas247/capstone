/** Logo Divisi Alumunium: siluet tiga gedung (digambar ulang dari spanduk toko). */
export const Logo = ({ ukuran = 30 }: { ukuran?: number }) => (
  <svg
    width={Math.round(ukuran * 1.5)}
    height={ukuran}
    viewBox="0 0 60 40"
    aria-hidden="true"
    focusable="false"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.6"
    strokeLinejoin="miter"
  >
    {/* gedung kiri */}
    <path d="M6 36V18h14v18" />
    {/* gedung tengah (tinggi) */}
    <path d="M20 36V9h12v27" />
    {/* gedung kanan dengan atap miring */}
    <path d="M32 36V14l18-8v30" />
    <path d="M38 36V22h6v14" />
    {/* jendela */}
    <g fill="currentColor" stroke="none">
      <rect x="10" y="22" width="2.4" height="2.4" />
      <rect x="14" y="22" width="2.4" height="2.4" />
      <rect x="10" y="26.5" width="2.4" height="2.4" />
      <rect x="14" y="26.5" width="2.4" height="2.4" />
      <rect x="23.5" y="14" width="2.2" height="2.2" />
      <rect x="27" y="14" width="2.2" height="2.2" />
      <rect x="23.5" y="18" width="2.2" height="2.2" />
      <rect x="27" y="18" width="2.2" height="2.2" />
      <rect x="23.5" y="22" width="2.2" height="2.2" />
      <rect x="27" y="22" width="2.2" height="2.2" />
    </g>
    {/* garis tanah */}
    <path d="M1 36.5h58" strokeWidth="2" />
  </svg>
)
