import Link from 'next/link'

import { GambarKerja } from '@/components/site/GambarKerja'
import { rupiah } from '@/lib/harga'
import { ambilPerusahaan, ambilProduk, payloadKu } from '@/lib/server'

export default async function Beranda() {
  const payload = await payloadKu()
  const [p, produk, proyek, testimoni] = await Promise.all([
    ambilPerusahaan(),
    ambilProduk(),
    payload.find({ collection: 'proyek', where: { tampil: { equals: true } }, sort: '-tahun', depth: 1, limit: 9 }),
    payload.find({ collection: 'testimoni', where: { tampil: { equals: true } }, depth: 0, limit: 6 }),
  ])

  return (
    <>
      <section className="hero">
        <div className="hero__teks">
          <h1 className="hero__judul">{p.judulHero}</h1>
          {p.subjudulHero && <p className="hero__sub">{p.subjudulHero}</p>}
          <div className="hero__aksi">
            <Link href="/showroom" className="tombol">
              Buka showroom 3D
            </Link>
            <Link href="/lacak" className="tombol tombol--garis">
              Lacak pesanan
            </Link>
          </div>
        </div>
        <div className="hero__gambar">
          <GambarKerja />
        </div>
      </section>

      {!!p.statistik?.length && (
        <section className="fakta" aria-label="Sekilas perusahaan">
          <dl>
            {p.statistik.map((s) => (
              <div key={s.id ?? s.label}>
                <dt>{s.label}</dt>
                <dd>{s.angka}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section className="bagian" id="produk" aria-labelledby="judul-produk">
        <div className="bagian__kepala">
          <h2 id="judul-produk">Daftar harga</h2>
          <p>
            Harga dasar per meter persegi, sebelum pilihan warna, kaca, dan aksesoris. Angka pastinya muncul di
            showroom saat ukuran diisi.
          </p>
        </div>
        <table className="daftar-harga">
          <thead>
            <tr>
              <th scope="col">Produk</th>
              <th scope="col" className="sembunyi-hp">
                Cocok untuk
              </th>
              <th scope="col" className="kanan">
                Mulai dari
              </th>
              <th scope="col">
                <span className="sr">Aksi</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {produk.map((x) => (
              <tr key={x.id}>
                <th scope="row">
                  <span className="daftar-harga__nama">{x.nama}</span>
                  <span className="daftar-harga__model">{x.model?.map((m) => m.nama).join(', ')}</span>
                </th>
                <td className="sembunyi-hp">{x.ringkasan}</td>
                <td className="kanan angka">
                  {rupiah(x.hargaDasarPerM2)}
                  <small>/m²</small>
                </td>
                <td className="kanan">
                  <Link href={`/showroom?produk=${x.slug}`} className="tautan-aksi">
                    Atur &amp; hitung
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="catatan">
          Bentuk yang tidak ada di daftar tetap bisa dibuat. Tulis ukuran kasar dan kebutuhan Anda lewat{' '}
          <Link href="/kontak">formulir pertanyaan</Link>.
        </p>
      </section>

      {proyek.docs.length > 0 && (
        <section className="bagian" id="proyek" aria-labelledby="judul-proyek">
          <div className="bagian__kepala">
            <h2 id="judul-proyek">Proyek yang sudah terpasang</h2>
            <p>Foto asli dari lokasi pemasangan, bukan gambar katalog pabrik.</p>
          </div>
          <ul className="galeri">
            {proyek.docs.map((x) => {
              const foto = typeof x.foto === 'object' ? x.foto : null
              return (
                <li key={x.id}>
                  {foto?.url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={foto.url} alt={foto.alt || x.judul} loading="lazy" width={foto.width ?? undefined} height={foto.height ?? undefined} />
                  )}
                  <div>
                    <strong>{x.judul}</strong>
                    <span>
                      {x.lokasi}, {x.tahun}
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section className="bagian bagian--dua" aria-labelledby="judul-tentang">
        <div>
          <h2 id="judul-tentang">Tentang {p.nama}</h2>
          {p.tentang?.split('\n').map((par, i) => (
            <p key={i} className="paragraf">
              {par}
            </p>
          ))}
        </div>
        <ul className="keunggulan">
          {p.keunggulan?.map((k) => (
            <li key={k.id ?? k.judul}>
              <h3>{k.judul}</h3>
              <p>{k.teks}</p>
            </li>
          ))}
        </ul>
      </section>

      {testimoni.docs.length > 0 && (
        <section className="bagian" aria-labelledby="judul-testimoni">
          <div className="bagian__kepala">
            <h2 id="judul-testimoni">Kata pembeli</h2>
          </div>
          <ul className="testimoni">
            {testimoni.docs.map((t) => (
              <li key={t.id}>
                <blockquote>{t.isi}</blockquote>
                <p>
                  {t.nama}
                  {t.kota ? `, ${t.kota}` : ''}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!!p.prosesKerja?.length && (
        <section className="bagian" id="cara-kerja" aria-labelledby="judul-proses">
          <div className="bagian__kepala">
            <h2 id="judul-proses">Dari pilih model sampai terpasang</h2>
          </div>
          <ol className="proses">
            {p.prosesKerja.map((s) => (
              <li key={s.id ?? s.judul}>
                <h3>{s.judul}</h3>
                <p>{s.teks}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {!!p.faq?.length && (
        <section className="bagian bagian--dua" id="tanya-jawab" aria-labelledby="judul-faq">
          <div>
            <h2 id="judul-faq">Yang sering ditanyakan</h2>
            <p className="paragraf">
              Pertanyaan lain? Tulis lewat <Link href="/kontak">formulir pertanyaan</Link>, kami balas ke email Anda.
            </p>
          </div>
          <div className="faq">
            {p.faq.map((f) => (
              <details key={f.id ?? f.tanya}>
                <summary>{f.tanya}</summary>
                <p>{f.jawab}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      <footer className="kaki" id="kontak">
        <div>
          <h2>{p.nama}</h2>
          {p.kontak?.alamat && <p>{p.kontak.alamat}</p>}
          {p.kontak?.jamBuka && <p>{p.kontak.jamBuka}</p>}
          {p.areaLayanan && <p>Melayani {p.areaLayanan}</p>}
        </div>
        <ul className="kaki__kontak">
          <li>
            <Link href="/kontak">Kirim pertanyaan</Link>
          </li>
          <li>
            <Link href="/lacak">Lacak pesanan</Link>
          </li>
          {p.kontak?.telepon && (
            <li>
              <a href={`tel:${p.kontak.telepon.replace(/[^0-9+]/g, '')}`}>{p.kontak.telepon}</a>
            </li>
          )}
          {p.kontak?.email && (
            <li>
              <a href={`mailto:${p.kontak.email}`}>{p.kontak.email}</a>
            </li>
          )}
          {p.kontak?.mapsUrl && (
            <li>
              <a href={p.kontak.mapsUrl} target="_blank" rel="noopener noreferrer">
                Lihat di Google Maps
              </a>
            </li>
          )}
        </ul>
        <p className="kaki__hak">
          © {new Date().getFullYear()} {p.nama}
        </p>
      </footer>
    </>
  )
}
