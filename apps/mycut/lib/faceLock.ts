"use client";
import type { FaceLandmarker as FL, NormalizedLandmark } from "@mediapipe/tasks-vision";

// Face lock: after the model edits the hair, paste the client's ORIGINAL face back, pixel for pixel.
// Runs fully in the browser (MediaPipe, free).

const WASM = "/mediapipe";
const MODEL = "/mediapipe/face_landmarker.task";

// Face-oval landmark indices of the MediaPipe face mesh, in order around the face.
const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149,
  150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const BROWS = [70, 63, 105, 66, 107, 336, 296, 334, 293, 300];
const L_EYE = 33;
const R_EYE = 263;
const CHIN = 152;
const NOSE_BASE = 2; // just under the nose

let landmarker: Promise<FL> | null = null;
function getLandmarker() {
  if (!landmarker) {
    landmarker = (async () => {
      const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
      const fileset = await FilesetResolver.forVisionTasks(WASM);
      return FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL },
        runningMode: "IMAGE",
        numFaces: 1,
      });
    })();
  }
  return landmarker;
}

type Pt = { x: number; y: number };
const px = (l: NormalizedLandmark, w: number, h: number): Pt => ({ x: l.x * w, y: l.y * h });

async function detect(canvas: HTMLCanvasElement): Promise<Pt[] | null> {
  const lm = await getLandmarker();
  const res = lm.detect(canvas);
  const face = res.faceLandmarks?.[0];
  return face ? face.map((l) => px(l, canvas.width, canvas.height)) : null;
}

