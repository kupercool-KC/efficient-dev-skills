"use client";
import { useRef, useState } from "react";
import type { HaircutSpec } from "@/lib/types";

// How high the short part climbs on the side of the head, and which clipper number is used there.
const HEIGHTS: { id: HaircutSpec["sides"]; label: string; y: number }[] = [
  { id: "taper", label: "רק בתחתית", y: 104 },
  { id: "low-fade", label: "נמוך", y: 88 },
  { id: "mid-fade", label: "בינוני", y: 68 },
  { id: "high-fade", label: "גבוה", y: 48 },
];
const NUMBERS: [number, string][] = [[0, "0"], [1.5, "0.5"], [3, "1"], [4.5, "1.5"], [6, "2"], [10, "3"], [13, "4"]];
const HEAD = "M60 14c-27 0-46 19-46 46 0 14 4 24 10 33l2 27h46l4-16c14-2 26-14 26-36 0-33-17-54-42-54z";

/** Drag the line on the head up or down to set where the short part ends; tap a number for the clipper guard. */
export function SidesGauge({ spec, onChange }: { spec: HaircutSpec; onChange: (s: HaircutSpec) => void }) {
  const ref = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const hard = spec.sides === "skin-zero-hard";
  const cur = Math.max(0, HEIGHTS.findIndex((h) => h.id === spec.sides));
  const idx = drag ?? (hard ? 3 : cur);
  const y = HEIGHTS[idx].y;
  const near = (clientY: number) => {
    const r = ref.current!.getBoundingClientRect();
    const vy = ((clientY - r.top) / r.height) * 130;
    return HEIGHTS.reduce((b, h, i) => (Math.abs(h.y - vy) < Math.abs(HEIGHTS[b].y - vy) ? i : b), 0);
  };
  const commit = (i: number) => { if (!hard && HEIGHTS[i].id !== spec.sides) onChange({ ...spec, sides: HEIGHTS[i].id }); };
  const guard = NUMBERS.reduce((b, g) => (Math.abs(g[0] - spec.sidesGuardMm) < Math.abs(b[0] - spec.sidesGuardMm) ? g : b), NUMBERS[0]);
  return (
    <div className="gauge">
      <svg
        ref={ref} viewBox="0 0 120 130" className={hard ? "fixed" : ""} role="slider" tabIndex={0}
        aria-label="גובה הדירוג" aria-valuemin={0} aria-valuemax={3} aria-valuenow={idx} aria-valuetext={HEIGHTS[idx].label}
        onPointerDown={(e) => { if (hard) return; e.currentTarget.setPointerCapture(e.pointerId); setDrag(near(e.clientY)); }}
        onPointerMove={(e) => { if (drag !== null) setDrag(near(e.clientY)); }}
        onPointerUp={() => { if (drag !== null) { commit(drag); setDrag(null); } }}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={(e) => { if (e.key === "ArrowUp") commit(Math.min(3, cur + 1)); if (e.key === "ArrowDown") commit(Math.max(0, cur - 1)); }}
      >
        <defs>
          <clipPath id="gauge-head"><path d={HEAD} /></clipPath>
          <linearGradient id="gauge-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity=".55" />
          </linearGradient>
        </defs>
        <path d={HEAD} className="head" />
        <g clipPath="url(#gauge-head)">
          <rect x="0" y="0" width="120" height={y - (hard ? 0 : 16)} className="long" />
          {!hard && <rect x="0" y={y - 16} width="120" height="16" fill="url(#gauge-fade)" />}
          <rect x="0" y={y} width="120" height={130 - y} className="short" />
        </g>
        <path d="M70 62c7-3 12 2 11 10-1 7-6 11-11 8" className="ear" />
        <line x1="6" x2="114" y1={y} y2={y} className="line" />
        {!hard && <circle cx="108" cy={y} r="6" className="grip" />}
      </svg>
      <div className="stack" style={{ gap: 10 }}>
        <div>
          <b>{hard ? "מדרגה חדה, בלי דירוג" : `גובה הדירוג: ${HEIGHTS[idx].label}`}</b>
          <div className="muted small">{hard ? "הצדדים באורך אחד עד הפס." : "גררו את הקו על הראש למעלה או למטה."}</div>
        </div>
        {!hard && (
          <div className="chips">
            {HEIGHTS.map((h, i) => <button key={h.id} className={`chip ${i === idx ? "on" : ""}`} onClick={() => commit(i)}>{h.label}</button>)}
          </div>
        )}
        <div>
          <b>מספר מכונה בצדדים: {guard[1] === "0" ? "0, על העור" : guard[1]}</b>
          <div className="chips" style={{ marginTop: 6 }}>
            {NUMBERS.map(([mm, n]) => (
              <button key={n} className={`chip num ${guard[0] === mm ? "on" : ""}`} onClick={() => mm !== spec.sidesGuardMm && onChange({ ...spec, sidesGuardMm: mm })}>{n}</button>
            ))}
          </div>
        </div>
      </div>
      <div className="lens">
        <label>
          <b>אורך למעלה: {spec.topLengthCm} ס״מ</b>
          <input type="range" min={0.5} max={12} step={0.5} defaultValue={spec.topLengthCm} key={`t${spec.topLengthCm}`} aria-label="אורך למעלה"
            onPointerUp={(e) => { const v = Number(e.currentTarget.value); if (v !== spec.topLengthCm) onChange({ ...spec, topLengthCm: v }); }}
            onKeyUp={(e) => { const v = Number(e.currentTarget.value); if (v !== spec.topLengthCm) onChange({ ...spec, topLengthCm: v }); }} />
        </label>
        {spec.topStyle === "mohawk-strip" && (
          <label>
            <b>רוחב הפס: {spec.stripWidthCm ?? 6} ס״מ</b>
            <input type="range" min={2} max={10} step={0.5} defaultValue={spec.stripWidthCm ?? 6} key={`w${spec.stripWidthCm}`} aria-label="רוחב הפס"
              onPointerUp={(e) => { const v = Number(e.currentTarget.value); if (v !== (spec.stripWidthCm ?? 6)) onChange({ ...spec, stripWidthCm: v }); }}
              onKeyUp={(e) => { const v = Number(e.currentTarget.value); if (v !== (spec.stripWidthCm ?? 6)) onChange({ ...spec, stripWidthCm: v }); }} />
          </label>
        )}
      </div>
    </div>
  );
}
