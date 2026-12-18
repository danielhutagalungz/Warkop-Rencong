import "dotenv/config";
import crypto from "node:crypto";
import express from "express";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenAI } from "@google/genai";

const PORT = process.env.PORT || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || "";
const STATUS = ["baru", "diproses", "siap", "selesai"];

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Isi SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di file .env");
  process.exit(1);
}
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

if (ADMIN_KEY.length < 12) {
  console.warn(
    "PERINGATAN: ADMIN_KEY kosong atau pendek (< 12 karakter). Pakai kunci yang panjang dan acak di produksi.",
  );
}

const app = express();
app.disable("x-powered-by");

// Di balik proxy hosting (Render, Railway, Fly, Nginx, dll.) req.ip harus IP pengunjung asli,
// kalau tidak, pembatas permintaan menganggap semua pengunjung satu orang.
// TRUST_PROXY: jumlah proxy di depan server (default 1), "false" kalau diakses langsung tanpa proxy.
const TRUST_PROXY = process.env.TRUST_PROXY ?? "1";
app.set(
  "trust proxy",
  /^\d+$/.test(TRUST_PROXY)
    ? Number(TRUST_PROXY)
    : TRUST_PROXY === "false"
      ? false
      : TRUST_PROXY,
);

// Alamat frontend yang boleh memanggil API ini (pisahkan dengan koma). Kosong = hanya satu domain (tanpa CORS).
const CORS_ORIGINS = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
  });
  const origin = req.get("origin");
  if (origin && (CORS_ORIGINS.includes("*") || CORS_ORIGINS.includes(origin))) {
    res.set({
      "Access-Control-Allow-Origin": origin,
      Vary: "Origin",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
      "Access-Control-Allow-Headers":
        "Content-Type, X-Admin-Key, Idempotency-Key",
      "Access-Control-Max-Age": "86400",
    });
  }
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: "20kb" }));

// Pemeriksaan hidup untuk platform hosting (sengaja tidak menyentuh database)
app.get("/health", (req, res) => res.json({ ok: true }));

// ---------- Middleware ----------
const sha = (t) => crypto.createHash("sha256").update(String(t)).digest();
const gagalAdmin = new Map(); // ip -> [waktu salah kunci]
function admin(req, res, next) {
  const now = Date.now();
  const gagal = (gagalAdmin.get(req.ip) || []).filter(
    (t) => now - t < 10 * 60000,
  );
  if (gagal.length >= 20)
    return res
      .status(429)
      .json({ error: "Terlalu banyak percobaan. Coba lagi nanti." });
  const cocok =
    ADMIN_KEY &&
    crypto.timingSafeEqual(sha(req.get("x-admin-key") || ""), sha(ADMIN_KEY));
  if (!cocok) {
    gagal.push(now);
    gagalAdmin.set(req.ip, gagal);
    return res.status(401).json({ error: "Tidak diizinkan" });
  }
  next();
}

// Batas 15 permintaan chat per menit per IP
const riwayatHit = new Map();
// bersihkan catatan lama supaya memori tidak membengkak
setInterval(() => {
  const now = Date.now();
  for (const [ip, ts] of riwayatHit)
    if (!ts.some((t) => now - t < 60000)) riwayatHit.delete(ip);
  for (const [ip, ts] of gagalAdmin)
    if (!ts.some((t) => now - t < 10 * 60000)) gagalAdmin.delete(ip);
}, 5 * 60000).unref();
function batasi(req, res, next) {
  const now = Date.now();
  const hit = (riwayatHit.get(req.ip) || []).filter((t) => now - t < 60000);
  if (hit.length >= 15)
    return res.status(429).json({ error: "Terlalu banyak permintaan" });
  hit.push(now);
  riwayatHit.set(req.ip, hit);
  next();
}

const habis = (m) => m.stok === 0;

// semua = true: termasuk menu yang stoknya habis (untuk ditampilkan abu-abu ke pelanggan)
async function ambilMenu(semua = false) {
  const { data, error } = await supabase
    .from("menu")
    .select("*")
    .eq("tersedia", true)
    .order("id");
  if (error) throw error;
  return semua ? data : data.filter((m) => !habis(m));
}

