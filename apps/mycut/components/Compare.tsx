"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useObjectUrl } from "./useObjectUrl";

/**
 * Before/after slider. Drag anywhere on the image.
 * When the "after" picture changes, the new one fades in over the old one instead of blinking.
 */
export function Compare({ before, after, busy, label, note }: { before?: Blob; after?: Blob; busy?: boolean; label?: string; note?: ReactNode }) {
  const b = useObjectUrl(before);
  const [layers, setLayers] = useState<{ url: string; id: number }[]>([]);
  const [pos, setPos] = useState(50);
  const ref = useRef<HTMLDivElement>(null);
  const seq = useRef(0);

  useEffect(() => {
    if (!after) return setLayers([]);
    const url = URL.createObjectURL(after);
    const id = ++seq.current;
    setLayers((l) => [...l.slice(-1), { url, id }]);
    // Drop the layer underneath once the fade is over.
    const t = setTimeout(() => setLayers((l) => l.filter((x) => x.id >= id)), 450);
    return () => {
      clearTimeout(t);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
  }, [after]);

  const move = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    setPos(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)));
  };
  const has = layers.length > 0;
  return (
    <div
      ref={ref}
      className={`compare ${busy ? "busy" : ""}`}
      onPointerDown={(e) => {
        if (!has) return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        move(e.clientX);
      }}
      onPointerMove={(e) => has && e.buttons && move(e.clientX)}
    >
      {b && <img src={b} alt="לפני" />}
      {layers.map((l) => (
        <img key={l.id} src={l.url} alt="אחרי" className="after" style={{ clipPath: `inset(0 0 0 ${pos}%)` }} />
      ))}
      {has && <div className="handle" style={{ left: `${pos}%` }} />}
      {has && <span className="lbl" style={{ left: 10 }}>לפני</span>}
      {has && <span className="lbl" style={{ right: 10 }}>{label ?? "אחרי"}</span>}
      {!has && b && <span className="lbl" style={{ left: 10 }}>התמונה המקורית</span>}
      {busy && <div className="shimmer"><span className="spin" /> מכינים את התספורת על התמונה הזו…</div>}
      {!busy && note && <div className="shimmer note">{note}</div>}
    </div>
  );
}
