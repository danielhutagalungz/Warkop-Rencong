import { useState, useEffect } from "react";
import { ambilPesanan, ubahStatus, ambilMenuAdmin, ubahStok, tutupMeja, bayarItem } from "../api.js";
import { rp } from "../data/menu.js";

const LANJUT = { baru: "diproses", diproses: "siap", siap: "selesai" };
const TOMBOL = { baru: "Proses", diproses: "Tandai siap", siap: "Selesaikan" };

const jam = (w) => new Date(w).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
const kunciMeja = (m) => String(m).trim().toLowerCase();

// Kumpulkan pesanan yang belum dibayar menjadi satu kartu per meja
function susunKartu(orders) {
  const peta = new Map();
  for (const o of orders) {
    if (o.dibayar) continue;
    const k = kunciMeja(o.meja);
    if (!peta.has(k)) peta.set(k, { kunci: k, meja: String(o.meja).trim(), pesanan: [] });
    peta.get(k).pesanan.push(o);
  }
  return [...peta.values()]
    .map((k) => {
      const urut = k.pesanan.sort((a, b) => a.id - b.id); // pesanan paling awal di atas
      const gabung = new Map();
      for (const o of urut) {
        for (const i of o.items) {
          const g = gabung.get(i.id) || { id: i.id, nama: i.nama, harga: i.harga, qty: 0, dibayar: 0, baris: [] };
          g.qty += i.qty;
          g.dibayar += i.qty_dibayar || 0;
          g.baris.push({ item_id: i.item_id, sisa: i.qty - (i.qty_dibayar || 0) });
          gabung.set(i.id, g);
        }
      }
      const items = [...gabung.values()];
      const total = urut.reduce((s, o) => s + o.total, 0);
      const terbayar = items.reduce((s, i) => s + i.harga * i.dibayar, 0);
      return {
        ...k,
        pesanan: urut,
        items,
        total,
        terbayar,
        sisa: total - terbayar,
        buka: urut[0].waktu,
        aktif: urut.some((o) => o.status !== "selesai"),
      };
    })
    .sort((a, b) => a.meja.localeCompare(b.meja, "id", { numeric: true }));
}

