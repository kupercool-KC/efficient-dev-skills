"use client";
import { useRef, useState, type ReactNode } from "react";

// One address per picture for as long as the page is open, so turning never reloads or blinks.
const cache = new WeakMap<Blob, string>();
const urlOf = (b: Blob) => { let u = cache.get(b); if (!u) { u = URL.createObjectURL(b); cache.set(b, u); } return u; };

/** A ring of pictures around the head. Drag sideways to turn it; it goes round and round. */
export function Spin({ frames, busy, note, label }: { frames: Blob[]; busy?: string; note?: ReactNode; label?: string }) {
  const [i, setI] = useState(0);
  const drag = useRef<{ x: number; i: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const urls = frames.map(urlOf);
  const n = urls.length;
  const cur = n ? ((i % n) + n) % n : 0;
  const turn = (d: number) => setI((v) => v + d);
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div
        ref={ref}
        className={`compare spin360 ${busy ? "busy" : ""}`}
        tabIndex={0}
        role="slider"
        aria-label="סיבוב הראש"
        aria-valuemin={0}
        aria-valuemax={Math.max(0, n - 1)}
        aria-valuenow={cur}
        onKeyDown={(e) => { if (e.key === "ArrowLeft") turn(-1); if (e.key === "ArrowRight") turn(1); }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, i }; }}
        onPointerMove={(e) => {
          if (!drag.current || !n) return;
          // The full width of the picture is one full turn.
          const w = ref.current!.getBoundingClientRect().width;
          setI(drag.current.i + Math.round(((e.clientX - drag.current.x) / w) * n));
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
      >
        {urls.map((u, k) => <img key={u} src={u} alt="" style={{ opacity: k === cur ? 1 : 0 }} draggable={false} />)}
        {label && <span className="lbl" style={{ left: 10 }}>{label}</span>}
        {busy && <div className="shimmer"><span className="spin" /> {busy}</div>}
        {!busy && note && <div className="shimmer note">{note}</div>}
      </div>
      {n > 1 && (
        <div className="turn" dir="ltr">
          <button className="btn small ghost" aria-label="סובב שמאלה" onClick={() => turn(-1)}>←</button>
          <input type="range" className="ring" min={0} max={n - 1} value={cur} onChange={(e) => setI(Number(e.target.value))} aria-label="סיבוב הראש" />
          <button className="btn small ghost" aria-label="סובב ימינה" onClick={() => turn(1)}>→</button>
        </div>
      )}
    </div>
  );
}
