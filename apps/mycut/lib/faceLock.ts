"use client";
import type { FaceLandmarker as FL, ImageSegmenter as IS, NormalizedLandmark } from "@mediapipe/tasks-vision";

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
const ALIGN = [33, 133, 362, 263, 1, 2, 61, 291, 152, 234, 454, 168, 6, 197, 58, 288];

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

let segmenter: Promise<IS> | null = null;
function getSegmenter() {
  if (!segmenter) {
    segmenter = (async () => {
      const { ImageSegmenter, FilesetResolver } = await import("@mediapipe/tasks-vision");
      const fileset = await FilesetResolver.forVisionTasks(WASM);
      return ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: "/mediapipe/hair_segmenter.tflite" },
        runningMode: "IMAGE",
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      });
    })();
  }
  return segmenter;
}

/** How sure the segmenter is that each pixel is head hair (0..1), at the canvas size. */
async function hairMask(c: HTMLCanvasElement): Promise<Float32Array | null> {
  const seg = await getSegmenter();
  const res = seg.segment(c);
  const m = res.confidenceMasks?.[1]; // class 1 = hair
  if (!m) return null;
  const src = m.getAsFloat32Array();
  const out = new Float32Array(c.width * c.height);
  const mw = m.width, mh = m.height;
  for (let y = 0; y < c.height; y++) {
    const sy = Math.min(mh - 1, Math.floor((y * mh) / c.height)) * mw;
    for (let x = 0; x < c.width; x++) out[y * c.width + x] = src[sy + Math.min(mw - 1, Math.floor((x * mw) / c.width))];
  }
  res.close();
  return out;
}

/**
 * Hair colour guard: the edit model tends to repaint hair lighter or more golden than it is.
 * Measure the hair colour in the ORIGINAL photo and in the result, then move the result's hair back
 * to the original tint (full correction) and most of the way back in brightness. Runs in the browser.
 */
