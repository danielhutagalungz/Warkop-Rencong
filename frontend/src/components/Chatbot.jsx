import { useState, useRef, useEffect } from "react";
import { tanyaChatbot } from "../api.js";

export default function ChatBot({ menu, onTambah }) {
  const [buka, setBuka] = useState(false);
  const [pesan, setPesan] = useState([
    { dari: "bot", teks: "Halo! Saya asisten warkop. Mau rekomendasi menu?" },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const ujung = useRef(null);
  const sibuk = useRef(false); // cegah pesan terkirim dua kali (Enter + klik cepat)

  useEffect(() => {
    ujung.current?.scrollIntoView({ behavior: "smooth" });
  }, [pesan, buka]);

  async function kirim(e) {
    e.preventDefault();
    const teks = input.trim();
    if (!teks || loading || sibuk.current) return;
    sibuk.current = true;
    const riwayat = [...pesan, { dari: "user", teks }];
    setPesan(riwayat);
    setInput("");
    setLoading(true);
    try {
      const hasil = await tanyaChatbot(teks, riwayat, menu);
      if (hasil.tambah?.length) onTambah(hasil.tambah);
      setPesan((p) => [...p, { dari: "bot", teks: hasil.teks }]);
    } finally {
      sibuk.current = false;
      setLoading(false);
    }
  }

  return (
    <>
      <button className="chat-fab" onClick={() => setBuka(!buka)} aria-label="Buka chatbot">
        {buka ? "✕" : "💬"}
      </button>
      {buka && (
        <div className="chat-panel">
          <div className="chat-head">Asisten Warkop Rencong</div>
          <div className="chat-body">
            {pesan.map((m, i) => (
              <div key={i} className={"bubble " + m.dari}>{m.teks}</div>
            ))}
            {loading && <div className="bubble bot">Sedang mengetik...</div>}
            <div ref={ujung} />
          </div>
          <form className="chat-form" onSubmit={kirim}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tulis pertanyaan..."
            />
            <button type="submit">Kirim</button>
          </form>
        </div>
      )}
    </>
  );
}