// ---------- Menu & Pesanan ----------
app.get("/api/menu", async (req, res) => {
  const menu = await ambilMenu(true);
  res.json(menu.map((m) => ({ ...m, habis: habis(m) })));
});

// Pesanan yang sama jangan sampai tercatat dua kali (ketuk ganda, koneksi lambat lalu coba ulang, dll).
//  - Browser mengirim header Idempotency-Key: kunci yang sama = pesanan yang sama.
//  - Tanpa kunci (mis. halaman lama yang masih ter-cache), isi pesanan yang identik dalam 10 detik dianggap kiriman ganda.
// Kiriman kedua tidak membuat pesanan baru; ia menerima hasil kiriman pertama.
const pesananBerjalan = new Map(); // kunci -> { waktu, ttl, janji }
const TTL_KUNCI = 10 * 60 * 1000;
const TTL_ISI = 10 * 1000;

function sekaliSaja(kunci, ttl, kerjakan) {
  const sekarang = Date.now();
  for (const [k, v] of pesananBerjalan)
    if (sekarang - v.waktu > v.ttl) pesananBerjalan.delete(k);

  const ada = pesananBerjalan.get(kunci);
  if (ada) return { janji: ada.janji, ulang: true };

  const janji = kerjakan();
  pesananBerjalan.set(kunci, { waktu: sekarang, ttl, janji });
  // kalau gagal, hapus supaya pelanggan boleh mencoba lagi
  janji.then(
    (h) => h.status >= 400 && pesananBerjalan.delete(kunci),
    () => pesananBerjalan.delete(kunci),
  );
  return { janji, ulang: false };
}

// Harga SELALU diambil dari database, bukan dari browser
async function buatPesanan(body) {
  const { meja, nama = "", catatan = "", items } = body;
  if (
    !String(meja || "").trim() ||
    !Array.isArray(items) ||
    items.length === 0 ||
    items.length > 50
  ) {
    return { status: 400, data: { error: "Meja dan item wajib diisi" } };
  }

  const ids = [...new Set(items.map((i) => Number(i.id)))];
  const { data: menuRows, error: e1 } = await supabase
    .from("menu")
    .select("*")
    .in("id", ids)
    .eq("tersedia", true);
  if (e1) throw e1;
  const peta = new Map(menuRows.map((m) => [m.id, m]));

  const baris = [];
  for (const it of items) {
    const qty = Number(it.qty);
    const m = peta.get(Number(it.id));
    if (!m || !Number.isInteger(qty) || qty < 1 || qty > 50) {
      return { status: 400, data: { error: "Item tidak valid" } };
    }
    if (habis(m))
      return {
        status: 409,
        data: { error: `${m.nama} sudah habis`, menu_id: m.id },
      };
    baris.push({ m, qty });
  }
  const total = baris.reduce((s, b) => s + b.m.harga * b.qty, 0);

  // Jumlah per menu (kalau menu yang sama muncul dua kali), lalu kurangi stok secara atomik
  const perMenu = new Map();
  for (const b of baris)
    perMenu.set(b.m.id, {
      m: b.m,
      qty: (perMenu.get(b.m.id)?.qty || 0) + b.qty,
    });
  const terpotong = [];
  const kembalikanStok = () =>
    Promise.all(
      terpotong.map((t) =>
        supabase.rpc("tambah_stok", { p_id: t.m.id, p_qty: t.qty }),
      ),
    );

  for (const t of perMenu.values()) {
    if (t.m.stok === null || t.m.stok === undefined) continue; // tanpa batas
    const { data: ok, error } = await supabase.rpc("kurangi_stok", {
      p_id: t.m.id,
      p_qty: t.qty,
    });
    if (error) {
      await kembalikanStok();
      throw error;
    }
    if (!ok) {
      await kembalikanStok();
      return {
        status: 409,
        data: {
          error: `Stok ${t.m.nama} tidak cukup atau sudah habis`,
          menu_id: t.m.id,
        },
      };
    }
    terpotong.push(t);
  }

  const { data: p, error: e2 } = await supabase
    .from("pesanan")
    .insert({
      meja: String(meja).trim().slice(0, 10),
      nama: String(nama).slice(0, 50),
      catatan: String(catatan).slice(0, 200),
      total,
    })
    .select()
    .single();
  if (e2) {
    await kembalikanStok();
    throw e2;
  }

  const itemBaru = baris.map((b) => ({
    pesanan_id: p.id,
    menu_id: b.m.id,
    nama: b.m.nama,
    harga: b.m.harga,
    qty: b.qty,
  }));
  const { error: e3 } = await supabase.from("item_pesanan").insert(itemBaru);
  if (e3) {
    await supabase.from("pesanan").delete().eq("id", p.id); // batalkan pesanan setengah jadi
    await kembalikanStok();
    throw e3;
  }

  return {
    status: 201,
    data: {
      ...p,
      items: baris.map((b) => ({
        id: b.m.id,
        nama: b.m.nama,
        harga: b.m.harga,
        qty: b.qty,
      })),
    },
  };
}

