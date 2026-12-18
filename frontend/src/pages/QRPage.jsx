import { QRCodeSVG } from "qrcode.react";

const JUMLAH_MEJA = 10; // sesuaikan

export default function QRPage() {
  const meja = Array.from({ length: JUMLAH_MEJA }, (_, i) => i + 1);
  return (
    <div className="wrap">
      <h1>QR Code per Meja</h1>
      <p className="muted">Cetak halaman ini (Ctrl+P), lalu tempel di tiap meja.</p>
      <div className="qr-grid">
        {meja.map((n) => (
          <div key={n} className="card center">
            <QRCodeSVG value={`${window.location.origin}/?meja=${n}`} size={140} />
            <h3>Meja {n}</h3>
          </div>
        ))}
      </div>
    </div>
  );
}
