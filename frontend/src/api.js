let sudahTanya = false;
function headerAdmin() {
  let k = sessionStorage.getItem("adminKey");
  if (!k && !sudahTanya) {
    sudahTanya = true;
    k = prompt("Masukkan kunci admin:") || "";
    sessionStorage.setItem("adminKey", k);
  }
  return { "x-admin-key": k || "" };
}

// Kosong = satu domain dengan backend (atau lewat proxy). Isi VITE_API_URL saat build kalau backend beda domain.
const BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

async function minta(url, opsi = {}) {
  const res = await fetch(BASE + url, {
    ...opsi,
    headers: { "Content-Type": "application/json", ...opsi.headers },
  });
  if (!res.ok) {
    const err = new Error("HTTP " + res.status);
    err.status = res.status;
    err.data = await res.json().catch(() => ({}));
    throw err;
  }
  return res.json();
}

export const ambilMenu = () => minta("/api/menu");

// crypto.randomUUID hanya ada di https/localhost; QR di jaringan lokal biasanya http://192.168.x.x
export function buatKunci() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

// "kunci" membuat pengiriman ulang pesanan yang sama aman (server tidak membuat pesanan kedua)
export const kirimPesanan = ({ meja, nama, catatan, items, kunci }) =>
  minta("/api/pesanan", {
    method: "POST",
    headers: kunci ? { "Idempotency-Key": kunci } : {},
    body: JSON.stringify({ meja, nama, catatan, items: items.map(({ id, qty }) => ({ id, qty })) }),
    signal: AbortSignal.timeout(20000),
  });

export const ambilPesananById = (id) => minta(`/api/pesanan/${id}`).catch(() => null);

export async function ambilPesanan() {
  try {
    return await minta("/api/pesanan", { headers: headerAdmin() });
  } catch (e) {
    if (e.status === 401) sessionStorage.removeItem("adminKey");
    return [];
  }
}

export async function ambilMenuAdmin() {
  try {
    return await minta("/api/admin/menu", { headers: headerAdmin() });
  } catch (e) {
    if (e.status === 401) sessionStorage.removeItem("adminKey");
    return [];
  }
}

// stok: angka >= 0, atau null = tanpa batas
export const ubahStok = (id, stok) =>
  minta(`/api/menu/${id}/stok`, { method: "PATCH", headers: headerAdmin(), body: JSON.stringify({ stok }) });

export const bayarItem = (items) =>
  minta("/api/meja/bayar", { method: "POST", headers: headerAdmin(), body: JSON.stringify({ items }) });

export const tutupMeja = (ids) =>
  minta("/api/meja/lunas", { method: "PATCH", headers: headerAdmin(), body: JSON.stringify({ ids }) });

export async function ubahStatus(id, status) {
  await minta(`/api/pesanan/${id}/status`, {
    method: "PATCH",
    headers: headerAdmin(),
    body: JSON.stringify({ status }),
  });
}

// Chatbot: POST /api/chat { pesan, riwayat } -> { teks, tambah: number[] }
export async function tanyaChatbot(pesan, riwayat, menu = []) {
  try {
    const res = await fetch(BASE + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pesan, riwayat }),
      signal: AbortSignal.timeout(15000), // menyerah setelah 15 detik
    });
    if (!res.ok) throw new Error("backend belum tersedia");
    return await res.json();
  } catch {
    return balasLokal(pesan, menu);
  }
}

// Jawaban cadangan berbasis kata kunci, dipakai kalau AI tidak aktif
const JAM_BUKA = "Isi jam buka warkop di sini"; // ganti sesuai kenyataan
const tanpaSuhu = (m) => m.nama.replace(/ \((Panas|Dingin)\)$/, "");

function balasLokal(pesan, menu) {
  const p = pesan.toLowerCase();

  // Menu yang namanya disebut (ambil nama terpanjang yang cocok)
  const cocok = menu.filter((m) => p.includes(tanpaSuhu(m).toLowerCase()));
  if (cocok.length && /(pesan|tambah|mau|boleh|minta)/.test(p)) {
    const panjang = Math.max(...cocok.map((m) => tanpaSuhu(m).length));
    const kandidat = cocok.filter((m) => tanpaSuhu(m).length === panjang);
    const dingin = /(dingin|\bes\b|\bice\b|cold)/.test(p);
    const pilih = kandidat.find((m) => m.nama.endsWith(dingin ? "(Dingin)" : "(Panas)")) || kandidat[0];
    return { teks: `Siap! ${pilih.nama} sudah masuk keranjang.`, tambah: [pilih.id] };
  }
  if (/manis/.test(p) && /(tidak|kurang|ga |gak|nggak)/.test(p)) {
    const pahit = menu.filter((m) => /^(Espresso|Americano|Kopi Mesin)/.test(m.nama)).map((m) => m.nama);
    return {
      teks: pahit.length
        ? `Coba ${pahit.join(", ")}. Mau saya tambahkan ke keranjang?`
        : "Coba minta kurang manis lewat catatan pesanan.",
      tambah: [],
    };
  }
  if (/(murah|hemat)/.test(p)) {
    const murah = [...menu]
      .sort((a, b) => a.harga - b.harga)
      .slice(0, 3)
      .map((m) => `${m.nama} (Rp${m.harga.toLocaleString("id-ID")})`);
    return { teks: murah.length ? `Menu paling hemat: ${murah.join(", ")}.` : "Lihat daftar menu di halaman ini.", tambah: [] };
  }
  if (/(jam|buka|tutup)/.test(p)) return { teks: JAM_BUKA, tambah: [] };
  if (/(rekomendasi|enak|saran|bingung)/.test(p)) {
    const acak = [...menu].sort(() => Math.random() - 0.5).slice(0, 3).map((m) => m.nama);
    return { teks: acak.length ? `Beberapa pilihan: ${acak.join(", ")}.` : "Silakan lihat daftar menu di halaman ini.", tambah: [] };
  }
  return { teks: "Maaf, saya belum paham. Coba tanya rekomendasi menu atau menu yang murah.", tambah: [] };
}