export async function keepHairColor(orig: HTMLCanvasElement, result: HTMLCanvasElement): Promise<boolean> {
  try {
    const mo = await hairMask(orig);
    const mr = await hairMask(result);
    if (!mo || !mr) return false;
    const W = result.width, H = result.height;
    const od = orig.getContext("2d")!.getImageData(0, 0, orig.width, orig.height).data;
    const rctx = result.getContext("2d")!;
    const img = rctx.getImageData(0, 0, W, H);
    const rd = img.data;
    // Measured on the darker 60% of the hair pixels only: that is the hair itself, without scalp that
    // shines through a fade or sun glare, which would hide a real colour change in the average.
    const stats = (d: Uint8ClampedArray, m: Float32Array) => {
      const hist = new Uint32Array(256);
      let total = 0;
      for (let i = 0; i < m.length; i++) {
        if (m[i] < 0.6) continue;
        hist[Math.round(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2])]++;
        total++;
      }
      if (!total) return null;
      let cut = 0, acc = 0;
      while (cut < 255 && acc + hist[cut] < total * 0.6) acc += hist[cut++];
      let y = 0, cb = 0, cr = 0, n = 0;
      for (let i = 0; i < m.length; i++) {
        if (m[i] < 0.6) continue;
        const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
        const l = 0.299 * r + 0.587 * g + 0.114 * b;
        if (l > cut) continue;
        y += l;
        cb += -0.169 * r - 0.331 * g + 0.5 * b;
        cr += 0.5 * r - 0.419 * g - 0.081 * b;
        n++;
      }
      return n ? { y: y / n, cb: cb / n, cr: cr / n, n: total } : null;
    };
    const so = stats(od, mo), sr = stats(rd, mr);
    // Too little hair on either side (shaved head, back of a cap): nothing reliable to copy.
    if (!so || !sr || so.n < mo.length * 0.004 || sr.n < mr.length * 0.002) return false;
    const dcb = so.cb - sr.cb, dcr = so.cr - sr.cr;
    // Short clipped hair shows scalp and is naturally a bit lighter, so brightness is pulled back only partly.
    const gain = 1 + 0.7 * (Math.min(1.7, Math.max(0.55, so.y / Math.max(1, sr.y))) - 1);
    if (Math.abs(dcb) < 1.5 && Math.abs(dcr) < 1.5 && Math.abs(gain - 1) < 0.03) return false;
    for (let i = 0; i < mr.length; i++) {
      const w = Math.min(1, Math.max(0, (mr[i] - 0.25) / 0.5));
      if (!w) continue;
      const r = rd[i * 4], g = rd[i * 4 + 1], b = rd[i * 4 + 2];
      const y = (0.299 * r + 0.587 * g + 0.114 * b) * (1 + (gain - 1) * w);
      const cb = -0.169 * r - 0.331 * g + 0.5 * b + dcb * w;
      const cr = 0.5 * r - 0.419 * g - 0.081 * b + dcr * w;
      rd[i * 4] = y + 1.402 * cr;
      rd[i * 4 + 1] = y - 0.344 * cb - 0.714 * cr;
      rd[i * 4 + 2] = y + 1.772 * cb;
    }
    rctx.putImageData(img, 0, 0);
    return true;
  } catch {
    return false;
  }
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
export async function lockFace(original: Blob, generated: Blob, opts: { beardChanged?: boolean; tight?: boolean; keepHairline?: boolean; keepColor?: boolean } = {}): Promise<{ blob: Blob; locked: boolean; reframed?: boolean }> {
  const orig = await blobToCanvas(original);
  const W = orig.width;
  const H = orig.height;
  const genRaw = await blobToCanvas(generated, 2048);

  // 1. Put the generated image into the original's frame.
  const gen = canvasOf(W, H);
  gen.getContext("2d")!.drawImage(genRaw, 0, 0, W, H);

  const o = await detect(orig).catch(() => null);
  if (!o) {
    if (opts.keepColor) await keepHairColor(orig, gen);
    return { blob: await canvasToBlob(gen), locked: false };
  }

  const g = await detect(gen).catch(() => null);
  const base = canvasOf(W, H);
  const bctx = base.getContext("2d")!;
  if (g) {
    // Least-squares similarity transform over many stable face points (eyes, nose, mouth, jaw).
    // Two eye corners alone gave a wrong scale on squinting eyes, so the result looked zoomed in.
    const n = ALIGN.length;
    let gx = 0, gy = 0, ox = 0, oy = 0;
    for (const i of ALIGN) { gx += g[i].x; gy += g[i].y; ox += o[i].x; oy += o[i].y; }
    gx /= n; gy /= n; ox /= n; oy /= n;
    let sa = 0, sb = 0, sg = 0;
    for (const i of ALIGN) {
      const ax = g[i].x - gx, ay = g[i].y - gy, bx = o[i].x - ox, by = o[i].y - oy;
      sa += ax * bx + ay * by;
      sb += ax * by - ay * bx;
      sg += ax * ax + ay * ay;
    }
    const scale = Math.hypot(sa, sb) / sg;
    const rot = Math.atan2(sb, sa);
    const o1 = { x: ox, y: oy }, g1 = { x: gx, y: gy };
    // The model sometimes returns a different picture (zoomed, turned, another pose) instead of an edit.
    // Fitting that into the frame would leave a tilted patch, so report it and let the caller ask again.
    const shift = Math.hypot(ox - gx, oy - gy) / Math.max(W, H);
    if (scale < 0.87 || scale > 1.15 || Math.abs(rot) > 0.14 || shift > 0.1) return { blob: await canvasToBlob(gen), locked: false, reframed: true };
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

  // 1b. Hair colour back to the client's own, before the original face goes on top.
  if (opts.keepColor) await keepHairColor(orig, base);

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

  // 2b. Hair that fell on the forehead in the original (a fringe) must not be pasted back with the face:
  //     in the band above the eyebrows, cut out of the mask every pixel that is not forehead-coloured skin.
  if (opts.keepHairline) {
    const fx0 = Math.max(0, Math.floor(cx - faceW * 0.5)), fx1 = Math.min(W, Math.ceil(cx + faceW * 0.5));
    const fy0 = Math.max(0, Math.floor(cutY - feather * 3)), fy1 = Math.min(H, Math.ceil(browY - faceH * 0.035));
    const fw = fx1 - fx0, fh = fy1 - fy0;
    if (fw > 8 && fh > 4) {
      const octx = orig.getContext("2d")!;
      const d = octx.getImageData(fx0, fy0, fw, fh).data;
      // Skin reference: the brightest 40% of the band (strands and shadows are darker than lit skin).
      const lum: number[] = [];
      for (let i = 0; i < d.length; i += 16) lum.push(d[i] + d[i + 1] + d[i + 2]);
      lum.sort((a, b) => a - b);
      const thr = lum[Math.floor(lum.length * 0.6)];
      let r = 0, gg = 0, b = 0, c = 0;
      for (let i = 0; i < d.length; i += 4) {
        const l = d[i] + d[i + 1] + d[i + 2];
        if (l >= thr) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; c++; }
      }
      if (c) {
        r /= c; gg /= c; b /= c;
        const sl = r + gg + b;
        const hole = canvasOf(fw, fh);
        const hctx = hole.getContext("2d")!;
        const hd = hctx.createImageData(fw, fh);
        let hairPx = 0;
        for (let i = 0; i < d.length; i += 4) {
          const l = d[i] + d[i + 1] + d[i + 2];
          const dr = d[i] / l - r / sl;
          if (l < sl * 0.8 || dr > 0.03) { hd.data[i + 3] = 255; hairPx++; }
        }
        // Only when a real part of the forehead is covered (a fringe), not for a few wrinkles.
        if (hairPx > (d.length / 4) * 0.06) {
          hctx.putImageData(hd, 0, 0);
          m.filter = `blur(${Math.max(2, feather)}px)`;
          m.globalCompositeOperation = "destination-out";
          // Draw twice so the blurred hole stays solid over thin strands.
          m.drawImage(hole, fx0, fy0);
          m.drawImage(hole, fx0, fy0);
          m.globalCompositeOperation = "source-over";
        }
      }
    }
  }

  // 3. Original face through the mask, on top of the aligned result.
  const face = canvasOf(W, H);
  const f = face.getContext("2d")!;
  f.drawImage(orig, 0, 0);
  f.globalCompositeOperation = "destination-in";
  f.drawImage(mask, 0, 0);
  bctx.drawImage(face, 0, 0);

  return { blob: await canvasToBlob(base), locked: true };
}
