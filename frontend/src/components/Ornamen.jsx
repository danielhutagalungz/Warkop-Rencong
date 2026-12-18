// Ilustrasi SVG bertema Aceh: rencong, kupiah meukeutop, dan penanda ketupat.

export function Rencong({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 240 640" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="rc-bilah" x1="0" x2="1">
          <stop offset="0" stopColor="#7d7a75" />
          <stop offset="0.5" stopColor="#ece6dc" />
          <stop offset="1" stopColor="#66625d" />
        </linearGradient>
        <linearGradient id="rc-emas" x1="0" x2="1">
          <stop offset="0" stopColor="#c98a12" />
          <stop offset="0.5" stopColor="#f7cf62" />
          <stop offset="1" stopColor="#c98a12" />
        </linearGradient>
      </defs>
      {/* bilah */}
      <path d="M92 382 C82 270 96 130 124 10 C148 122 162 270 150 382 Z" fill="url(#rc-bilah)" />
      <path d="M121 382 C117 270 119 140 124 34" stroke="#4d4944" strokeWidth="2.5" fill="none" />
      <path d="M104 372 C100 300 104 230 112 170" stroke="#4d4944" strokeWidth="1.5" fill="none" opacity=".6" />
      {/* pangkal bilah */}
      <path d="M78 376 H164 L158 408 H84 Z" fill="url(#rc-emas)" />
      <g fill="#7d0c15">
        <circle cx="98" cy="392" r="4" />
        <circle cx="121" cy="392" r="4" />
        <circle cx="144" cy="392" r="4" />
      </g>
      {/* hulu yang menekuk */}
      <path
        d="M100 408 H148 L144 492 C144 522 160 538 198 544 L198 592 C130 586 98 550 100 492 Z"
        fill="#9c101b"
        stroke="#f0b429"
        strokeWidth="3"
      />
      <path d="M102 436 H146 M101 462 H145" stroke="#f0b429" strokeWidth="4" />
      <circle cx="206" cy="568" r="26" fill="url(#rc-emas)" />
      <circle cx="206" cy="568" r="12" fill="#7d0c15" />
    </svg>
  );
}

export function Kupiah({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 240 190" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="kp-badan">
          <path d="M24 150 C24 84 66 38 120 32 C174 38 216 84 216 150 Q120 178 24 150 Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#kp-badan)">
        <rect width="240" height="190" fill="#14100e" />
        <rect y="64" width="240" height="12" fill="#f0b429" />
        <rect y="76" width="240" height="46" fill="#b3141f" />
        <rect y="122" width="240" height="10" fill="#f0b429" />
        <g fill="#f0b429" opacity=".9">
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} d={`M${30 + i * 24} 99 l8 -9 l8 9 l-8 9 Z`} />
          ))}
        </g>
      </g>
      <path
        d="M24 150 C24 84 66 38 120 32 C174 38 216 84 216 150 Q120 178 24 150 Z"
        fill="none"
        stroke="#f0b429"
        strokeWidth="4"
      />
      <path d="M120 32 V14" stroke="#f0b429" strokeWidth="4" />
      <circle cx="120" cy="12" r="9" fill="#f0b429" />
    </svg>
  );
}

// Penanda ketupat kecil, dipakai sebagai bullet dan nomor langkah.
export function Ketupat({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 1 L23 12 L12 23 L1 12 Z" fill="currentColor" />
    </svg>
  );
}

// ---------- ikon kecil penghias ----------

export function BijiKopi({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 40 52" aria-hidden="true" focusable="false">
      <ellipse cx="20" cy="26" rx="16" ry="23" fill="currentColor" />
      <path d="M20 4 C8 18 32 34 20 48" fill="none" stroke="#14100e" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  );
}

// Bungong jeumpa (kenanga/cempaka), bunga khas Aceh
export function Jeumpa({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <g fill="currentColor">
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx="32" cy="15" rx="9.5" ry="15" transform={`rotate(${a} 32 32)`} />
        ))}
      </g>
      <circle cx="32" cy="32" r="7" fill="#14100e" />
      <circle cx="32" cy="32" r="3" fill="#f0b429" />
    </svg>
  );
}

// Bintang delapan sudut, sering dipakai di ukiran dan songket Aceh
export function Bintang({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path d="M24 2 L30 18 L46 24 L30 30 L24 46 L18 30 L2 24 L18 18Z" fill="currentColor" />
      <path d="M24 12 L28 20 L36 24 L28 28 L24 36 L20 28 L12 24 L20 20Z" fill="#14100e" opacity=".55" />
    </svg>
  );
}

export function CangkirUap({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <g className="uap" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".8">
        <path d="M22 18 c-5 -5 5 -8 0 -13" />
        <path d="M32 18 c-5 -5 5 -8 0 -13" />
        <path d="M42 18 c-5 -5 5 -8 0 -13" />
      </g>
      <path d="M10 28 H48 C48 46 40 54 29 54 C18 54 10 46 10 28Z" fill="currentColor" />
      <path d="M48 32 c10 -2 10 14 -2 14" fill="none" stroke="currentColor" strokeWidth="5" />
      <rect x="14" y="58" width="30" height="3" rx="1.5" fill="currentColor" />
    </svg>
  );
}

export const IKON = { kopi: BijiKopi, jeumpa: Jeumpa, bintang: Bintang, cangkir: CangkirUap };

// Taburan ikon kecil yang ikut bergerak parallax.
// daftar: [{ ikon, x, y, u (ukuran px), v (kecepatan), spin (derajat per px scroll), warna }]
export function Taburan({ daftar, mode }) {
  return daftar.map((d, i) => {
    const Ikon = IKON[d.ikon];
    return (
      <span
        key={i}
        className={"ikon ikon-" + d.ikon}
        data-speed={d.v}
        data-spin={d.spin || 0}
        data-mode={mode}
        data-max={d.max || 0}
        style={{ left: d.x, top: d.y, width: d.u, color: d.warna }}
        aria-hidden="true"
      >
        <Ikon />
      </span>
    );
  });
}
