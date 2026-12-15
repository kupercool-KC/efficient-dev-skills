import type { Angle, HaircutSpec, HairProfile } from "./types";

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
  return [
    `Edit this photo (${VIEW[angle]}) of a real person. Change ONLY the hair on the head to this haircut:`,
    `- Sides: ${SIDES[spec.sides]}${sidesGuard}.`,
    `- Top: about ${spec.topLengthCm} cm long, ${TOP[spec.topStyle]}${strip}.`,
    `- Back and neckline: ${spec.back.replace(/-/g, " ")}.`,
    spec.lineUp ? "- Crisp line-up at the hairline and around the ears." : "- Natural hairline, no line-up.",
    spec.notes ? `- Barber notes: ${spec.notes}` : "",
    profile?.promptNotes ? `- The client's real hair (keep its color and texture): ${profile.promptNotes}` : "",
    "",
    "Strict rules:",
    "- Keep the face, eyes, eyebrows, nose, mouth, ears, skin, beard, moles, earrings, expression, head shape and head position exactly as in the photo.",
    "- Keep the same camera angle, framing, crop, image size, lighting, background and clothing.",
    "- Hair can only be removed where the haircut is shorter; never cover or alter the face.",
    "- Photorealistic, natural hair texture and color matching the original hair. No retouching, no beautifying.",
  ]
    .filter(Boolean)
    .join("\n");
}
