"use client";
import { Icon } from "@/components/Icon";
import { useEffect, useState } from "react";

// The landing visual: one person, the same face, and the haircut changing on top of it.
// The face layer never moves, which is the whole promise of the product.
type Slide = { id: string; title: string; nums: string[]; beard: "none" | "stubble" | "short" | "full"; src?: string };

export const SLIDES: Slide[] = [
  { id: "before", title: "לפני", nums: ["הלקוח מתיישב על הכיסא"], beard: "stubble" },
  { id: "buzz", title: "קצוץ אחיד", nums: ["הכל מס׳ 2"], beard: "stubble" },
  { id: "fade", title: "פייד בינוני", nums: ["צדדים 0 עד 2", "למעלה 5 ס״מ"], beard: "none" },
  { id: "mohawk", title: "מוהיקן עם מדרגה", nums: ["צדדים 0", "פס 6 ס״מ"], beard: "short" },
  { id: "quiff", title: "קוויף עם פייד גבוה", nums: ["צדדים 0 עד 2", "למעלה 7 ס״מ"], beard: "full" },
];

const HAIR = "#2a1e17";
const HAIRS: Record<string, React.ReactNode> = {
  before: <path d="M88 204C70 118 104 62 160 60C218 62 250 118 232 204C232 168 220 146 206 134C180 150 132 150 112 136C100 146 90 168 88 204Z" fill={HAIR} />,
  buzz: <path d="M100 172C96 96 224 96 220 172C216 132 198 114 160 114C122 114 104 132 100 172Z" fill={HAIR} opacity=".62" />,
  fade: (
    <>
      <path d="M100 176C99 150 101 136 106 126L116 128C108 144 105 160 105 176Z" fill="url(#fadeL)" />
      <path d="M220 176C221 150 219 136 214 126L204 128C212 144 215 160 215 176Z" fill="url(#fadeL)" />
      <path d="M104 138C96 88 128 70 160 72C194 68 224 90 216 138C208 122 190 114 160 116C132 114 112 122 104 138Z" fill={HAIR} />
      <path d="M118 92L126 74L134 90L144 70L152 88L164 68L172 88L184 72L190 92L200 80L204 100Z" fill={HAIR} />
    </>
  ),
  mohawk: (
    <>
      <path d="M100 168C98 100 222 100 220 168C214 130 196 116 160 116C124 116 106 130 100 168Z" fill={HAIR} opacity=".1" />
      <path d="M136 128C128 80 140 46 166 38C192 46 192 84 184 128C172 120 148 120 136 128Z" fill={HAIR} />
    </>
  ),
  quiff: (
    <>
      <path d="M100 172C99 150 101 138 106 128L114 130C108 146 105 160 105 172Z" fill="url(#fadeL)" />
      <path d="M220 172C221 150 219 138 214 128L206 130C212 146 215 160 215 172Z" fill="url(#fadeL)" />
      <path d="M108 132C98 84 146 48 206 62C232 72 228 112 212 132C198 118 178 114 160 118C140 114 122 120 108 132Z" fill={HAIR} />
    </>
  ),
};
const BEARD_PATH = "M101 214C102 236 108 256 120 272C132 288 148 297 160 297C172 297 188 288 200 272C212 256 218 236 219 214C212 232 202 244 190 248C182 238 172 236 160 236C148 236 138 238 130 248C118 244 108 232 101 214Z";
const BEARD_OPACITY = { none: 0, stubble: 0.22, short: 0.6, full: 0.96 };

export function HeroReel() {
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % SLIDES.length), 2600);
    return () => clearInterval(t);
  }, [auto]);
  const s = SLIDES[i];
  const photos = SLIDES.every((x) => x.src);

  return (
    <div className="reel" aria-label="אותו לקוח עם תספורות שונות">
      {photos ? (
        SLIDES.map((x, k) => <img key={x.id} src={x.src} alt={x.title} className={`shot layer ${k === i ? "on" : ""}`} />)
      ) : (
        <svg viewBox="0 20 320 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="fadeL" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={HAIR} />
              <stop offset="1" stopColor={HAIR} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M30 420C30 352 96 326 160 326C224 326 290 352 290 420Z" fill="#32323b" />
          <path d="M132 272V326Q160 346 188 326V272Z" fill="#c99a76" />
          <ellipse cx="98" cy="198" rx="10" ry="18" fill="#d6a680" />
          <ellipse cx="222" cy="198" rx="10" ry="18" fill="#d6a680" />
          <path d="M100 162C100 96 220 96 220 162V206C220 254 190 296 160 296C130 296 100 254 100 206Z" fill="#e2b48e" />
          {(["stubble", "short", "full"] as const).map((b) => (
            <path key={b} d={BEARD_PATH} fill={HAIR} className={`layer ${s.beard === b ? "on" : ""}`} style={{ opacity: s.beard === b ? BEARD_OPACITY[b] : 0 }} />
          ))}
          <path d="M122 180H146M174 180H198" stroke="#3a2a20" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="134" cy="196" rx="5" ry="4" fill="#2a1f18" />
          <ellipse cx="186" cy="196" rx="5" ry="4" fill="#2a1f18" />
          <path d="M160 200L154 228Q160 233 166 228" stroke="#b98562" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M146 254Q160 262 174 254" stroke="#8a5a45" strokeWidth="3" fill="none" strokeLinecap="round" />
          {SLIDES.map((x, k) => (
            <g key={x.id} className={`layer ${k === i ? "on" : ""}`}>{HAIRS[x.id]}</g>
          ))}
        </svg>
      )}
      <span className="badge ok lock"><Icon name="lock" size={13} /> אותן פנים, רק התספורת מתחלפת</span>
      <div className="cap">
        <div className="line">
          <b>{s.title}</b>
          <div className="dots">
            {SLIDES.map((x, k) => (
              <button key={x.id} className={k === i ? "on" : ""} aria-label={x.title} onClick={() => { setAuto(false); setI(k); }} />
            ))}
          </div>
        </div>
        <div className="nums" key={s.id}>{s.nums.map((n) => <span key={n}>{n}</span>)}</div>
      </div>
    </div>
  );
}
