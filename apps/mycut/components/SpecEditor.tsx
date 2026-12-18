"use client";
import { BACK_HE, BEARD_HE, SIDES_HE, TOP_HE, W_BANGS_HE, W_COLOR_HE, W_LENGTH_HE, W_PART_HE, W_SHAPE_HE, W_TEXTURE_HE } from "@/lib/catalog";
import { setBeard } from "@/lib/tweaks";
import type { BeardStyle, HaircutSpec, WomenSpec } from "@/lib/types";

/** The haircut card: what the barber and client agree on. Editable field by field. */
export function SpecEditor({ spec, onChange }: { spec: HaircutSpec; onChange: (s: HaircutSpec) => void }) {
  const set = <K extends keyof HaircutSpec>(k: K, v: HaircutSpec[K]) => onChange({ ...spec, [k]: v });
  if (spec.women) {
    const w = spec.women;
    const fields: [keyof WomenSpec, string, Record<string, string>][] = [
      ["length", "אורך", W_LENGTH_HE], ["shape", "צורה", W_SHAPE_HE], ["bangs", "פוני", W_BANGS_HE],
      ["color", "צבע", W_COLOR_HE], ["texture", "מרקם", W_TEXTURE_HE], ["part", "שביל", W_PART_HE],
    ];
    return (
      <div className="grid g2">
        {fields.map(([k, label, opts]) => (
          <label className="field" key={k}>
            {label}
            <select className="select" value={w[k]} onChange={(e) => set("women", { ...w, [k]: e.target.value } as WomenSpec)}>
              {Object.entries(opts).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </label>
        ))}
        <label className="field" style={{ gridColumn: "1 / -1" }}>
          הערות
          <textarea className="input" rows={2} value={spec.notes} onChange={(e) => set("notes", e.target.value)} />
        </label>
      </div>
    );
  }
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
