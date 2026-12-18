import type { BeardStyle, HaircutSpec, WomenSpec } from "./types";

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
  { id: "crew-cut", title: "קרו קאט", desc: "קצר ומסודר, מעט ארוך מלפנים", spec: { ...base, name: "Crew cut", sides: "taper", sidesGuardMm: 3, topLengthCm: 2, topStyle: "textured" } },
  { id: "buzz-fade", title: "קצוץ עם פייד", desc: "מכונה למעלה, פייד עד העור", spec: { ...base, name: "Buzz cut with skin fade", sides: "mid-fade", sidesGuardMm: 0, topLengthCm: 1, topStyle: "uniform" } },
  { id: "curly-top", title: "תלתלים עם פייד", desc: "תלתלים למעלה, צדדים נקיים", spec: { ...base, name: "Curly top with low fade", sides: "low-fade", sidesGuardMm: 0, topLengthCm: 7, topStyle: "textured", notes: "Top left curly and voluminous, defined natural curls." } },
  { id: "undercut", title: "אנדרקאט", desc: "צדדים קצרים באורך אחד, למעלה ארוך", spec: { ...base, name: "Disconnected undercut", sides: "skin-zero-hard", sidesGuardMm: 3, topLengthCm: 9, topStyle: "slick-back", notes: "Sides clipped short to one even length (about 3 mm, not skin), disconnected from the long top." } },
];

// Women's cuts. The men's fields are filled with neutral values and ignored.
const W_BASE = { sides: "same-as-top", sidesGuardMm: 0, topLengthCm: 0, topStyle: "uniform", back: "match-sides", lineUp: false, notes: "" } as const;
const w = (id: string, title: string, desc: string, name: string, women: WomenSpec): Preset => ({ id, title, desc, spec: { ...W_BASE, name, women } });
const K = { color: "keep", texture: "keep", part: "keep" } as const;

export const WOMEN_CATALOG: Preset[] = [
  w("w-trim", "קיצוץ קצוות", "אותו אורך, קצוות בריאים", "Trim, one length", { ...K, length: "keep", shape: "one-length", bangs: "none" }),
  w("w-long-layers", "ארוך עם שכבות", "תנועה ומסגרת לפנים", "Long layers", { ...K, length: "long", shape: "layers", bangs: "none" }),
  w("w-mid-layers", "אורך בינוני מדורג", "מתחת לכתפיים, שכבות רכות", "Mid-length layers", { ...K, length: "mid", shape: "layers", bangs: "none" }),
  w("w-lob", "לונג בוב", "עד הכתפיים, קו נקי", "Lob", { ...K, length: "shoulder", shape: "lob", bangs: "none" }),
  w("w-bob", "קארה קלאסי", "עד הסנטר, קו ישר", "Classic bob", { ...K, length: "chin", shape: "bob", bangs: "none" }),
  w("w-bob-fringe", "קארה עם פוני", "פוני ישר מעל הגבות", "Bob with full fringe", { ...K, length: "chin", shape: "bob", bangs: "straight" }),
  w("w-curtain", "פוני וילון", "שכבות ופוני שנפתח לצדדים", "Layers with curtain bangs", { ...K, length: "mid", shape: "layers", bangs: "curtain" }),
  w("w-shag", "שאג", "שכבות קצוצות והרבה טקסטורה", "Shag", { ...K, length: "shoulder", shape: "shag", bangs: "curtain" }),
  w("w-pixie", "פיקסי", "קצר מאוד, אוזניים גלויות", "Pixie", { ...K, length: "pixie", shape: "pixie", bangs: "side" }),
  w("w-waves", "גלים ארוכים", "ארוך עם גלים רכים", "Long loose waves", { ...K, length: "long", shape: "layers", bangs: "none", texture: "waves" }),
  w("w-balayage", "בלייאז׳", "שורש טבעי וקצוות בהירים", "Balayage on long layers", { ...K, length: "long", shape: "layers", bangs: "none", color: "balayage" }),
  w("w-sleek", "חלק וישר", "אורך אחד, שביל באמצע", "Sleek straight, middle part", { ...K, length: "mid", shape: "one-length", bangs: "none", texture: "straight", part: "middle" }),
];

export const W_LENGTH_HE: Record<WomenSpec["length"], string> = { keep: "אותו אורך", pixie: "קצר מאוד", chin: "עד הסנטר", shoulder: "עד הכתפיים", mid: "מתחת לכתפיים", long: "ארוך" };
export const W_SHAPE_HE: Record<WomenSpec["shape"], string> = { "one-length": "אורך אחד", layers: "שכבות", bob: "קארה", lob: "לונג בוב", shag: "שאג", pixie: "פיקסי" };
export const W_BANGS_HE: Record<WomenSpec["bangs"], string> = { none: "בלי פוני", curtain: "פוני וילון", straight: "פוני ישר", side: "פוני לצד" };
export const W_COLOR_HE: Record<WomenSpec["color"], string> = { keep: "צבע טבעי", highlights: "גוונים", balayage: "בלייאז׳", blonde: "בלונד", "light-brown": "חום בהיר", "dark-brown": "חום כהה", black: "שחור", red: "אדום", copper: "נחושת" };
export const W_TEXTURE_HE: Record<WomenSpec["texture"], string> = { keep: "מרקם טבעי", straight: "חלק", waves: "גלי", curls: "תלתלים" };
export const W_PART_HE: Record<WomenSpec["part"], string> = { keep: "שביל כמו עכשיו", middle: "שביל באמצע", side: "שביל בצד" };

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
