import type { BeardStyle, HaircutSpec } from "./types";

export type Preset = { id: string; title: string; desc: string; spec: HaircutSpec };

const base = { back: "tapered-neckline", lineUp: true, notes: "" } as const;

export const CATALOG: Preset[] = [
  {
    id: "buzz-even",
    title: "קצוץ אחיד",
    desc: "כל הראש באותו אורך, קצר",
    spec: { ...base, name: "Even buzz cut", sides: "same-as-top", sidesGuardMm: 6, topLengthCm: 0.6, topStyle: "uniform", back: "match-sides" },
  },
  {
    id: "side-fade",
    title: "פייד בצדדים",
    desc: "פייד מדורג בצדדים, למעלה טקסטורה",
    spec: { ...base, name: "Mid fade with textured top", sides: "mid-fade", sidesGuardMm: 0, topLengthCm: 5, topStyle: "textured" },
  },
  {
    id: "mohawk-hard",
    title: "מוהיקן עם מדרגה",
    desc: "צדדים על 0 בלי דירוג, פס עם בלורית",
    spec: {
      ...base,
      name: "Mohawk, hard step",
      sides: "skin-zero-hard",
      sidesGuardMm: 0,
      topLengthCm: 7,
      topStyle: "mohawk-strip",
      stripWidthCm: 6,
      back: "blocked-neckline",
      notes: "No blending at all: a sharp hard step between the shaved sides and the strip. Strip styled up and forward into a quiff at the front.",
    },
  },
  { id: "low-fade-crop", title: "קרופ עם פייד נמוך", desc: "פוני קצר קדימה, פייד נמוך", spec: { ...base, name: "Low fade French crop", sides: "low-fade", sidesGuardMm: 0, topLengthCm: 3, topStyle: "crop-fringe" } },
  { id: "high-fade-quiff", title: "קוויף עם פייד גבוה", desc: "נפח קדימה ולמעלה", spec: { ...base, name: "High fade quiff", sides: "high-fade", sidesGuardMm: 0, topLengthCm: 7, topStyle: "quiff" } },
  { id: "taper-sidepart", title: "שביל צד קלאסי", desc: "טייפר עדין, שביל בצד", spec: { ...base, name: "Classic side part taper", sides: "taper", sidesGuardMm: 9, topLengthCm: 6, topStyle: "side-part" } },
  { id: "slick-back", title: "סליק בק", desc: "שיער אחורה, צדדים קצרים", spec: { ...base, name: "Slick back with undercut", sides: "mid-fade", sidesGuardMm: 3, topLengthCm: 10, topStyle: "slick-back" } },
  { id: "taper-textured", title: "טייפר טבעי", desc: "קצר בצדדים, טבעי למעלה", spec: { ...base, name: "Natural taper", sides: "taper", sidesGuardMm: 6, topLengthCm: 4, topStyle: "textured", lineUp: false } },
];

export const SIDES_HE: Record<HaircutSpec["sides"], string> = {
  "same-as-top": "כמו למעלה",
  taper: "טייפר",
  "low-fade": "פייד נמוך",
  "mid-fade": "פייד בינוני",
  "high-fade": "פייד גבוה",
  "skin-zero-hard": "0 עם מדרגה חדה",
};
export const TOP_HE: Record<HaircutSpec["topStyle"], string> = {
  uniform: "אחיד",
  textured: "טקסטורה",
  "slick-back": "אחורה",
  "side-part": "שביל צד",
  quiff: "קוויף",
  "crop-fringe": "קרופ עם פוני",
  "mohawk-strip": "פס מוהיקן",
};
export const BACK_HE: Record<HaircutSpec["back"], string> = {
  "match-sides": "כמו הצדדים",
  "tapered-neckline": "עורף מדורג",
  "blocked-neckline": "עורף ישר",
};
export const BEARD_HE: Record<BeardStyle, string> = {
  keep: "זקן כמו עכשיו",
  clean: "בלי זקן",
  stubble: "זיפים",
  short: "זקן קצר",
  full: "זקן מלא",
  goatee: "זקן צרפתי",
  mustache: "שפם",
};
