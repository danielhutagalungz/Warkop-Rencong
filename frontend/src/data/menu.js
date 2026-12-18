export const MENU = [
  { id: 1, nama: "Kopi Hitam", harga: 5000, kategori: "Minuman", manis: false },
  { id: 2, nama: "Kopi Susu", harga: 7000, kategori: "Minuman", manis: true },
  { id: 3, nama: "Es Teh", harga: 4000, kategori: "Minuman", manis: true },
  { id: 4, nama: "Teh Tawar Hangat", harga: 3000, kategori: "Minuman", manis: false },
  { id: 5, nama: "Mie Goreng", harga: 12000, kategori: "Makanan", manis: false },
  { id: 6, nama: "Mie Rebus", harga: 11000, kategori: "Makanan", manis: false },
  { id: 7, nama: "Nasi Goreng", harga: 15000, kategori: "Makanan", manis: false },
  { id: 8, nama: "Roti Bakar", harga: 10000, kategori: "Camilan", manis: true },
  { id: 9, nama: "Pisang Goreng", harga: 8000, kategori: "Camilan", manis: true },
];

export const rp = (n) => "Rp" + n.toLocaleString("id-ID");