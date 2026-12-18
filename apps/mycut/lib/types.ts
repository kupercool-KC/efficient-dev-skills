export type Angle = "front" | "left" | "right" | "back";

export const ANGLES: { id: Angle; label: string; hint: string; required: boolean }[] = [
  { id: "front", label: "חזית", hint: "מבט ישר למצלמה, כל הראש בפריים", required: true },
  { id: "left", label: "צד שמאל", hint: "הלקוח מסתובב ימינה, רואים את האוזן השמאלית", required: true },
  { id: "right", label: "צד ימין", hint: "הלקוח מסתובב שמאלה, רואים את האוזן הימנית", required: true },
  { id: "back", label: "עורף", hint: "גב הראש למצלמה", required: false },
];

/** Structured description of a haircut. The single thing that changes between iterations. */
export type HaircutSpec = {
  name: string;
  sides: "same-as-top" | "taper" | "low-fade" | "mid-fade" | "high-fade" | "skin-zero-hard";
  sidesGuardMm: number; // 0 = skin
  topLengthCm: number;
  topStyle: "uniform" | "textured" | "slick-back" | "side-part" | "quiff" | "crop-fringe" | "mohawk-strip";
  stripWidthCm?: number; // only for mohawk
  back: "match-sides" | "tapered-neckline" | "blocked-neckline";
  lineUp: boolean;
  notes: string; // free text, English or Hebrew
  beard?: BeardSpec; // missing = keep the beard as it is
  women?: WomenSpec; // when set, this is a women's cut and the men's fields above are ignored
};

export type Gender = "men" | "women";
/** A women's cut has more moving parts: length, shape, fringe, color, texture and parting. */
export type WomenSpec = {
  length: "keep" | "pixie" | "chin" | "shoulder" | "mid" | "long";
  shape: "one-length" | "layers" | "bob" | "lob" | "shag" | "pixie";
  bangs: "none" | "curtain" | "straight" | "side";
  color: "keep" | "highlights" | "balayage" | "blonde" | "light-brown" | "dark-brown" | "black" | "red" | "copper";
  texture: "keep" | "straight" | "waves" | "curls";
  part: "keep" | "middle" | "side";
};

export type BeardStyle = "keep" | "clean" | "stubble" | "short" | "full" | "goatee" | "mustache";
export type BeardSpec = { style: BeardStyle; guardMm: number; sharpLines: boolean };
export const KEEP_BEARD: BeardSpec = { style: "keep", guardMm: 0, sharpLines: false };
export const changesBeard = (s: HaircutSpec) => Boolean(s.beard && s.beard.style !== "keep");

export type Session = {
  id: string;
  createdAt: number;
  spec: HaircutSpec;
  results: Partial<Record<Angle, Blob>>;
  locked: Partial<Record<Angle, boolean>>; // original face pasted back
  spin?: Record<number, Blob>; // this haircut on frames of the head scan, by frame number
  approved: boolean;
};

export type Client = {
  id: string;
  name: string;
  gender?: Gender; // missing = men (clients saved before women were supported)
  phone?: string;
  createdAt: number;
  consent: boolean;
  photos: Partial<Record<Angle, Blob>>;
  extras: Blob[];
  scan?: Blob[]; // frames of one walk around the head, the first one is the front
  sessions: Session[];
  profile?: HairProfile; // AI analysis of the original photos
};

/** What the AI sees in the ORIGINAL photos. Hebrew fields are for the barber; promptNotes go into every edit prompt. */
export type HairProfile = {
  hairColor: string;
  texture: string;
  density: string;
  currentLength: string;
  hairline: string;
  faceShape: string;
  beard: string;
  recommendations: string[]; // Hebrew haircut ideas, each usable as a request
  photoIssues: { angle: Angle; issue: string }[]; // Hebrew
  promptNotes: string; // English, hair facts the image edit must respect
  analyzedAt: number;
};
