/**
 * Gambar tampak depan (shop drawing) pintu + jendela dengan garis ukuran.
 * Satu-satunya animasi halaman: garis tergambar sekali saat dimuat.
 */
export const GambarKerja = () => (
  <svg
    className="gambar-kerja"
    viewBox="0 0 520 420"
    role="img"
    aria-label="Gambar kerja tampak depan: pintu aluminium 90 × 210 cm dan jendela 120 × 120 cm"
  >
    <g className="gk-garis">
      {/* lantai */}
      <line x1="10" y1="370" x2="510" y2="370" className="gk-tipis" />
      {/* pintu: kusen + daun */}
      <rect x="70" y="92" width="150" height="278" className="gk-profil" />
      <rect x="84" y="106" width="122" height="264" className="gk-profil" />
      <rect x="96" y="118" width="98" height="240" className="gk-kaca" />
      <line x1="96" y1="248" x2="194" y2="248" className="gk-profil" />
      <rect x="182" y="226" width="6" height="44" className="gk-isi" />
      {/* jendela casement 2 daun */}
      <rect x="290" y="150" width="200" height="160" className="gk-profil" />
      <line x1="390" y1="150" x2="390" y2="310" className="gk-profil" />
      <rect x="302" y="162" width="76" height="136" className="gk-kaca" />
      <rect x="402" y="162" width="76" height="136" className="gk-kaca" />
      {/* arah bukaan */}
      <polyline points="302,162 378,230 302,298" className="gk-bukaan" />
      <polyline points="478,162 402,230 478,298" className="gk-bukaan" />
    </g>

    {/* garis ukuran */}
    <g className="gk-ukuran">
      <line x1="70" y1="60" x2="220" y2="60" />
      <line x1="70" y1="52" x2="70" y2="68" />
      <line x1="220" y1="52" x2="220" y2="68" />
      <text x="145" y="50" textAnchor="middle">
        900
      </text>

      <line x1="40" y1="92" x2="40" y2="370" />
      <line x1="32" y1="92" x2="48" y2="92" />
      <line x1="32" y1="370" x2="48" y2="370" />
      <text x="28" y="231" textAnchor="middle" transform="rotate(-90 28 231)">
        2100
      </text>

      <line x1="290" y1="120" x2="490" y2="120" />
      <line x1="290" y1="112" x2="290" y2="128" />
      <line x1="490" y1="112" x2="490" y2="128" />
      <text x="390" y="110" textAnchor="middle">
        1200
      </text>
    </g>
    <text x="510" y="400" textAnchor="end" className="gk-ket">
      Tampak depan · satuan mm
    </text>
  </svg>
)