function canvasOf(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

export async function blobToCanvas(blob: Blob, maxSide = 1536): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
  const s = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = canvasOf(Math.round(bmp.width * s), Math.round(bmp.height * s));
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

export const canvasToBlob = (c: HTMLCanvasElement) =>
  new Promise<Blob>((res) => c.toBlob((b) => res(b!), "image/jpeg", 0.92));

/** Is there a detectable face? Used to give the barber instant feedback on a photo. */
export async function hasFace(blob: Blob) {
  try {
    return (await detect(await blobToCanvas(blob, 768))) !== null;
  } catch {
    return false;
  }
}

/**
 * Align the generated image to the original (by the eyes), then paste the original face region over it.
 * When the beard was changed on purpose, only the upper face (eyes, nose, upper cheeks) is pasted back,
 * so the new beard is not overwritten by the old one.
 * tight: a narrower oval, for long hair that falls beside the cheeks.
 * Returns locked=false when no face can be found (e.g. back of the head), in which case the generated
 * image is returned as is, resized to the original frame.
 */
export async function lockFace(original: Blob, generated: Blob, opts: { beardChanged?: boolean; tight?: boolean; keepHairline?: boolean } = {}): Promise<{ blob: Blob; locked: boolean }> {
  const orig = await blobToCanvas(original);
  const W = orig.width;
  const H = orig.height;
  const genRaw = await blobToCanvas(generated, 2048);

  // 1. Put the generated image into the original's frame.
  const gen = canvasOf(W, H);
  gen.getContext("2d")!.drawImage(genRaw, 0, 0, W, H);

  const o = await detect(orig).catch(() => null);
  if (!o) return { blob: await canvasToBlob(gen), locked: false };

  const g = await detect(gen).catch(() => null);
  const base = canvasOf(W, H);
  const bctx = base.getContext("2d")!;
  if (g) {
    // Similarity transform mapping generated eye line onto the original eye line.
    const [o1, o2, g1, g2] = [o[L_EYE], o[R_EYE], g[L_EYE], g[R_EYE]];
    const od = Math.hypot(o2.x - o1.x, o2.y - o1.y);
    const gd = Math.hypot(g2.x - g1.x, g2.y - g1.y);
    const scale = od / gd;
    const rot = Math.atan2(o2.y - o1.y, o2.x - o1.x) - Math.atan2(g2.y - g1.y, g2.x - g1.x);
    bctx.fillStyle = "#000";
    bctx.fillRect(0, 0, W, H);
    bctx.drawImage(orig, 0, 0); // fallback pixels at the edges after the transform
    bctx.save();
    bctx.translate(o1.x, o1.y);
    bctx.rotate(rot);
    bctx.scale(scale, scale);
    bctx.translate(-g1.x, -g1.y);
    bctx.drawImage(gen, 0, 0);
    bctx.restore();
  } else {
    bctx.drawImage(gen, 0, 0);
  }

  // 2. Mask: the face oval, cut a little above the eyebrows so the new hairline stays the model's.
  const browY = Math.min(...BROWS.map((i) => o[i].y));
  const faceH = o[CHIN].y - browY;
  const cutY = browY - faceH * 0.12;
  const lowY = opts.beardChanged ? o[NOSE_BASE].y - faceH * 0.02 : Infinity;
  const cx = OVAL.reduce((s, i) => s + o[i].x, 0) / OVAL.length;
  const cy = OVAL.reduce((s, i) => s + o[i].y, 0) / OVAL.length;
  const faceW = Math.max(...OVAL.map((i) => o[i].x)) - Math.min(...OVAL.map((i) => o[i].x));
  const feather = Math.max(2, faceW * 0.025);

  const mask = canvasOf(W, H);
  const m = mask.getContext("2d")!;
  m.filter = `blur(${feather}px)`;
  m.beginPath();
  OVAL.forEach((i, k) => {
    const p = { x: cx + (o[i].x - cx) * (opts.tight ? 0.9 : 1.02), y: Math.min(lowY, Math.max(cutY, cy + (o[i].y - cy) * 1.04)) };
    if (k === 0) m.moveTo(p.x, p.y);
    else m.lineTo(p.x, p.y);
  });
  m.closePath();
  m.fillStyle = "#fff";
  m.fill();

  // 3. Original face through the mask, on top of the aligned result.
  const face = canvasOf(W, H);
  const f = face.getContext("2d")!;
  f.drawImage(orig, 0, 0);
  f.globalCompositeOperation = "destination-in";
  f.drawImage(mask, 0, 0);
  bctx.drawImage(face, 0, 0);

  // 4. Hairline guard: where the original shows bare forehead skin and the result painted something darker
  //    over it (an invented, lower hairline), put the original skin back.
  if (opts.keepHairline) {
    const x0 = Math.max(0, Math.floor(cx - faceW * 0.55));
    const x1 = Math.min(W, Math.ceil(cx + faceW * 0.55));
    const y0 = Math.max(0, Math.floor(o[10].y - faceH * 0.5));
    const y1 = Math.min(H, Math.ceil(cutY + feather * 2));
    const bw = x1 - x0;
    const bh = y1 - y0;
    if (bw > 8 && bh > 8) {
      const octx = orig.getContext("2d")!;
      const od = octx.getImageData(x0, y0, bw, bh).data;
      const bd = bctx.getImageData(x0, y0, bw, bh).data;
      // Forehead skin sample: a small patch between the eyebrows and the top of the face mesh.
      const sy = Math.round((browY * 0.6 + o[10].y * 0.4));
      const sp = octx.getImageData(Math.round(cx - faceW * 0.08), Math.max(0, sy - 3), Math.max(2, Math.round(faceW * 0.16)), 6).data;
      let sr = 0, sg = 0, sb = 0;
      for (let i = 0; i < sp.length; i += 4) { sr += sp[i]; sg += sp[i + 1]; sb += sp[i + 2]; }
      const n = sp.length / 4;
      sr /= n; sg /= n; sb /= n;
      const sl = sr + sg + sb;
      const guard = canvasOf(bw, bh);
      const gctx = guard.getContext("2d")!;
      const gd = gctx.createImageData(bw, bh);
      for (let i = 0; i < od.length; i += 4) {
        const l = od[i] + od[i + 1] + od[i + 2];
        if (l < sl * 0.62) continue; // the original is not bright enough to be forehead skin
        // Same tint as the forehead sample (compare colour ratios, so sun and shadow do not matter much).
        const dr = od[i] / l - sr / sl, dg = od[i + 1] / l - sg / sl;
        if (Math.abs(dr) > 0.045 || Math.abs(dg) > 0.035) continue;
        const rl = bd[i] + bd[i + 1] + bd[i + 2];
        if (rl < l * 0.84) gd.data[i] = gd.data[i + 1] = gd.data[i + 2] = gd.data[i + 3] = 255;
      }
      gctx.putImageData(gd, 0, 0);
      const soft = canvasOf(W, H);
      const sctx = soft.getContext("2d")!;
      sctx.filter = `blur(${Math.max(1.5, feather * 0.6)}px)`;
      sctx.drawImage(guard, x0, y0);
      const skin = canvasOf(W, H);
      const kctx = skin.getContext("2d")!;
      kctx.drawImage(orig, 0, 0);
      kctx.globalCompositeOperation = "destination-in";
      kctx.drawImage(soft, 0, 0);
      bctx.drawImage(skin, 0, 0);
    }
  }

  return { blob: await canvasToBlob(base), locked: true };
}
