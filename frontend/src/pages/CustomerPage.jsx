import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { rp } from "../data/menu.js";
import { ambilMenu, kirimPesanan, ambilPesananById, buatKunci } from "../api.js";
import ChatBot from "../components/ChatBot.jsx";
import ScrollTabs from "../components/ScrollTabs.jsx";
import { Rencong, Kupiah, Ketupat, Taburan } from "../components/Ornamen.jsx";
import { cocokkanRekomendasi } from "../data/rekomendasi.js";
import { gambarKategori, gambarMenu, cadanganGambar } from "../data/gambarKategori.js";
import useParallax from "../hooks/useParallax.js";

const JENIS = ["Semua", "Makanan", "Minuman"];
const LABEL = {
  baru: "Pesanan diterima",
  diproses: "Sedang dibuat",
  siap: "Siap diantar",
  selesai: "Selesai",
};

// Urutan kategori di halaman menu
const URUTAN = [
  "Ayam Penyet", "Nasi Goreng", "Nasi Goreng Kampung", "Capcay", "Snack",
  "Martabak & Roti Cane", "Bangladesh", "Mie Tiaw / Hun / Ifu", "Indomie", "Mie Aceh",
  "Mix", "Tea", "Lemon Tea", "Black Coffee", "Latte", "Coffee Latte",
  "Milk Shake", "Ice Blend", "Jus", "Cincau", "Bandrek", "Aneka Puding",
];
// Ikon kecil penghias: v = kecepatan parallax (negatif = lebih cepat dari scroll), spin = putaran
const IKON_HERO = [
  { ikon: "cangkir", x: "48%", y: "5%", u: 46, v: 0.5, spin: 0.02, warna: "#f6ecd8" },
  { ikon: "jeumpa", x: "70%", y: "9%", u: 34, v: 1.1, spin: -0.07, warna: "#f6ecd8" },
  { ikon: "kopi", x: "9%", y: "10%", u: 30, v: 0.95, spin: 0.09, warna: "#8b5a3c" },
  { ikon: "bintang", x: "40%", y: "24%", u: 24, v: 0.65, spin: 0.12, warna: "#f0b429" },
  { ikon: "jeumpa", x: "3%", y: "27%", u: 28, v: 0.8, spin: 0.06, warna: "#d8283a" },
  { ikon: "kopi", x: "88%", y: "56%", u: 28, v: 1.25, spin: -0.1, warna: "#8b5a3c" },
  { ikon: "bintang", x: "76%", y: "72%", u: 16, v: 1.0, spin: 0.14, warna: "#f0b429" },
  { ikon: "kopi", x: "60%", y: "63%", u: 30, v: -0.35, spin: 0.1, warna: "#8b5a3c" },
  { ikon: "bintang", x: "30%", y: "46%", u: 13, v: -0.5, spin: 0.2, warna: "#f6ecd8" },
];
const IKON_JEDA = [
  { ikon: "jeumpa", x: "84%", y: "6%", u: 44, v: 0.35, spin: 0.05, warna: "#f0b429" },
  { ikon: "kopi", x: "6%", y: "78%", u: 28, v: -0.3, spin: -0.08, warna: "#6b3f26" },
  { ikon: "bintang", x: "90%", y: "74%", u: 22, v: 0.5, spin: 0.1, warna: "#f6ecd8" },
];
const IKON_KAKI = [
  { ikon: "kopi", x: "12%", y: "20%", u: 22, v: 0.3, spin: 0.08, warna: "#8b5a3c" },
  { ikon: "jeumpa", x: "80%", y: "14%", u: 30, v: -0.25, spin: -0.06, warna: "#d8283a" },
  { ikon: "bintang", x: "7%", y: "58%", u: 16, v: 0.4, spin: 0.12, warna: "#f0b429" },
];
const JENIS_IKON_BANNER = ["jeumpa", "kopi", "bintang"];
const ikonBanner = (i) => [
  { ikon: JENIS_IKON_BANNER[i % 3], x: i % 2 ? "6%" : "88%", y: "10%", u: 30, v: 0.5, spin: 0.08, max: 34, warna: "#f0b429" },
  { ikon: JENIS_IKON_BANNER[(i + 1) % 3], x: i % 2 ? "88%" : "8%", y: "62%", u: 20, v: -0.4, spin: -0.1, max: 34, warna: "#f6ecd8" },
];

const urut = (k) => {
  const i = URUTAN.indexOf(k);
  return i === -1 ? 999 : i;
};

