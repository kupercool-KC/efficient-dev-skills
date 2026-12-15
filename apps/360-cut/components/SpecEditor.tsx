"use client";
import { BACK_HE, BEARD_HE, SIDES_HE, TOP_HE } from "@/lib/catalog";
import { setBeard } from "@/lib/tweaks";
import type { BeardStyle, HaircutSpec } from "@/lib/types";

/** The haircut card: what the barber and client agree on. Editable field by field. */
export function SpecEditor({ spec, onChange }: { spec: HaircutSpec; onChange: (s: HaircutSpec) => void }) {
  const set = <K extends keyof HaircutSpec>(k: K, v: HaircutSpec[K]) => onChange({ ...spec, [k]: v });
  return (
    <div className="grid g2">
      <label className="field">
        צדדים
        <select className="select" value={spec.sides} onChange={(e) => set("sides", e.target.value as HaircutSpec["sides"])}>
          {Object.entries(SIDES_HE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="field">
        מספר מכונה בצדדים (מ״מ)
        <input className="input" type="number" min={0} step={1} value={spec.sidesGuardMm}
          onChange={(e) => set("sidesGuardMm", Number(e.target.value))} />
      </label>
      <label className="field">
        למעלה: סגנון
        <select className="select" value={spec.topStyle} onChange={(e) => set("topStyle", e.target.value as HaircutSpec["topStyle"])}>
          {Object.entries(TOP_HE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="field">
        למעלה: אורך (ס״מ)
        <input className="input" type="number" min={0.3} step={0.5} value={spec.topLengthCm}
          onChange={(e) => set("topLengthCm", Number(e.target.value))} />
      </label>
      {spec.topStyle === "mohawk-strip" && (
        <label className="field">
          רוחב הפס (ס״מ)
          <input className="input" type="number" min={2} step={0.5} value={spec.stripWidthCm ?? 6}
            onChange={(e) => set("stripWidthCm", Number(e.target.value))} />
        </label>
      )}
      <label className="field">
        עורף
        <select className="select" value={spec.back} onChange={(e) => set("back", e.target.value as HaircutSpec["back"])}>
          {Object.entries(BACK_HE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="field">
        זקן
        <select className="select" value={spec.beard?.style ?? "keep"} onChange={(e) => onChange(setBeard(spec, e.target.value as BeardStyle))}>
          {Object.entries(BEARD_HE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      {spec.beard && ["stubble", "short", "full"].includes(spec.beard.style) && (
        <label className="field">
          אורך הזקן (מ״מ)
          <input className="input" type="number" min={1} step={1} value={spec.beard.guardMm}
            onChange={(e) => set("beard", { ...spec.beard!, guardMm: Number(e.target.value) })} />
        </label>
      )}
      {spec.beard && !["keep", "clean"].includes(spec.beard.style) && (
        <label className="field row" style={{ gridColumn: "1 / -1", display: "flex" }}>
          <input type="checkbox" checked={spec.beard.sharpLines} onChange={(e) => set("beard", { ...spec.beard!, sharpLines: e.target.checked })} />
          קווים חדים בזקן (לחיים וצוואר)
        </label>
      )}
      <label className="field row" style={{ gridColumn: "1 / -1", display: "flex" }}>
        <input type="checkbox" checked={spec.lineUp} onChange={(e) => set("lineUp", e.target.checked)} />
        קווים חדים (line-up) בקו השיער ומסביב לאוזניים
      </label>
      <label className="field" style={{ gridColumn: "1 / -1" }}>
        הערות לספר
        <textarea className="input" rows={2} value={spec.notes} onChange={(e) => set("notes", e.target.value)} />
      </label>
    </div>
  );
}
