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
};

export type Session = {
  id: string;
  createdAt: number;
  spec: HaircutSpec;
  results: Partial<Record<Angle, Blob>>;
  locked: Partial<Record<Angle, boolean>>; // original face pasted back
  approved: boolean;
};

export type Client = {
  id: string;
  name: string;
  phone?: string;
  createdAt: number;
  consent: boolean;
  photos: Partial<Record<Angle, Blob>>;
  extras: Blob[];
  sessions: Session[];
};