function StatusPesanan({ id, onPesanLagi }) {
  const [order, setOrder] = useState(null);

  useEffect(() => {
    const cek = async () => setOrder(await ambilPesananById(id));
    cek();
    const t = setInterval(cek, 3000);
    return () => clearInterval(t);
  }, [id]);

  return (
    <div className="wrap stempel">
      <div className="card center">
        <div className="cap">
          <Ketupat />
          <b>✓</b>
        </div>
        <h2>Pesanan terkirim</h2>
        {order && (
          <>
            <p>Meja {order.meja} · Total {rp(order.total)}</p>
            <p className={"badge " + order.status}>{LABEL[order.status]}</p>
          </>
        )}
        <div>
          <button className="btn" onClick={onPesanLagi}>Pesan lagi</button>
        </div>
      </div>
    </div>
  );
}

export default function CustomerPage() {
  const [params] = useSearchParams();
  const [meja, setMeja] = useState(params.get("meja") || "");
  const [menu, setMenu] = useState([]);
  const [statusMenu, setStatusMenu] = useState("memuat"); // memuat | siap | gagal
  const [jenis, setJenis] = useState("Semua");
  const [kategori, setKategori] = useState("Semua");
  const [cari, setCari] = useState("");
  const [cart, setCart] = useState({});
  const [nama, setNama] = useState("");
  const [catatan, setCatatan] = useState("");
  const [terkirim, setTerkirim] = useState(null);
  const [error, setError] = useState("");
  const [mengirim, setMengirim] = useState(false);
  const sedangKirim = useRef(false); // pengunci sinkron: state React terlambat satu render, ref tidak
  const kunciPesanan = useRef({ tanda: "", kunci: "" });
  const [keranjangTerlihat, setKeranjangTerlihat] = useState(false);
  const keranjangRef = useRef(null);

  useParallax();

  const muatMenu = () =>
    ambilMenu()
      .then((data) => {
        setMenu([...data].sort((a, b) => urut(a.kategori) - urut(b.kategori) || a.id - b.id));
        setStatusMenu("siap");
      })
      .catch(() => setStatusMenu("gagal"));

  useEffect(() => {
    muatMenu();
    // stok bisa berubah kapan saja (pesanan meja lain / admin), jadi segarkan tiap 30 detik
    const t = setInterval(() => muatMenu().catch(() => {}), 30000);
    return () => clearInterval(t);
  }, []);

  // sembunyikan bar keranjang melayang saat kartu keranjang sudah terlihat
  useEffect(() => {
    const el = keranjangRef.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setKeranjangTerlihat(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, [terkirim]);

  const ubah = (id, d) =>
    setCart((c) => {
      const m = menu.find((x) => x.id === id);
      if (d > 0 && m && (m.habis || (m.stok != null && (c[id] || 0) >= m.stok))) return c; // habis / melebihi stok
      const qty = (c[id] || 0) + d;
      const baru = { ...c };
      if (qty <= 0) delete baru[id];
      else baru[id] = qty;
      return baru;
    });

  const rekomendasi = cocokkanRekomendasi(menu);
  const fotoRekom = Object.fromEntries(rekomendasi.map((r) => [r.menu.id, r.foto]));

  const pilihJenis = (j) => {
    setJenis(j);
    setKategori("Semua");
  };

  const daftarKategori = [
    "Semua",
    ...new Set(menu.filter((m) => jenis === "Semua" || m.jenis === jenis).map((m) => m.kategori)),
  ];

  const q = cari.trim().toLowerCase();
  const tampil = menu.filter(
    (m) =>
      (jenis === "Semua" || m.jenis === jenis) &&
      (kategori === "Semua" || m.kategori === kategori) &&
      (!q || m.nama.toLowerCase().includes(q))
  );

  // kelompokkan per kategori supaya daftar panjang mudah dipindai
  const grup = [];
  for (const m of tampil) {
    const terakhir = grup[grup.length - 1];
    if (terakhir && terakhir.nama === m.kategori) terakhir.isi.push(m);
    else grup.push({ nama: m.kategori, isi: [m] });
  }

  const items = menu.filter((m) => cart[m.id] && !m.habis).map((m) => ({ ...m, qty: cart[m.id] }));
  const total = items.reduce((s, i) => s + i.harga * i.qty, 0);
  const jumlah = items.reduce((s, i) => s + i.qty, 0);

  // Satu isi pesanan = satu kunci. Kalau pelanggan menekan "Kirim" lagi (atau koneksi putus lalu
  // mencoba ulang) dengan isi yang sama, server mengenali kunci itu dan tidak membuat pesanan baru.
  function kunciUntukPesanan() {
    const tanda = JSON.stringify([meja, nama, catatan, items.map((i) => [i.id, i.qty])]);
    if (kunciPesanan.current.tanda !== tanda) kunciPesanan.current = { tanda, kunci: buatKunci() };
    return kunciPesanan.current.kunci;
  }

  async function kirim() {
    if (sedangKirim.current || !items.length || !meja) return; // abaikan ketukan ganda
    sedangKirim.current = true;
    setMengirim(true);
    setError("");
    try {
      const order = await kirimPesanan({ meja, nama, catatan, items, kunci: kunciUntukPesanan() });
      kunciPesanan.current = { tanda: "", kunci: "" };
      setCart({});
      setCatatan("");
      setTerkirim(order.id);
    } catch (e) {
      if (e.status === 409) {
        setError((e.data?.error || "Stok menu berubah") + ". Keranjang sudah disesuaikan, silakan cek lagi.");
        await muatMenu().catch(() => {});
        setCart((c) => {
          const baru = { ...c };
          if (e.data?.menu_id) delete baru[e.data.menu_id];
          return baru;
        });
      } else setError("Pesanan gagal dikirim. Periksa koneksi lalu coba lagi.");
    } finally {
      sedangKirim.current = false;
      setMengirim(false);
    }
  }

  if (terkirim) return <StatusPesanan id={terkirim} onPesanLagi={() => setTerkirim(null)} />;

  return (
    <>
      {/* ===== Sampul dengan lapisan parallax ===== */}
      <header className="sampul">
        <div className="sampul-isi" data-parallax-root>
          <div className="px px-langit" data-speed="0.25" data-max="260" />
          <div className="px px-songket" data-speed="0.5" data-max="340" />
          <div className="px px-surya" data-speed="0.75" data-spin="0.01" />
          <div className="px px-rencong" data-speed="0.85">
            <Rencong />
          </div>
          <div className="px px-bayang" />
          <Taburan daftar={IKON_HERO} />

          <div className="sampul-teks" data-speed="0.18">
            <span className="tag-meja">
              <Ketupat />
              {meja ? `Meja ${meja}` : "Isi nomor meja di bawah"}
            </span>
            <div className="logo-kupiah" data-speed="-0.3">
              <Kupiah />
            </div>
            <h1>
              Warkop <span>Rencong</span>
            </h1>
            <p>Kopi setajam rencong. Pesan dari meja, kami antar.</p>
            <a className="btn" href="#menu">Lihat menu</a>
          </div>
        </div>
      </header>

      {/* ===== Cara memesan ===== */}
      <section className="jeda" aria-labelledby="judul-cara">
        <div className="px px-songket" data-speed="0.3" data-mode="tengah" data-max="150" />
        <Taburan daftar={IKON_JEDA} mode="tengah" />
        <div className="jeda-isi">
          <h2 id="judul-cara">Cara memesan</h2>
          <ol className="langkah">
            <li>
              <span className="no"><Ketupat /><b>1</b></span>
              <span>Pilih menu<small>Tekan Tambah pada makanan atau minuman.</small></span>
            </li>
            <li>
              <span className="no"><Ketupat /><b>2</b></span>
              <span>
                Isi nomor meja
                <small>{meja ? `Meja ${meja} sudah terisi dari QR.` : "Tulis nomor meja di kartu keranjang."}</small>
              </span>
            </li>
            <li>
              <span className="no"><Ketupat /><b>3</b></span>
              <span>Kirim pesanan<small>Status pesanan bisa Anda pantau langsung.</small></span>
            </li>
          </ol>
        </div>
      </section>

      <div className="wrap" id="menu">
        {statusMenu === "siap" && rekomendasi.length > 0 && (
          <section className="rekom" aria-label="Menu rekomendasi">
            <h2 className="kategori">Rekomendasi</h2>
            <div className="rekom-deret">
              {rekomendasi.map(({ judul, foto, menu: m }) => (
                <div key={m.id} className={"rekom-kartu" + (m.habis ? " habis" : "")}>
                  <div className="rekom-foto">
                    <img src={foto} alt={judul} loading="lazy" />
                    <span className="rekom-tanda">★ Rekomendasi</span>
                    {m.habis && <span className="rekom-habis">Habis</span>}
                  </div>
                  <div className="rekom-isi">
                    <strong>{judul}</strong>
                    <span className="harga">{rp(m.harga)}</span>
                    {m.habis ? (
                      <button className="btn small" disabled>Habis</button>
                    ) : cart[m.id] ? (
                      <div className="qty">
                        <button onClick={() => ubah(m.id, -1)} aria-label={`Kurangi ${judul}`}>−</button>
                        <span>{cart[m.id]}</span>
                        <button onClick={() => ubah(m.id, 1)} aria-label={`Tambah ${judul}`}>+</button>
                      </div>
                    ) : (
                      <button className="btn small" onClick={() => ubah(m.id, 1)}>Tambah</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="filter">
          <input
            className="search"
            placeholder="Cari menu..."
            value={cari}
            onChange={(e) => setCari(e.target.value)}
          />
          <ScrollTabs items={JENIS} aktif={jenis} onPilih={pilihJenis} label="Jenis menu" />
          <ScrollTabs items={daftarKategori} aktif={kategori} onPilih={setKategori} kecil label="Kategori menu" />
        </div>

        {statusMenu === "memuat" && <p className="muted">Memuat menu...</p>}
        {statusMenu === "gagal" && (
          <p className="error">Menu gagal dimuat. Pastikan server berjalan, lalu muat ulang halaman.</p>
        )}
        {statusMenu === "siap" && tampil.length === 0 && <p className="muted">Menu tidak ditemukan.</p>}

        {grup.map((g, gi) => (
          <section key={g.nama}>
            <h2 className="kategori">{g.nama}</h2>
            <div className="banner">
              <img
                className="banner-img"
                src={gambarKategori(g.nama)}
                alt={`Ilustrasi ${g.nama}`}
                loading="lazy"
                onError={cadanganGambar}
                data-speed="0.25"
                data-mode="tengah"
                data-max="30"
              />
              <Taburan daftar={ikonBanner(gi)} mode="tengah" />
            </div>
            {g.isi.map((m) => (
              <div key={m.id} className={"card row item" + (m.habis ? " habis" : "")}>
                <div className="info">
                  <img
                    className={"thumb " + (m.jenis === "Makanan" ? "makanan" : "minuman")}
                    src={fotoRekom[m.id] || gambarMenu(m)}
                    data-kategori={m.kategori}
                    alt=""
                    loading="lazy"
                    onError={cadanganGambar}
                  />
                  <div>
                    <strong>{m.nama}</strong>
                    <span className="harga">{rp(m.harga)}</span>
                    {m.habis ? (
                      <span className="label-habis">Habis</span>
                    ) : (
                      m.stok != null && m.stok <= 5 && <span className="sisa">Sisa {m.stok}</span>
                    )}
                  </div>
                </div>
                <div className="qty">
                  {m.habis ? (
                    <button className="btn small" disabled>Habis</button>
                  ) : cart[m.id] ? (
                    <>
                      <button onClick={() => ubah(m.id, -1)} aria-label={`Kurangi ${m.nama}`}>−</button>
                      <span>{cart[m.id]}</span>
                      <button onClick={() => ubah(m.id, 1)} aria-label={`Tambah ${m.nama}`}>+</button>
                    </>
                  ) : (
                    <button className="btn small" onClick={() => ubah(m.id, 1)}>Tambah</button>
                  )}
                </div>
              </div>
            ))}
          </section>
        ))}

        <div className="card nota" id="keranjang" ref={keranjangRef}>
          <h3>Keranjang</h3>
          {items.length === 0 && <p className="muted">Belum ada pesanan. Pilih menu di atas.</p>}
          {items.map((i) => (
            <div key={i.id} className="row">
              <span>{i.qty}× {i.nama}</span>
              <span>{rp(i.harga * i.qty)}</span>
            </div>
          ))}
          <input placeholder="Nomor meja" value={meja} onChange={(e) => setMeja(e.target.value)} />
          <input placeholder="Nama (opsional)" value={nama} onChange={(e) => setNama(e.target.value)} />
          <input
            placeholder="Catatan, misalnya kurang manis"
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
          />
          <div className="row total">
            <strong>Total</strong>
            <strong className="harga">{rp(total)}</strong>
          </div>
          {error && <p className="error">{error}</p>}
          <button className="btn block" disabled={!items.length || !meja || mengirim} onClick={kirim}>
            {mengirim ? "Mengirim..." : "Kirim Pesanan"}
          </button>
        </div>
      </div>

      <footer className="kaki">
        <Taburan daftar={IKON_KAKI} mode="tengah" />
        <strong>Warkop Rencong</strong>
        Pesan dari meja, tanpa antre.
        <address className="kontak">
          <span className="kontak-judul">Hubungi pemilik</span>
          <a className="kontak-link" href="https://wa.me/6282183303528" target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            <span>WhatsApp <b>+62 821-8330-3528</b></span>
          </a>
          <a className="kontak-link" href="mailto:rencongkuphi@gmail.com">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="m22 7-10 6L2 7" />
            </svg>
            <span>Email <b>rencongkuphi@gmail.com</b></span>
          </a>
        </address>
      </footer>

      {jumlah > 0 && !keranjangTerlihat && (
        <a className="cartbar" href="#keranjang">
          <span>{jumlah} item di keranjang</span>
          <span>{rp(total)}</span>
        </a>
      )}

      <ChatBot menu={menu} onTambah={(ids) => ids.forEach((id) => ubah(id, 1))} />
    </>
  );
}
