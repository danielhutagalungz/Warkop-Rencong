import { useEffect } from "react";

// Efek parallax berbasis scroll (jalan di HP, tidak pakai background-attachment: fixed
// yang tidak didukung iOS). Atribut pada elemen:
//   data-speed="0.3"     kecepatan relatif terhadap scroll (negatif = bergerak lebih cepat dari scroll)
//   data-spin="0.05"     (opsional) putaran, derajat per piksel scroll
//   data-max="40"        (opsional) batas geser dalam px, supaya tidak ada celah di tepi bingkai
//   data-mode="tengah"   (opsional) dihitung dari tengah layar; bawaannya dari tepi atas induk
// Di CSS, elemen memakai: transform: translate3d(0, var(--py, 0px), 0) rotate(var(--pr, 0deg)).
export default function useParallax() {
  useEffect(() => {
    const kurangGerak = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (kurangGerak.matches) return;

    const layers = [...document.querySelectorAll("[data-speed]")];
    let menunggu = false;

    const update = () => {
      const vh = window.innerHeight;
      for (const el of layers) {
        const induk = (el.closest("[data-parallax-root]") || el.parentElement).getBoundingClientRect();
        if (induk.bottom < -400 || induk.top > vh + 400) continue; // jauh di luar layar
        const speed = parseFloat(el.dataset.speed) || 0;
        const spin = parseFloat(el.dataset.spin) || 0;
        const max = parseFloat(el.dataset.max) || 0;
        const jarak = el.dataset.mode === "tengah" ? induk.top + induk.height / 2 - vh / 2 : induk.top;
        let geser = -jarak * speed;
        if (max) geser = Math.max(-max, Math.min(max, geser));
        el.style.setProperty("--py", `${geser.toFixed(1)}px`);
        if (spin) el.style.setProperty("--pr", `${(-jarak * spin).toFixed(1)}deg`);
      }
      menunggu = false;
    };

    const onScroll = () => {
      if (!menunggu) {
        menunggu = true;
        requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    // menu dimuat dari server: pasang ulang setelah elemen baru muncul
    const mo = new MutationObserver(() => {
      const baru = [...document.querySelectorAll("[data-speed]")];
      if (baru.length !== layers.length) {
        layers.length = 0;
        layers.push(...baru);
        onScroll();
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      mo.disconnect();
    };
  }, []);
}
