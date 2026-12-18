import { changesBeard, type Angle, type BeardSpec, type HaircutSpec, type HairProfile, type WomenSpec } from "./types";

const SIDES: Record<HaircutSpec["sides"], string> = {
  "same-as-top": "the same length as the top, one uniform length all over the head",
  taper: "a conservative scissor-over-comb taper, longer at the temples and shorter only at the very bottom",
  "low-fade": "a low fade: shortest just above the ear and at the neckline, blending up into the top length",
  "mid-fade": "a mid fade: shortest up to the temple level, blending smoothly into the top",
  "high-fade": "a high fade: shortest high up the sides, almost to the top of the head, with a short blend into the top",
  "skin-zero-hard":
    "shaved completely to the skin (zero) with NO fade and NO blending: a sharp, hard horizontal step where the shaved sides meet the longer hair",
};
const TOP: Record<HaircutSpec["topStyle"], string> = {
  uniform: "clipped evenly with no styling, following the real hairline",
  textured: "textured and messy-matte, pushed slightly forward",
  "slick-back": "combed straight back with a slight shine",
  "side-part": "combed to the side with a clean side part",
  quiff: "styled up and back into a voluminous quiff at the front",
  "crop-fringe": "a short French crop with a straight, short fringe forward",
  "mohawk-strip": "a mohawk: ONE strip of longer hair centred exactly on the midline of the head, the same width all along, running in a straight line from the front hairline over the crown down to the nape. Everything outside the strip is shaved, so in a side view bare skin covers the whole side of the head up to the strip",
};
const beardText = (b: BeardSpec): string => {
  const lines = b.sharpLines ? ", with crisp, sharp cheek and neck lines" : ", with natural edges";
  switch (b.style) {
    case "clean": return "completely clean-shaven: smooth skin, no beard, no mustache, no stubble";
    case "stubble": return `short, even stubble about ${b.guardMm || 2} mm long${lines}`;
    case "short": return `a short, neat beard trimmed evenly to about ${b.guardMm || 6} mm${lines}`;
    case "full": return `a full, dense beard about ${b.guardMm || 20} mm long${lines}`;
    case "goatee": return "a neat goatee: a short chin beard joined to a mustache in one tidy ring around the mouth, with a crisp, clean, symmetrical outline. The cheeks, the jawline and the neck are completely clean-shaven smooth skin with no stubble, no stray hairs and no shadow line along the jaw";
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

function womenPrompt(w: WomenSpec, spec: HaircutSpec, angle: Angle, profile?: HairProfile, hasStyleRef = false, view?: string): string {
  return [
    `Edit this photo (${view ?? VIEW[angle]}) of a real person. Change ONLY the hair on the head, to this look:`,
    `- Length: ${W_LENGTH[w.length]}.`,
    `- Cut: ${W_SHAPE[w.shape]}.`,
    `- Fringe: ${W_BANGS[w.bangs]}.`,
    `- Color: ${W_COLOR[w.color]}.`,
    `- Styling: ${W_TEXTURE[w.texture]}, ${W_PART[w.part]}.`,
    spec.notes ? `- Stylist notes: ${spec.notes}` : "",
    hasStyleRef ? MATCH : "",
    profile?.promptNotes ? `- The client's real hair today: ${profile.promptNotes}` : "",
    "",
    "Strict rules:",
    "- Keep the face, eyes, eyebrows, nose, mouth, skin, makeup, moles, earrings, expression, head shape and head position exactly as in the photo.",
    "- Keep the same camera angle, framing, crop, image size, lighting, background and clothing.",
    "- Hair may fall beside the face but must not cover the eyes, nose or mouth.",
    "- This is a real phone photo. Keep its grain, sharpness and lighting. The hair must look like real hair with individual strands and natural flyaways. No smooth, painted, CGI or plastic look. No retouching, no beautifying.",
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
const MATCH = "- A second image is attached: the SAME person from another angle, already with this finished haircut. Match it exactly: same lengths, same fade height, same position and width of every line, same hair color. Use it only as a haircut reference. Keep the pose, angle and framing of the FIRST image.";

export function buildPrompt(spec: HaircutSpec, angle: Angle, profile?: HairProfile, hasStyleRef = false, view?: string): string {
  if (spec.women) return womenPrompt(spec.women, spec, angle, profile, hasStyleRef, view);
  const beard = changesBeard(spec);
  const mohawk = spec.topStyle === "mohawk-strip";
  const guard = spec.sides === "skin-zero-hard" ? "" : spec.sidesGuardMm > 0 ? `. The shortest part is about ${spec.sidesGuardMm} mm of hair, not bare skin` : ". The shortest part is bare skin";
  // Short and concrete: long rule lists made the small edit model repaint the hair in a glossy, bleached way.
  const cut = mohawk
    ? `Mohawk: both sides of the head shaved to the skin with a hard step and no fade, one strip of hair about ${spec.stripWidthCm || 6} cm wide along the middle of the head from the forehead to the nape, about ${spec.topLengthCm} cm long, ${spec.topLengthCm >= 4 ? "brushed up and slightly back" : "standing short"}.`
    : spec.sides === "same-as-top"
      ? `Buzz cut: the whole head clipped to one even length of about ${Math.max(1, Math.round(spec.topLengthCm * 10))} mm, short stubble with the scalp slightly visible.`
      : `Sides and back: ${SIDES[spec.sides]}${guard}. Top: about ${spec.topLengthCm} cm long, ${TOP[spec.topStyle]}.`;
  const fringe = spec.topStyle === "crop-fringe" || spec.topStyle === "textured";
  return [
    `Change only the haircut${beard ? " and the facial hair" : ""} in this photo (${view ?? VIEW[angle]}).`,
    cut,
    spec.lineUp ? "Crisp line-up at the hairline and around the ears." : "",
    fringe ? "" : "No hair falls on the forehead: the forehead is fully bare skin up to the hairline.",
    beard ? `Facial hair: ${beardText(spec.beard!)}, real skin with pores where it is shaved, no new moles or marks.` : "",
    spec.notes ? `Barber notes: ${spec.notes}` : "",
    hasStyleRef ? "The second image shows the same person with this finished haircut from another angle: match its lengths and lines, keep the pose and framing of the first image." : "",
    `Keep the person's own natural hair color, the same shade as in the photo, matte, not lighter, not blonde, not bleached, not dyed.${profile?.promptNotes ? ` Real hair: ${profile.promptNotes}` : ""}`,
    `Keep the face, ${beard ? "" : "beard, "}ears, moles, skin, clothes, lighting, background and framing unchanged. Realistic unedited phone photo.`,
  ]
    .filter(Boolean)
    .join(" ");
}