function SplitBill({ k, muat, tutup }) {
  const [sel, setSel] = useState({}); // id menu -> porsi yang dibayar sekarang
  const [orang, setOrang] = useState(2);
  const [error, setError] = useState("");
  const [proses, setProses] = useState(false);

  const sisaPorsi = (i) => i.qty - i.dibayar;
  const jml = (i) => Math.min(sel[i.id] || 0, sisaPorsi(i)); // jaga-jaga kalau sisa berubah saat modal terbuka
  const belumLunas = k.items.filter((i) => sisaPorsi(i) > 0);
  const bagian = belumLunas.reduce((s, i) => s + i.harga * jml(i), 0);
  const ubah = (i, d) => setSel((o) => ({ ...o, [i.id]: Math.max(0, Math.min(sisaPorsi(i), jml(i) + d)) }));
  const perOrang = Math.ceil(k.sisa / Math.max(1, Number(orang) || 1));

  async function bayar() {
    // sebar porsi tiap menu ke baris item (pesanan paling awal dulu)
    const kirim = [];
    for (const i of belumLunas) {
      let sisa = jml(i);
      for (const b of i.baris) {
        if (sisa <= 0) break;
        const ambil = Math.min(sisa, b.sisa);
        if (ambil > 0) kirim.push({ id: b.item_id, qty: ambil });
        sisa -= ambil;
      }
    }
    if (!kirim.length) return;
    setProses(true);
    setError("");
    try {
      await bayarItem(kirim);
      setSel({});
      await muat();
    } catch (e) {
      setError(e.data?.error || "Gagal mencatat pembayaran.");
      await muat();
    } finally {
      setProses(false);
    }
  }

  return (
    <div className="modal-latar" onClick={tutup}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`Split bill meja ${k.meja}`}>
        <div className="row">
          <h3>Split bill · Meja {k.meja}</h3>
          <button className="btn small gelap" onClick={tutup}>Tutup</button>
        </div>
        <div className="row muted">
          <span>Total {rp(k.total)}</span>
          <span>Terbayar {rp(k.terbayar)}</span>
          <strong>Sisa {rp(k.sisa)}</strong>
        </div>

        {belumLunas.length === 0 ? (
          <p className="lunas-semua">Semua item sudah dibayar. Silakan tutup meja.</p>
        ) : (
          <>
            <h4>Pilih item yang dibayar orang ini</h4>
            {belumLunas.map((i) => (
              <div key={i.id} className="row split-baris">
                <div>
                  <strong>{i.nama}</strong>
                  <div className="muted">{rp(i.harga)} · sisa {sisaPorsi(i)} dari {i.qty}</div>
                </div>
                <div className="qty">
                  <button onClick={() => ubah(i, -1)} aria-label={`Kurangi ${i.nama}`}>−</button>
                  <span>{jml(i)}</span>
                  <button onClick={() => ubah(i, 1)} aria-label={`Tambah ${i.nama}`}>+</button>
                </div>
              </div>
            ))}
            <div className="row total">
              <strong>Bagian ini</strong>
              <strong>{rp(bagian)}</strong>
            </div>
            {error && <p className="error">{error}</p>}
            <div className="stok-aksi">
              <button className="btn" disabled={!bagian || proses} onClick={bayar}>
                {proses ? "Menyimpan..." : `Catat bayar ${rp(bagian)}`}
              </button>
              <button
                className="btn small gelap"
                onClick={() => setSel(Object.fromEntries(belumLunas.map((i) => [i.id, sisaPorsi(i)])))}
              >
                Pilih semua sisa
              </button>
            </div>

            <div className="bagi-rata">
              <h4>Kalkulator bagi rata</h4>
              <div className="stok-aksi">
                <span>Sisa {rp(k.sisa)} dibagi</span>
                <input type="number" min="1" value={orang} onChange={(e) => setOrang(e.target.value)} />
                <span>orang = <strong>{rp(perOrang)}</strong> / orang</span>
              </div>
              <p className="muted">Hanya hitungan. Untuk mencatat pembayaran, pilih item di atas.</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function DekMeja({ orders, muat }) {
  const kartu = susunKartu(orders);
  const [splitKunci, setSplitKunci] = useState(null);
  const kartuSplit = kartu.find((k) => k.kunci === splitKunci);

  async function maju(o) {
    await ubahStatus(o.id, LANJUT[o.status]);
    muat();
  }

  async function tutup(k) {
    if (k.sisa > 0 && !confirm(`Meja ${k.meja} masih punya sisa tagihan ${rp(k.sisa)}. Tutup meja tetap?`)) return;
    if (k.aktif && !confirm(`Meja ${k.meja} masih punya pesanan yang belum selesai. Tutup meja tetap?`)) return;
    await tutupMeja(k.pesanan.map((o) => o.id));
    muat();
  }

  if (!kartu.length) return <p className="muted">Belum ada meja yang memesan.</p>;

  return (
    <div className="dek">
      {kartu.map((k) => (
        <article key={k.kunci} className={"kartu-meja" + (k.aktif ? " ada-aktif" : "")}>
          <header className="kartu-kepala">
            <div>
              <span className="kartu-label">Meja</span>
              <span className="kartu-no">{k.meja}</span>
            </div>
            <div className="kartu-info">
              <span>Dibuka {jam(k.buka)}</span>
              <span>{k.pesanan.length} pesanan</span>
            </div>
          </header>

          <div className="kartu-isi">
            {k.pesanan.map((o, n) => (
              <div key={o.id} className="putaran">
                <div className="row">
                  <strong>
                    Pesanan {n + 1}
                    <small> · {jam(o.waktu)}{o.nama ? ` · ${o.nama}` : ""}</small>
                  </strong>
                  <span className={"badge " + o.status}>{o.status}</span>
                </div>
                {o.items.map((i) => (
                  <div key={i.id} className="muted">{i.qty}× {i.nama}</div>
                ))}
                {o.catatan && <div className="note">Catatan: {o.catatan}</div>}
                {o.status !== "selesai" && (
                  <button className="btn small" onClick={() => maju(o)}>{TOMBOL[o.status]}</button>
                )}
              </div>
            ))}
          </div>

          <footer className="kartu-kaki">
            <div className="rincian">
              {k.items.map((i) => (
                <div key={i.id} className="row">
                  <span>
                    {i.qty}× {i.nama}
                    {i.dibayar > 0 && <small className="lunas-kecil"> ({i.dibayar} lunas)</small>}
                  </span>
                  <span>{rp(i.harga * i.qty)}</span>
                </div>
              ))}
            </div>
            <div className="row total">
              <strong>Total</strong>
              <strong>{rp(k.total)}</strong>
            </div>
            {k.terbayar > 0 && (
              <>
                <div className="row muted"><span>Sudah dibayar</span><span>{rp(k.terbayar)}</span></div>
                <div className="row"><strong>Sisa</strong><strong>{rp(k.sisa)}</strong></div>
              </>
            )}
            <div className="stok-aksi aksi-kartu">
              {k.sisa > 0 && <button className="btn" onClick={() => setSplitKunci(k.kunci)}>Split bill</button>}
              <button className={"btn" + (k.sisa > 0 ? " gelap" : "")} onClick={() => tutup(k)}>
                {k.sisa > 0 ? "Tutup meja" : "Tutup meja (lunas)"}
              </button>
            </div>
          </footer>
        </article>
      ))}
      {kartuSplit && <SplitBill k={kartuSplit} muat={muat} tutup={() => setSplitKunci(null)} />}
    </div>
  );
}

function StokMenu() {
  const [menu, setMenu] = useState([]);
  const [cari, setCari] = useState("");
  const [isi, setIsi] = useState({}); // id -> teks yang sedang diketik
  const [pesan, setPesan] = useState("");

  const muat = async () => setMenu(await ambilMenuAdmin());
  useEffect(() => {
    muat();
  }, []);

  async function simpan(m, nilai) {
    try {
      await ubahStok(m.id, nilai);
      setMenu((arr) => arr.map((x) => (x.id === m.id ? { ...x, stok: nilai } : x)));
      setIsi((o) => {
        const { [m.id]: _, ...sisa } = o;
        return sisa;
      });
      setPesan("");
    } catch {
      setPesan("Gagal menyimpan stok. Cek koneksi / kunci admin.");
    }
  }

  const ketik = (m) => (isi[m.id] !== undefined ? isi[m.id] : m.stok == null ? "" : String(m.stok));
  const q = cari.trim().toLowerCase();
  const tampil = menu.filter((m) => !q || m.nama.toLowerCase().includes(q));
  const jumlahHabis = menu.filter((m) => m.stok === 0).length;

  return (
    <>
      <p className="muted">
        Kosong = tanpa batas. Isi 0 atau tekan <b>Habis</b> supaya pelanggan tidak bisa memesan. {jumlahHabis} menu habis.
      </p>
      <input className="search" placeholder="Cari menu..." value={cari} onChange={(e) => setCari(e.target.value)} />
      {pesan && <p className="error">{pesan}</p>}
      {tampil.map((m) => (
        <div key={m.id} className={"card row stok-baris" + (m.stok === 0 ? " habis" : "")}>
          <div>
            <strong>{m.nama}</strong>
            <div className="muted">{m.kategori} · {rp(m.harga)}</div>
          </div>
          <div className="stok-aksi">
            <input
              type="number"
              min="0"
              inputMode="numeric"
              placeholder="∞"
              value={ketik(m)}
              onChange={(e) => setIsi((o) => ({ ...o, [m.id]: e.target.value }))}
            />
            <button
              className="btn small"
              disabled={isi[m.id] === undefined}
              onClick={() => simpan(m, isi[m.id] === "" ? null : Math.max(0, parseInt(isi[m.id], 10) || 0))}
            >
              Simpan
            </button>
            {m.stok === 0 ? (
              <button className="btn small" onClick={() => simpan(m, null)}>Sedia lagi</button>
            ) : (
              <button className="btn small gelap" onClick={() => simpan(m, 0)}>Habis</button>
            )}
          </div>
        </div>
      ))}
    </>
  );
}

export default function AdminPage() {
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState("meja"); // meja | pesanan | stok

  const muat = async () => setOrders(await ambilPesanan());
  useEffect(() => {
    muat();
    const t = setInterval(muat, 3000);
    return () => clearInterval(t);
  }, []);

  async function maju(o) {
    await ubahStatus(o.id, LANJUT[o.status]);
    muat();
  }

  const hariIni = orders.filter((o) => new Date(o.waktu).toDateString() === new Date().toDateString());
  const omzet = hariIni.reduce((s, o) => s + o.total, 0);
  const aktif = orders.filter((o) => o.status !== "selesai");
  const selesai = orders.filter((o) => o.status === "selesai");

  return (
    <>
      <header className="top">
        <h1>Dashboard Warkop</h1>
        <p>{hariIni.length} pesanan hari ini · {rp(omzet)}</p>
      </header>

      <div className="wrap">
        <div className="tab-admin">
          <button className={tab === "meja" ? "aktif" : ""} onClick={() => setTab("meja")}>Meja</button>
          <button className={tab === "pesanan" ? "aktif" : ""} onClick={() => setTab("pesanan")}>Pesanan</button>
          <button className={tab === "stok" ? "aktif" : ""} onClick={() => setTab("stok")}>Stok Menu</button>
        </div>
        {tab === "stok" ? <StokMenu /> : tab === "meja" ? <DekMeja orders={orders} muat={muat} /> : <>
        <h2>Pesanan aktif ({aktif.length})</h2>
        {aktif.length === 0 && <p className="muted">Belum ada pesanan masuk.</p>}
        {aktif.map((o) => (
          <div key={o.id} className="card">
            <div className="row">
              <strong>Meja {o.meja}{o.nama ? ` · ${o.nama}` : ""}</strong>
              <span className={"badge " + o.status}>{o.status}</span>
            </div>
            {o.items.map((i) => (
              <div key={i.id} className="muted">{i.qty}× {i.nama}</div>
            ))}
            {o.catatan && <div className="note">Catatan: {o.catatan}</div>}
            <div className="row total">
              <span>{new Date(o.waktu).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</span>
              <strong>{rp(o.total)}</strong>
            </div>
            <button className="btn block" onClick={() => maju(o)}>{TOMBOL[o.status]}</button>
          </div>
        ))}

        <h2>Selesai ({selesai.length})</h2>
        {selesai.map((o) => (
          <div key={o.id} className="card row muted">
            <span>Meja {o.meja} · {o.items.map((i) => `${i.qty}× ${i.nama}`).join(", ")}</span>
            <span>{rp(o.total)}</span>
          </div>
        ))}
        </>}
      </div>
    </>
  );
}