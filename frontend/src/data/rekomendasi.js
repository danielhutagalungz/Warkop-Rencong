// Menu rekomendasi di halaman utama.
//
// Tiap menu dicocokkan ke menu di database lewat `cari` (potongan nama, tidak peka huruf besar/kecil).
// Urutan pencarian: nama persis sama -> nama mengandung kata kunci -> menu pertama di kategori `kategori`.
// Kalau cocoknya salah menu (mis. ada beberapa varian), isi `id` dengan id menu yang benar dari database;
// `id` mengalahkan pencarian nama.
// Kalau tidak ada menu yang cocok, kartu itu tidak ditampilkan.
// Foto ada di public/img/rekomendasi/.

export const REKOMENDASI = [
  { judul: "Bangladesh", foto: "/img/rekomendasi/bangladesh.jpg", cari: ["bangladesh"], kategori: "Bangladesh", id: null },
  { judul: "Teh Manis Dingin (Mandi)", foto: "/img/rekomendasi/teh-manis-dingin.jpg", cari: ["teh manis dingin", "mandi"], kategori: null, id: null },
  { judul: "TST", foto: "/img/rekomendasi/tst.jpg", cari: ["tst", "teh susu telur"], kategori: null, id: null },
  { judul: "Mie Aceh", foto: "/img/rekomendasi/mie-aceh.jpg", cari: ["mie aceh"], kategori: "Mie Aceh", id: null },
  { judul: "Sanger", foto: "/img/rekomendasi/sanger.jpg", cari: ["sanger"], kategori: null, id: null },
];

const norm = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();

// Hasilnya: [{ ...konfigurasi, menu }] hanya untuk yang ketemu, sesuai urutan di atas
export function cocokkanRekomendasi(menu) {
  const hasil = [];
  const dipakai = new Set();
  for (const r of REKOMENDASI) {
    const bebas = (m) => !dipakai.has(m.id);
    let m = r.id != null ? menu.find((x) => x.id === r.id) : null;
    if (!m) m = menu.find((x) => bebas(x) && r.cari.some((c) => norm(x.nama) === norm(c)));
    if (!m) m = menu.find((x) => bebas(x) && r.cari.some((c) => norm(x.nama).includes(norm(c))));
    if (!m && r.kategori) m = menu.find((x) => bebas(x) && norm(x.kategori) === norm(r.kategori));
    if (m) {
      dipakai.add(m.id);
      hasil.push({ ...r, menu: m });
    }
  }
  return hasil;
}