app.post("/api/pesanan", async (req, res) => {
  const body = req.body || {};
  const kunciKlien = String(req.get("idempotency-key") || "")
    .trim()
    .slice(0, 100);

  let kunci, ttl;
  if (kunciKlien) {
    kunci = "k:" + kunciKlien;
    ttl = TTL_KUNCI;
  } else {
    const isi = (Array.isArray(body.items) ? body.items : [])
      .map((i) => `${Number(i.id)}x${Number(i.qty)}`)
      .sort()
      .join(",");
    kunci = `s:${req.ip}|${String(body.meja || "").trim()}|${String(body.nama || "")}|${String(body.catatan || "")}|${isi}`;
    ttl = TTL_ISI;
  }

  const { janji, ulang } = sekaliSaja(kunci, ttl, () => buatPesanan(body));
  const hasil = await janji; // kalau gagal, penangan error umum yang menjawab
  if (ulang) res.set("Idempotent-Replay", "true");
  res.status(hasil.status).json(hasil.data);
});

// Customer cek status (hanya data yang perlu)
app.get("/api/pesanan/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id))
    return res.status(400).json({ error: "ID tidak valid" });
  const { data, error } = await supabase
    .from("pesanan")
    .select("id, meja, total, status")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return res.status(404).json({ error: "Tidak ditemukan" });
  res.json(data);
});

// ----- Khusus warkop (butuh kunci admin) -----
app.get("/api/pesanan", admin, async (req, res) => {
  const { data, error } = await supabase
    .from("pesanan")
    .select("*, item_pesanan(id, menu_id, nama, harga, qty, qty_dibayar)")
    .order("id", { ascending: false })
    .limit(200);
  if (error) throw error;
  res.json(
    data.map(({ item_pesanan, ...p }) => ({
      ...p,
      items: item_pesanan.map(({ id: item_id, menu_id, ...i }) => ({
        id: menu_id,
        item_id,
        ...i,
      })),
    })),
  );
});

app.patch("/api/pesanan/:id/status", admin, async (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};
  if (!Number.isInteger(id) || !STATUS.includes(status)) {
    return res.status(400).json({ error: "Data tidak valid" });
  }
  const { data, error } = await supabase
    .from("pesanan")
    .update({ status })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data.length) return res.status(404).json({ error: "Tidak ditemukan" });
  res.json({ ok: true });
});

// Tutup kartu meja: tandai pesanan-pesanan yang sedang tampil di kartu itu sebagai dibayar.
// Memakai daftar id (bukan nama meja) supaya pesanan yang masuk sesaat sebelum tombol ditekan tidak ikut tertutup.
app.patch("/api/meja/lunas", admin, async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number) : [];
  if (!ids.length || ids.length > 200 || !ids.every(Number.isInteger)) {
    return res.status(400).json({ error: "Data tidak valid" });
  }
  const { data, error } = await supabase
    .from("pesanan")
    .update({ dibayar: true, waktu_bayar: new Date().toISOString() })
    .in("id", ids)
    .eq("dibayar", false)
    .select("id");
  if (error) throw error;
  res.json({ ok: true, jumlah: data.length });
});

