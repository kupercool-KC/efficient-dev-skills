"use client";
import { useRef } from "react";
import type { Angle } from "@/lib/types";

// The order you meet the angles when walking around the client's head.
const ORDER: Angle[] = ["left", "front", "right", "back"];
const SHORT: Record<Angle, string> = { left: "שמאל", front: "חזית", right: "ימין", back: "עורף" };

/** One control to turn the head: drag the knob, tap a stop, or use the arrows. */
export function Turn({ angles, value, onChange }: { angles: Angle[]; value: Angle; onChange: (a: Angle) => void }) {
  const stops = ORDER.filter((a) => angles.includes(a));
  const ref = useRef<HTMLDivElement>(null);
  const idx = Math.max(0, stops.indexOf(value));
  const n = stops.length;
  if (n < 2) return null;
  const pick = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    const k = Math.round(t * (n - 1));
    if (stops[k] !== value) onChange(stops[k]);
  };
  const step = (d: number) => onChange(stops[(idx + d + n) % n]);
  return (
    <div className="turn" dir="ltr">
      <button className="btn small ghost" aria-label="סובב שמאלה" onClick={() => step(-1)}>←</button>
      <div
        ref={ref}
        className="track"
        role="slider"
        tabIndex={0}
        aria-label="סיבוב הראש"
        aria-valuemin={0}
        aria-valuemax={n - 1}
        aria-valuenow={idx}
        aria-valuetext={SHORT[value]}
        onKeyDown={(e) => { if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pick(e.clientX); }}
        onPointerMove={(e) => e.buttons && pick(e.clientX)}
      >
        <div className="rail" />
        {stops.map((a, k) => (
          <span key={a} className={`stop ${a === value ? "on" : ""}`} style={{ left: `${(k / (n - 1)) * 100}%` }}>{SHORT[a]}</span>
        ))}
        <div className="knob" style={{ left: `${(idx / (n - 1)) * 100}%` }} />
      </div>
      <button className="btn small ghost" aria-label="סובב ימינה" onClick={() => step(1)}>→</button>
    </div>
  );
}
