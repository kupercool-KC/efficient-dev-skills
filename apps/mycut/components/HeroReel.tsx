"use client";
import { Icon } from "@/components/Icon";
import { useEffect, useRef, useState } from "react";

// The landing visual: one person, the same face, and the haircut changing on top of it.
type Slide = { id: string; title: string; nums: string[] };

export const SLIDES: Slide[] = [
  { id: "before", title: "לפני", nums: ["הלקוח מתיישב על הכיסא"] },
  { id: "crop", title: "פייד נמוך עם טקסטורה", nums: ["צדדים 0 עד 2", "למעלה 4 ס״מ"] },
  { id: "sidepart", title: "שביל בצד קלאסי", nums: ["צדדים במספריים", "למעלה 6 ס״מ"] },
  { id: "quiff", title: "קוויף עם פייד", nums: ["צדדים 0 עד 3", "למעלה 7 ס״מ"] },
  { id: "beard", title: "קצר עם זקן מלא", nums: ["צדדים 1 עד 3", "זקן 8 מ״מ, קווים חדים"] },
];

export function HeroReel() {
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(true);
  const startX = useRef<number | null>(null);
  useEffect(() => {
    if (!auto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % SLIDES.length), 2800);
    return () => clearInterval(t);
  }, [auto]);
  const go = (k: number) => { setAuto(false); setI((k + SLIDES.length) % SLIDES.length); };
  const s = SLIDES[i];

  return (
    <div
      className="reel"
      aria-label="אותו לקוח עם תספורות שונות"
      onPointerDown={(e) => { startX.current = e.clientX; }}
      onPointerUp={(e) => {
        const dx = e.clientX - (startX.current ?? e.clientX);
        startX.current = null;
        if ((e.target as HTMLElement).closest("button")) return;
        // Right-to-left page: swiping right moves forward, like turning a page in Hebrew. A plain tap moves forward too.
        go(dx < -30 ? i - 1 : i + 1);
      }}
    >
      {SLIDES.map((x, k) => (
        <img key={x.id} src={`/landing/${x.id}.jpg`} alt={x.title} draggable={false} className={`shot layer ${k === i ? "on" : ""}`} />
      ))}
      <span className="badge ok lock"><Icon name="lock" size={13} /> אותן פנים, רק התספורת מתחלפת</span>
      <button className="nav prev" aria-label="התספורת הקודמת" onClick={() => go(i - 1)}>→</button>
      <button className="nav next" aria-label="התספורת הבאה" onClick={() => go(i + 1)}>←</button>
      <div className="cap">
        <div className="line">
          <b>{s.title}</b>
          <span className="muted small">{i + 1} מתוך {SLIDES.length}</span>
        </div>
        <div className="nums" key={s.id}>{s.nums.map((n) => <span key={n}>{n}</span>)}</div>
        <div className="dots">
          {SLIDES.map((x, k) => (
            <button key={x.id} className={k === i ? "on" : ""} aria-label={x.title} onClick={() => go(k)} />
          ))}
        </div>
      </div>
    </div>
  );
}