// Split bill: catat bagian yang dibayar. body: { items: [{ id: <id baris item>, qty }] }
app.post("/api/meja/bayar", admin, async (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  const valid =
    items.length > 0 &&
    items.length <= 100 &&
    items.every(
      (i) =>
        Number.isInteger(i?.id) &&
        Number.isInteger(i?.qty) &&
        i.qty >= 1 &&
        i.qty <= 50,
    );
  if (!valid) return res.status(400).json({ error: "Data tidak valid" });
  const { error } = await supabase.rpc("bayar_items", {
    p_items: items.map(({ id, qty }) => ({ id, qty })),
  });
  if (error) {
    if (/BAYAR_TIDAK_VALID/.test(error.message)) {
      return res
        .status(409)
        .json({
          error: "Jumlah melebihi sisa tagihan. Data sudah berubah, coba lagi.",
        });
    }
    throw error;
  }
  res.json({ ok: true });
});

// ----- Stok menu (admin) -----
app.get("/api/admin/menu", admin, async (req, res) => {
  const { data, error } = await supabase.from("menu").select("*").order("id");
  if (error) throw error;
  res.json(data);
});

// body: { stok: 0..99999 } atau { stok: null } untuk tanpa batas
app.patch("/api/menu/:id/stok", admin, async (req, res) => {
  const id = Number(req.params.id);
  const { stok } = req.body || {};
  const valid =
    stok === null || (Number.isInteger(stok) && stok >= 0 && stok <= 99999);
  if (!Number.isInteger(id) || !valid)
    return res.status(400).json({ error: "Data tidak valid" });
  const { data, error } = await supabase
    .from("menu")
    .update({ stok })
    .eq("id", id)
    .select("id, stok");
  if (error) throw error;
  if (!data.length) return res.status(404).json({ error: "Tidak ditemukan" });
  res.json(data[0]);
});

// ---------- Chatbot AI (Gemini) ----------
const ai =
  process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL
    ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
    : null;

// Model utama dulu; model cadangan (GEMINI_MODEL_CADANGAN) opsional, boleh dikosongkan
const DAFTAR_MODEL = [
  process.env.GEMINI_MODEL,
  process.env.GEMINI_MODEL_CADANGAN,
].filter(Boolean);

console.log(
  "Chatbot AI:",
  ai
    ? `aktif (${DAFTAR_MODEL.join(" -> ")})`
    : "TIDAK aktif, memakai jawaban cadangan",
);

function promptSistem(menu) {
  const perKategori = {};
  for (const m of menu)
    (perKategori[m.kategori] ||= []).push(`${m.id}:${m.nama} Rp${m.harga}`);
  const daftar = Object.entries(perKategori)
    .map(([kategori, item]) => `[${kategori}] ${item.join("; ")}`)
    .join("\n");
  return `Kamu asisten pemesanan di Warkop Rencong. Jawab dalam bahasa Indonesia, ramah, maksimal 2 kalimat pendek.
Hanya bahas menu, harga, dan pemesanan di warkop ini. Daftar menu (format id:nama harga), per kategori:
${daftar}
Banyak minuman punya dua varian dengan id berbeda: (Panas) dan (Dingin). Kalau pelanggan belum menyebut panas atau dingin, tanyakan dulu sebelum menambah.
Jam buka: ${process.env.JAM_BUKA || "tidak diketahui, sarankan bertanya ke pelayan"}.
Jika pelanggan jelas meminta memesan atau menambah menu, isi "tambah" dengan id menu itu (ulangi id sesuai jumlah).
PENTING: isi "tambah" HANYA untuk permintaan pada pesan pelanggan yang paling terakhir. Menu yang sudah ditambahkan pada giliran sebelumnya JANGAN diulang; kosongkan "tambah" kalau pesan terakhir hanya pertanyaan, ucapan terima kasih, atau obrolan biasa.
Jika hanya bertanya atau minta rekomendasi, "tambah" dikosongkan dan tawarkan dulu.
Balas HANYA dengan satu JSON: {"teks":"...","tambah":[]}`;
}

