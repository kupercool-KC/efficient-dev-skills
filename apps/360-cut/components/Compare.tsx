"use client";
import { useRef, useState } from "react";
import { useObjectUrl } from "./useObjectUrl";

/** Before/after slider. Drag anywhere on the image. */
export function Compare({ before, after, label }: { before?: Blob; after?: Blob; label?: string }) {
  const b = useObjectUrl(before);
  const a = useObjectUrl(after);
  const [pos, setPos] = useState(50);
  const ref = useRef<HTMLDivElement>(null);
  const move = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    setPos(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)));
  };
  return (
    <div
      ref={ref}
      className="compare"
      onPointerDown={(e) => {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        move(e.clientX);
      }}
      onPointerMove={(e) => e.buttons && move(e.clientX)}
    >
      {b && <img src={b} alt="לפני" />}
      {a && <img src={a} alt="אחרי" style={{ clipPath: `inset(0 0 0 ${pos}%)` }} />}
      <div className="handle" style={{ left: `${pos}%` }} />
      <span className="lbl" style={{ left: 8 }}>לפני</span>
      <span className="lbl" style={{ right: 8 }}>{label ?? "אחרי"}</span>
    </div>
  );
}
