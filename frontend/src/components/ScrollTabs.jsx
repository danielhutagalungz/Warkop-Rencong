import { useRef, useState, useEffect, useCallback } from "react";

// Baris tab yang bisa digeser ke samping dengan:
//   - sentuhan (HP),
//   - roda mouse / trackpad,
//   - tarik dengan mouse (drag),
//   - tombol panah kiri/kanan (muncul otomatis kalau masih ada tab di luar layar).
// Tab yang sedang aktif otomatis digeser ke tengah.
export default function ScrollTabs({ items, aktif, onPilih, kecil = false, label }) {
  const ref = useRef(null);
  const drag = useRef({ turun: false, x0: 0, kiri0: 0, bergeser: false });
  const [menarik, setMenarik] = useState(false);
  const [tepi, setTepi] = useState({ kiri: false, kanan: false });

  const hitungTepi = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setTepi({
      kiri: el.scrollLeft > 4,
      kanan: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
  }, []);

  // hitung ulang saat ukuran / isi berubah
  useEffect(() => {
    const el = ref.current;
    hitungTepi();
    if (!("ResizeObserver" in window)) return;
    const ro = new ResizeObserver(hitungTepi);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hitungTepi, items.length]);

  // roda mouse vertikal -> geser horizontal (hanya kalau masih bisa digeser ke arah itu)
  useEffect(() => {
    const el = ref.current;
    const onWheel = (e) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return; // sudah horizontal (trackpad)
      const maks = el.scrollWidth - el.clientWidth;
      const maju = e.deltaY > 0;
      if ((maju && el.scrollLeft >= maks - 1) || (!maju && el.scrollLeft <= 0)) return; // biarkan halaman scroll
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // geser tab aktif ke tengah
  useEffect(() => {
    const el = ref.current;
    const btn = el?.querySelector("[aria-selected='true']");
    if (!btn) return;
    const target = btn.offsetLeft - (el.clientWidth - btn.offsetWidth) / 2;
    el.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  }, [aktif, items.length]);

  // tarik dengan mouse (sentuhan sudah ditangani browser)
  const onPointerDown = (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = ref.current;
    drag.current = { turun: true, x0: e.clientX, kiri0: el.scrollLeft, bergeser: false };
    const gerak = (ev) => {
      const d = drag.current;
      if (!d.turun) return;
      const dx = ev.clientX - d.x0;
      if (!d.bergeser && Math.abs(dx) > 5) {
        d.bergeser = true;
        setMenarik(true);
      }
      if (d.bergeser) el.scrollLeft = d.kiri0 - dx;
    };
    const lepas = () => {
      drag.current.turun = false;
      setMenarik(false);
      window.removeEventListener("pointermove", gerak);
      window.removeEventListener("pointerup", lepas);
      window.removeEventListener("pointercancel", lepas);
      // klik yang datang tepat setelah menarik diabaikan (lihat onClickCapture)
      setTimeout(() => (drag.current.bergeser = false), 0);
    };
    window.addEventListener("pointermove", gerak);
    window.addEventListener("pointerup", lepas);
    window.addEventListener("pointercancel", lepas);
  };

  const onClickCapture = (e) => {
    if (drag.current.bergeser) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const geser = (arah) => {
    const el = ref.current;
    el.scrollBy({ left: arah * el.clientWidth * 0.7, behavior: "smooth" });
  };

  return (
    <div className={"tabs-wrap" + (tepi.kiri ? " ada-kiri" : "") + (tepi.kanan ? " ada-kanan" : "")}>
      <button type="button" className="tabs-panah kiri" onClick={() => geser(-1)} aria-label="Geser ke kiri" tabIndex={-1}>
        ‹
      </button>
      <div
        ref={ref}
        className={"tabs" + (menarik ? " menarik" : "")}
        role="tablist"
        aria-label={label}
        onScroll={hitungTepi}
        onPointerDown={onPointerDown}
        onClickCapture={onClickCapture}
      >
        {items.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={k === aktif}
            className={"tab" + (kecil ? " kecil" : "") + (k === aktif ? " aktif" : "")}
            onClick={() => onPilih(k)}
          >
            {k}
          </button>
        ))}
      </div>
      <button type="button" className="tabs-panah kanan" onClick={() => geser(1)} aria-label="Geser ke kanan" tabIndex={-1}>
        ›
      </button>
    </div>
  );
}