function uraiBalasan(mentah) {
  try {
    const j = JSON.parse(
      mentah.slice(mentah.indexOf("{"), mentah.lastIndexOf("}") + 1),
    );
    return {
      teks: String(j.teks || ""),
      tambah: Array.isArray(j.tambah) ? j.tambah : [],
    };
  } catch {
    return { teks: mentah.trim(), tambah: [] };
  }
}

// Kalau Google sedang sibuk (503) atau kuota habis (429), coba model berikutnya (kalau ada)
async function panggilGemini(params) {
  let errTerakhir;
  for (const model of DAFTAR_MODEL) {
    try {
      return await ai.models.generateContent({ ...params, model });
    } catch (err) {
      errTerakhir = err;
      const sementara =
        err.status === 503 ||
        err.status === 429 ||
        /UNAVAILABLE|RESOURCE_EXHAUSTED/.test(err.message);
      if (!sementara) throw err;
      console.warn(`Model ${model} sedang sibuk, mencoba model berikutnya...`);
    }
  }
  throw errTerakhir;
}

app.post("/api/chat", batasi, async (req, res) => {
  if (!ai) return res.status(503).json({ error: "AI belum dikonfigurasi" });
  const { pesan = "", riwayat = [] } = req.body || {};

  let msgs = (Array.isArray(riwayat) ? riwayat : [])
    .slice(-10)
    .filter((m) => m && typeof m.teks === "string")
    .map((m) => ({
      role: m.dari === "user" ? "user" : "model",
      parts: [{ text: m.teks.slice(0, 500) }],
    }));
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (!msgs.length)
    msgs = [{ role: "user", parts: [{ text: String(pesan).slice(0, 500) }] }];

  try {
    const tm = Date.now();
    const menu = await ambilMenu();
    console.log(`Menu dari Supabase: ${Date.now() - tm} ms`);

    const t0 = Date.now();
    const r = await panggilGemini({
      contents: msgs,
      config: {
        systemInstruction: promptSistem(menu),
        responseMimeType: "application/json",
        maxOutputTokens: 1000,
        // Kalau muncul error soal thinkingLevel, ganti "minimal" menjadi "low"
        thinkingConfig: { thinkingLevel: "minimal" },
      },
    });
    console.log(
      `Gemini menjawab dalam ${Date.now() - t0} ms, token berpikir: ${r.usageMetadata?.thoughtsTokenCount ?? "?"}`,
    );
    const hasil = uraiBalasan(r.text || "");

    const valid = new Set(menu.map((m) => m.id));
    hasil.tambah = hasil.tambah
      .map(Number)
      .filter((id) => valid.has(id))
      .slice(0, 5);
    res.json(hasil);
  } catch (err) {
    console.error("Chat error:", err.message);
    res.status(502).json({ error: "AI sedang bermasalah" });
  }
});

// Penangan error umum (Express 5 meneruskan error dari fungsi async ke sini)
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed")
    return res.status(400).json({ error: "Data tidak valid" });
  if (err.type === "entity.too.large")
    return res.status(413).json({ error: "Data terlalu besar" });
  console.error(err);
  res.status(500).json({ error: "Terjadi kesalahan server" });
});

process.on("unhandledRejection", (e) =>
  console.error("Unhandled rejection:", e),
);

// Di Vercel, app dijalankan sebagai serverless function (lihat api/index.js), jadi tidak boleh listen sendiri.
if (!process.env.VERCEL) {
  const server = app.listen(PORT, () =>
    console.log(`Server jalan di port ${PORT}`),
  );

  // Matikan dengan rapi saat dihentikan (restart / deploy ulang)
  const matikan = () => {
    console.log("Menutup server...");
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on("SIGTERM", matikan);
  process.on("SIGINT", matikan);
}

export default app;
