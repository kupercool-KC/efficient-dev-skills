import { changesBeard, type Angle, type BeardSpec, type HaircutSpec, type HairProfile, type WomenSpec } from "./types";

const SIDES: Record<HaircutSpec["sides"], string> = {
  "same-as-top": "the same length as the top, one uniform length all over the head",
  taper: "a conservative scissor-over-comb taper, longer at the temples and shorter only at the very bottom",
  "low-fade": "a low fade that blends from skin just above the ear and neckline up to the top length",
  "mid-fade": "a mid fade that starts from skin at the temple level and blends smoothly into the top",
  "high-fade": "a high fade that starts from skin high on the head, near the parietal ridge",
  "skin-zero-hard":
    "shaved completely to the skin (zero) with NO fade and NO blending: a sharp, hard horizontal step where the shaved sides meet the longer hair",
};
const TOP: Record<HaircutSpec["topStyle"], string> = {
  uniform: "uniform, clipped evenly with no styling",
  textured: "textured and messy-matte, pushed slightly forward",
  "slick-back": "combed straight back with a slight shine",
  "side-part": "combed to the side with a clean side part",
  quiff: "styled up and back into a voluminous quiff at the front",
  "crop-fringe": "a short French crop with a straight, short fringe forward",
  "mohawk-strip": "a single strip of longer hair running from the front hairline to the crown",
};
const beardText = (b: BeardSpec): string => {
  const lines = b.sharpLines ? ", with crisp, sharp cheek and neck lines" : ", with natural edges";
  switch (b.style) {
    case "clean": return "completely clean-shaven: smooth skin, no beard, no mustache, no stubble";
    case "stubble": return `short, even stubble about ${b.guardMm || 2} mm long${lines}`;
    case "short": return `a short, neat beard trimmed evenly to about ${b.guardMm || 6} mm${lines}`;
    case "full": return `a full, dense beard about ${b.guardMm || 20} mm long${lines}`;
    case "goatee": return "a goatee: hair only on the chin and around the mouth, cheeks clean-shaven";
    case "mustache": return "a mustache only: cheeks, chin and neck clean-shaven";
    default: return "";
  }
};

const W_LENGTH: Record<WomenSpec["length"], string> = {
  keep: "keep the current length",
  pixie: "very short pixie length, ears and neck visible",
  chin: "chin length",
  shoulder: "shoulder length, just touching the shoulders",
  mid: "mid length, a few centimetres below the shoulders (collarbone to chest)",
  long: "long, reaching the middle of the back",
};
const W_SHAPE: Record<WomenSpec["shape"], string> = {
  "one-length": "one length, blunt ends, no layers",
  layers: "soft long layers with movement, face-framing pieces",
  bob: "a classic bob with a clean, blunt line",
  lob: "a long bob (lob), slightly longer in the front",
  shag: "a shag: choppy layers, lots of texture at the crown",
  pixie: "a pixie cut, short at the sides and back, a little longer on top",
};
const W_BANGS: Record<WomenSpec["bangs"], string> = {
  none: "no fringe, forehead as in the photo",
  curtain: "soft curtain bangs parted in the middle, sweeping to both sides",
  straight: "a full straight fringe ending just above the eyebrows",
  side: "a long side-swept fringe",
};
const W_COLOR: Record<WomenSpec["color"], string> = {
  keep: "keep the natural hair color exactly as in the photo",
  highlights: "fine, natural-looking highlights two shades lighter than the base color",
  balayage: "a soft balayage: natural roots melting into lighter ends",
  blonde: "blonde", "light-brown": "light brown", "dark-brown": "dark brown", black: "black", red: "deep red", copper: "copper",
};
const W_TEXTURE: Record<WomenSpec["texture"], string> = {
  keep: "keep the natural texture of the hair", straight: "styled sleek and straight", waves: "styled in loose waves", curls: "styled in defined curls",
};
const W_PART: Record<WomenSpec["part"], string> = { keep: "same parting as in the photo", middle: "middle parting", side: "side parting" };

function womenPrompt(w: WomenSpec, spec: HaircutSpec, angle: Angle, profile?: HairProfile): string {
  return [
    `Edit this photo (${VIEW[angle]}) of a real person. Change ONLY the hair on the head, to this look:`,
    `- Length: ${W_LENGTH[w.length]}.`,
    `- Cut: ${W_SHAPE[w.shape]}.`,
    `- Fringe: ${W_BANGS[w.bangs]}.`,
    `- Color: ${W_COLOR[w.color]}.`,
    `- Styling: ${W_TEXTURE[w.texture]}, ${W_PART[w.part]}.`,
    spec.notes ? `- Stylist notes: ${spec.notes}` : "",
    profile?.promptNotes ? `- The client's real hair today: ${profile.promptNotes}` : "",
    "",
    "Strict rules:",
    "- Keep the face, eyes, eyebrows, nose, mouth, skin, makeup, moles, earrings, expression, head shape and head position exactly as in the photo.",
    "- Keep the same camera angle, framing, crop, image size, lighting, background and clothing.",
    "- Hair may fall beside the face but must not cover the eyes, nose or mouth.",
    "- Photorealistic, natural hair. No retouching, no beautifying.",
  ].filter(Boolean).join("\n");
}

const VIEW: Record<Angle, string> = {
  front: "front view",
  left: "left profile view",
  right: "right profile view",
  back: "view from behind",
};

/**
 * The prompt for ONE angle. Always applied to the client's ORIGINAL photo, never to a previous result,
 * so identity cannot drift between iterations.
 */
export function buildPrompt(spec: HaircutSpec, angle: Angle, profile?: HairProfile): string {
  const sidesGuard = spec.sidesGuardMm > 0 ? ` (clipper guard about ${spec.sidesGuardMm} mm)` : "";
  const strip = spec.topStyle === "mohawk-strip" && spec.stripWidthCm ? `, about ${spec.stripWidthCm} cm wide` : "";
  if (spec.women) return womenPrompt(spec.women, spec, angle, profile);
  const beard = changesBeard(spec);
  return [
    `Edit this photo (${VIEW[angle]}) of a real person. Change ONLY the hair on the head${beard ? " and the facial hair" : ""}, to this look:`,
    `- Sides: ${SIDES[spec.sides]}${sidesGuard}.`,
    `- Top: about ${spec.topLengthCm} cm long, ${TOP[spec.topStyle]}${strip}.`,
    `- Back and neckline: ${spec.back.replace(/-/g, " ")}.`,
    spec.lineUp ? "- Crisp line-up at the hairline and around the ears." : "- Natural hairline, no line-up.",
    beard ? `- Facial hair: change it to ${beardText(spec.beard!)}. Same hair color as the head hair.` : "",
    spec.notes ? `- Barber notes: ${spec.notes}` : "",
    profile?.promptNotes ? `- The client's real hair (keep its color and texture): ${profile.promptNotes}` : "",
    "",
    "Strict rules:",
    beard
      ? "- Keep the eyes, eyebrows, nose, lips, ears, skin tone, moles, earrings, expression, head shape and head position exactly as in the photo. Only the facial hair may change on the face."
      : "- Keep the face, eyes, eyebrows, nose, mouth, ears, skin, beard, moles, earrings, expression, head shape and head position exactly as in the photo.",
    "- Keep the same camera angle, framing, crop, image size, lighting, background and clothing.",
    "- Hair can only be removed where the haircut is shorter; never cover or alter the face.",
    "- Photorealistic, natural hair texture and color matching the original hair. No retouching, no beautifying.",
  ]
    .filter(Boolean)
    .join("\n");
}
