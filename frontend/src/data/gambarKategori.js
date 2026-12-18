// Gambar per kategori menu.
//
// Cara mengganti dengan foto asli:
//   1. Taruh foto di  public/img/kategori/  (mis. ayam-penyet.jpg)
//   2. Daftarkan di GAMBAR_KUSTOM di bawah, dengan nama kategori yang SAMA seperti di database.
// Kategori yang tidak didaftarkan memakai ilustrasi bawaan: public/img/kategori/<nama-kategori>.svg
// (huruf kecil, "&" jadi "dan", spasi dan simbol jadi "-").
// Kalau suatu menu punya kolom `gambar` di database, gambar itu dipakai lebih dulu.

export const GAMBAR_KUSTOM = {
  // "Ayam Penyet": "/img/kategori/ayam-penyet.jpg",
};

export const GAMBAR_UMUM = "/img/kategori/_umum.svg";

// Ilustrasi per MENU (bukan per kategori).
// Taruh file di  public/img/menu/<slug-nama-menu>.svg  lalu tulis slug-nya di daftar ini.
// Slug dibuat dari nama menu: huruf kecil, "&" jadi "dan", spasi/simbol jadi "-"
// (mis. "Mie Aceh Goreng" -> "mie-aceh-goreng", "Espresso (Panas)" -> "espresso-panas").
// Menu yang tidak ada di daftar ini memakai ilustrasi kategorinya, jadi aman diisi bertahap.
export const MENU_BERGAMBAR = new Set([
  // "mie-aceh-goreng",
]);

export const slugKategori = (nama) =>
  nama
    .toLowerCase()
    .replace(/&/g, "dan")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const gambarKategori = (nama) => GAMBAR_KUSTOM[nama] || `/img/kategori/${slugKategori(nama)}.svg`;

// Gambar untuk satu menu: kolom `gambar` di database > ilustrasi menu > ilustrasi kategori.
export const gambarMenu = (m) =>
  m.gambar || (MENU_BERGAMBAR.has(slugKategori(m.nama)) ? `/img/menu/${slugKategori(m.nama)}.svg` : gambarKategori(m.kategori));

// Kalau file gambar tidak ditemukan: coba gambar kategori (kalau ada data-kategori), lalu gambar umum.
export const cadanganGambar = (e) => {
  const img = e.currentTarget;
  const kategori = img.dataset.kategori;
  if (kategori && !img.dataset.sudahKategori) {
    img.dataset.sudahKategori = "1";
    img.src = gambarKategori(kategori);
    return;
  }
  img.onerror = null;
  img.src = GAMBAR_UMUM;
};
