import { stepGuardMm } from "./barber";
import { BEARD_HE, SIDES_HE, TOP_HE, W_BANGS_HE, W_COLOR_HE, W_LENGTH_HE, W_SHAPE_HE, W_TEXTURE_HE } from "./catalog";
import { KEEP_BEARD, type BeardStyle, type HaircutSpec, type WomenSpec } from "./types";

// One-tap changes. Each is a pure function on the haircut card, so the result is predictable
// and the image is always regenerated from the original photos.
export type Tweak = { id: string; label: string; apply: (s: HaircutSpec) => HaircutSpec; show?: (s: HaircutSpec) => boolean };

const FADES: HaircutSpec["sides"][] = ["taper", "low-fade", "mid-fade", "high-fade"];
const fadeStep = (s: HaircutSpec, d: number): HaircutSpec => ({ ...s, sides: FADES[FADES.indexOf(s.sides) + d] });
const round = (n: number) => +n.toFixed(1);

export const HAIR_TWEAKS: Tweak[] = [
  { id: "sides-shorter", label: "קצר יותר בצדדים", show: (s) => s.sidesGuardMm > 0 && s.sides !== "same-as-top",
    apply: (s) => ({ ...s, sidesGuardMm: stepGuardMm(s.sidesGuardMm, -1) }) },
  { id: "sides-longer", label: "ארוך יותר בצדדים", show: (s) => s.sides !== "same-as-top" && s.sides !== "skin-zero-hard",
    apply: (s) => ({ ...s, sidesGuardMm: stepGuardMm(s.sidesGuardMm, 1) }) },
  { id: "fade-higher", label: "פייד גבוה יותר", show: (s) => FADES.indexOf(s.sides) >= 0 && s.sides !== "high-fade", apply: (s) => fadeStep(s, 1) },
  { id: "fade-lower", label: "פייד נמוך יותר", show: (s) => FADES.indexOf(s.sides) > 0, apply: (s) => fadeStep(s, -1) },
  { id: "top-shorter", label: "קצר יותר למעלה", show: (s) => s.topLengthCm > 0.4,
    apply: (s) => {
      const top = round(Math.max(0.3, s.topLengthCm * 0.7));
      return s.sides === "same-as-top" ? { ...s, topLengthCm: top, sidesGuardMm: top * 10 } : { ...s, topLengthCm: top };
    } },
  { id: "top-longer", label: "ארוך יותר למעלה",
    apply: (s) => {
      const top = round(s.topLengthCm * 1.35);
      return s.sides === "same-as-top" ? { ...s, topLengthCm: top, sidesGuardMm: top * 10 } : { ...s, topLengthCm: top };
    } },
  { id: "lineup-on", label: "קווים חדים", show: (s) => !s.lineUp, apply: (s) => ({ ...s, lineUp: true }) },
  { id: "lineup-off", label: "קו טבעי", show: (s) => s.lineUp, apply: (s) => ({ ...s, lineUp: false }) },
];

const LENGTHS: WomenSpec["length"][] = ["pixie", "chin", "shoulder", "mid", "long"];
const setW = (s: HaircutSpec, patch: Partial<WomenSpec>): HaircutSpec => ({ ...s, women: { ...s.women!, ...patch } });
const lenStep = (s: HaircutSpec, d: number) => setW(s, { length: LENGTHS[LENGTHS.indexOf(s.women!.length) + d] });
export const WOMEN_TWEAKS: Tweak[] = [
  { id: "w-shorter", label: "קצר יותר", show: (s) => LENGTHS.indexOf(s.women!.length) > 0, apply: (s) => lenStep(s, -1) },
  { id: "w-longer", label: "ארוך יותר", show: (s) => { const i = LENGTHS.indexOf(s.women!.length); return i >= 0 && i < LENGTHS.length - 1; }, apply: (s) => lenStep(s, 1) },
  { id: "w-layers", label: "להוסיף שכבות", show: (s) => s.women!.shape === "one-length", apply: (s) => setW(s, { shape: "layers" }) },
  { id: "w-blunt", label: "בלי שכבות", show: (s) => s.women!.shape === "layers", apply: (s) => setW(s, { shape: "one-length" }) },
  { id: "w-part-mid", label: "שביל באמצע", show: (s) => s.women!.part !== "middle", apply: (s) => setW(s, { part: "middle" }) },
  { id: "w-part-side", label: "שביל בצד", show: (s) => s.women!.part !== "side", apply: (s) => setW(s, { part: "side" }) },
];
/** Chip groups for a women's cut: every chip sets one field. */
export const WOMEN_GROUPS: { title: string; field: keyof WomenSpec; labels: Record<string, string> }[] = [
  { title: "פוני", field: "bangs", labels: W_BANGS_HE },
  { title: "צבע", field: "color", labels: W_COLOR_HE },
  { title: "מרקם", field: "texture", labels: W_TEXTURE_HE },
];
export const setWomen = setW;

const BEARD_DEFAULT_MM: Record<BeardStyle, number> = { keep: 0, clean: 0, stubble: 2, short: 6, full: 20, goatee: 6, mustache: 0 };
export const BEARD_STYLES = Object.keys(BEARD_HE) as BeardStyle[];
export const setBeard = (s: HaircutSpec, style: BeardStyle): HaircutSpec => ({
  ...s,
  beard: style === "keep" ? KEEP_BEARD : { style, guardMm: BEARD_DEFAULT_MM[style], sharpLines: s.beard?.sharpLines ?? true },
});

/** Short Hebrew title of a haircut card, for the client and for the history list. */
export function specTitle(s: HaircutSpec): string {
  if (s.women) {
    const w = s.women;
    return [`${W_SHAPE_HE[w.shape]}, ${W_LENGTH_HE[w.length]}`, w.bangs !== "none" && W_BANGS_HE[w.bangs], w.color !== "keep" && W_COLOR_HE[w.color], w.texture !== "keep" && W_TEXTURE_HE[w.texture]]
      .filter(Boolean).join(" · ");
  }
  const top = s.topStyle === "uniform" ? `${s.topLengthCm} ס״מ` : `${TOP_HE[s.topStyle]} ${s.topLengthCm} ס״מ`;
  const parts = [s.sides === "same-as-top" ? `קצוץ אחיד ${s.topLengthCm} ס״מ` : `${SIDES_HE[s.sides]}, למעלה ${top}`];
  if (s.beard && s.beard.style !== "keep") parts.push(BEARD_HE[s.beard.style]);
  return parts.join(" · ");
}

/** Two cards that would produce the same picture share a key, so we can reuse a result instead of regenerating. */
export const specKey = (s: HaircutSpec) =>
  JSON.stringify([s.sides, s.sidesGuardMm, s.topLengthCm, s.topStyle, s.stripWidthCm ?? 0, s.back, s.lineUp, s.notes,
    s.beard?.style ?? "keep", s.beard?.guardMm ?? 0, s.beard?.sharpLines ?? false, s.women ?? null]);
