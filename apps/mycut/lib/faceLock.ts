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

export type Regions = { hair: Float32Array; face: Float32Array; still: Float32Array };
/**
 * The region map of one picture, at the canvas size, each value 0..1:
 * hair = head hair, face = face skin (the beard counts as face), still = background and clothes.
 */
async function regions(c: HTMLCanvasElement): Promise<Regions | null> {
  const seg = await getSegmenter();
  const res = seg.segment(c);
  const ms = res.confidenceMasks;
  if (!ms || ms.length < 5) return null;
  const mw = ms[0].width, mh = ms[0].height;
  const [bg, hairS, , faceS, clothes] = ms.map((m) => m.getAsFloat32Array());
  const n = c.width * c.height;
  const out: Regions = { hair: new Float32Array(n), face: new Float32Array(n), still: new Float32Array(n) };
  for (let y = 0; y < c.height; y++) {
    const sy = Math.min(mh - 1, Math.floor((y * mh) / c.height)) * mw;
    for (let x = 0; x < c.width; x++) {
      const k = sy + Math.min(mw - 1, Math.floor((x * mw) / c.width));
      const i = y * c.width + x;
      out.hair[i] = hairS[k];
      out.face[i] = faceS[k];
      out.still[i] = bg[k] + clothes[k];
    }
  }
  res.close();
  return out;
}
const hairMask = async (c: HTMLCanvasElement) => (await regions(c))?.hair ?? null;

/**
 * Hair colour guard: the edit model tends to repaint hair lighter or more golden than it is.
 * Measure the hair colour in the ORIGINAL photo and in the result, then move the result's hair back
 * to the original tint (full correction) and most of the way back in brightness. Runs in the browser.
 */
export async function keepHairColor(orig: HTMLCanvasElement, result: HTMLCanvasElement, known?: { orig?: Float32Array; result?: Float32Array }): Promise<boolean> {
  try {
    const mo = known?.orig ?? (await hairMask(orig));
    const mr = known?.result ?? (await hairMask(result));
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

/** Small grey copy of a canvas, for fast comparing. */
function grey(c: HTMLCanvasElement, w: number): { d: Float32Array; w: number; h: number } {
  const h = Math.round((c.height / c.width) * w);
  const t = canvasOf(w, h);
  const x = t.getContext("2d")!;
  x.drawImage(c, 0, 0, w, h);
  const p = x.getImageData(0, 0, w, h).data;
  const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = 0.299 * p[i * 4] + 0.587 * p[i * 4 + 1] + 0.114 * p[i * 4 + 2];
  return { d, w, h };
}
const shrink = (m: Float32Array, W: number, H: number, w: number, h: number) => {
  const o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + x] = m[Math.floor((y * H) / h) * W + Math.floor((x * W) / w)];
  return o;
};

type Fit = { scale: number; rot: number; ox: number; oy: number; gx: number; gy: number };

/**
 * Where does the generated picture sit relative to the original? Compared on what must not have changed
 * (background and clothes in both pictures). Returns null when no placement makes the two agree,
 * which means the model returned a different picture and not an edit of this one.
 */
function fitBackground(orig: HTMLCanvasElement, gen: HTMLCanvasElement, ro: Regions, rg: Regions): Fit | null {
  const W = orig.width, H = orig.height;
  const pass = (w: number, scales: number[], c0: { s: number; dx: number; dy: number }, reach: number, stride: number) => {
    const a = grey(orig, w), b = grey(gen, w);
    const sa = shrink(ro.still, W, H, a.w, a.h), sb = shrink(rg.still, W, H, a.w, a.h);
    let best = { s: c0.s, dx: c0.dx, dy: c0.dy, err: Infinity, n: 0 };
    const cx = a.w / 2, cy = a.h / 2;
    for (const s of scales) for (let dy = c0.dy - reach; dy <= c0.dy + reach; dy++) for (let dx = c0.dx - reach; dx <= c0.dx + reach; dx++) {
      let err = 0, n = 0;
      for (let y = 0; y < a.h; y += stride) for (let x = 0; x < a.w; x += stride) {
        const i = y * a.w + x;
        if (sa[i] < 0.7) continue;
        // The original pixel (x, y) shows what the generated picture shows at (u, v).
        const u = Math.round(cx + (x - cx - dx) / s), v = Math.round(cy + (y - cy - dy) / s);
        if (u < 0 || v < 0 || u >= a.w || v >= a.h) continue;
        const j = v * a.w + u;
        if (sb[j] < 0.7) continue;
        err += Math.abs(a.d[i] - b.d[j]);
        n++;
      }
      if (n < (a.w * a.h) / (stride * stride) * 0.08) continue;
      // A tiny preference for "not moved", so a plain wall does not send the picture wandering.
      const e = err / n + (Math.abs(dx - 0) + Math.abs(dy - 0)) * (0.02 * 96 / w) + Math.abs(s - 1) * 4;
      if (e < best.err) best = { s, dx, dy, err: e, n };
    }
    return best;
  };
  const coarse = pass(96, [0.9, 0.92, 0.94, 0.96, 0.98, 1, 1.02, 1.04, 1.06, 1.08, 1.1], { s: 1, dx: 0, dy: 0 }, 9, 1);
  if (!isFinite(coarse.err)) return { scale: 1, rot: 0, ox: 0, oy: 0, gx: 0, gy: 0 }; // nothing to compare on (close-up): trust the frame
  if (coarse.err > 30 || Math.abs(coarse.dx) >= 9 || Math.abs(coarse.dy) >= 9) return null;
  const fine = pass(384, [coarse.s - 0.01, coarse.s - 0.005, coarse.s, coarse.s + 0.005, coarse.s + 0.01], { s: coarse.s, dx: coarse.dx * 4, dy: coarse.dy * 4 }, 4, 3);
  const k = W / 384;
  const f = isFinite(fine.err) ? fine : { ...coarse, dx: coarse.dx * 4, dy: coarse.dy * 4 };
  return { scale: f.s, rot: 0, ox: W / 2 + f.dx * k, oy: H / 2 + f.dy * k, gx: W / 2, gy: H / 2 };
}

/** The same question answered from the face itself, when both pictures show one from the front. */
function fitFace(o: Pt[], g: Pt[], W: number, H: number): Fit | null {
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
  const scale = Math.hypot(sa, sb) / sg, rot = Math.atan2(sb, sa);
  const shift = Math.hypot(ox - gx, oy - gy) / Math.max(W, H);
  if (scale < 0.87 || scale > 1.15 || Math.abs(rot) > 0.14 || shift > 0.1) return null;
  return { scale, rot, ox, oy, gx, gy };
}

/** Paint a 0..1 map as the alpha of a white canvas. */
function alphaCanvas(m: Float32Array, W: number, H: number) {
  const c = canvasOf(W, H);
  const x = c.getContext("2d")!;
  const id = x.createImageData(W, H);
  for (let i = 0; i < m.length; i++) { id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = 255; id.data[i * 4 + 3] = m[i] * 255; }
  x.putImageData(id, 0, 0);
  return c;
}

/**
 * Builds the picture the client sees from the ORIGINAL photo, taking from the generated picture only what
 * was asked to change: the head hair, and the beard when the beard was changed. Everything else (face, skin
 * marks, ears, clothes, background) stays the original pixels, so it cannot drift whatever the model draws.
 *
 * Steps: region map of both pictures, place the generated one exactly over the original, check that it
 * really is an edit of this photo, pull its hair colour back to the client's own, then copy the allowed area.
 *
 * reframed=true: the model returned a different picture (other zoom, pose or person). Nothing is kept.
 * locked=false: the regions could not be read. The caller must not show that picture: its face is not guaranteed.
 */
export async function lockFace(original: Blob, generated: Blob, opts: { beardChanged?: boolean; tight?: boolean; keepHairline?: boolean; keepColor?: boolean } = {}): Promise<{ blob: Blob; locked: boolean; reframed?: boolean }> {
  const orig = await blobToCanvas(original);
  const W = orig.width, H = orig.height;
  const genRaw = await blobToCanvas(generated, 2048);
  const gen = canvasOf(W, H);
  gen.getContext("2d")!.drawImage(genRaw, 0, 0, W, H);

  const ro = await regions(orig).catch(() => null);
  const rg0 = await regions(gen).catch(() => null);
  if (!ro || !rg0) return { blob: await canvasToBlob(gen), locked: false };

  // 1. Placement. From the face when both show one, otherwise from the unchanged surroundings.
  const o = await detect(orig).catch(() => null);
  const g = o ? await detect(gen).catch(() => null) : null;
  const fit = o && g ? fitFace(o, g, W, H) : fitBackground(orig, gen, ro, rg0);
  if (!fit) return { blob: await canvasToBlob(gen), locked: false, reframed: true };
  const base = canvasOf(W, H);
  const bctx = base.getContext("2d")!;
  bctx.drawImage(orig, 0, 0);
  bctx.save();
  bctx.translate(fit.ox, fit.oy);
  bctx.rotate(fit.rot);
  bctx.scale(fit.scale, fit.scale);
  bctx.translate(-fit.gx, -fit.gy);
  bctx.drawImage(gen, 0, 0);
  bctx.restore();
  const moved = Math.abs(fit.scale - 1) > 0.004 || Math.abs(fit.rot) > 0.004 || Math.hypot(fit.ox - fit.gx, fit.oy - fit.gy) > 1.5;
  const rg = moved ? (await regions(base).catch(() => null)) ?? rg0 : rg0;

  // 2. Hair colour back to the client's own.
  if (opts.keepColor) await keepHairColor(orig, base, { orig: ro.hair, result: rg.hair });

  // 3. The area that may change.
  const n = W * H;
  const zone = new Float32Array(n);
  // Face box of the original, for the beard area and for "is there any head here".
  // Counted per row, and a row counts only when a real stretch of it is face: one stray pixel in the sky must not move the box.
  let fTop = H, fBot = 0;
  for (let y = 0; y < H; y += 2) {
    let c = 0;
    for (let x = 0; x < W; x += 2) if (ro.face[y * W + x] > 0.6) c++;
    if (c > W * 0.02) { if (y < fTop) fTop = y; if (y > fBot) fBot = y; }
  }
  const beardFrom = o ? o[NOSE_BASE].y : fTop + (fBot - fTop) * 0.64;
  for (let i = 0; i < n; i++) {
    // Hair that was there (it may get shorter or go) and hair that is there now.
    let z = Math.max(ro.hair[i], opts.keepHairline ? rg.hair[i] * (1 - ro.face[i]) : rg.hair[i]);
    // keepHairline: new hair is not accepted on skin that was bare face in the original, so the hairline cannot come down.
    if (opts.beardChanged && (i / W) > beardFrom) z = Math.max(z, ro.face[i]); // only where the original has face: the ear and neck of the new picture are never copied
    zone[i] = z > 0.35 ? 1 : 0;
  }
  // Thin strands that fall on the forehead are too fine for the region map: it calls them skin, so they would
  // stay in the picture after the hair was cut. On the forehead (front photos), a pixel that is clearly darker in
  // the original than in the new picture, where the new picture shows bare skin, is such a strand: let it change.
  if (o && opts.keepHairline) {
    const browY = Math.min(...BROWS.map((i) => o[i].y));
    const faceH = o[CHIN].y - browY;
    const y0 = Math.max(0, Math.round(browY - faceH * 0.75)), y1 = Math.round(browY - faceH * 0.04);
    const x0 = Math.max(0, Math.round(o[234].x)), x1 = Math.min(W - 1, Math.round(o[454].x));
    if (y1 > y0 && x1 > x0) {
      const od = orig.getContext("2d")!.getImageData(x0, y0, x1 - x0, y1 - y0).data;
      const gd = bctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
      const w = x1 - x0, h = y1 - y0;
      const diff = new Float32Array(w * h);
      const skin: number[] = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const k = y * w + x, i = (y + y0) * W + x + x0;
        diff[k] = (0.299 * gd[k * 4] + 0.587 * gd[k * 4 + 1] + 0.114 * gd[k * 4 + 2]) - (0.299 * od[k * 4] + 0.587 * od[k * 4 + 1] + 0.114 * od[k * 4 + 2]);
        if (ro.face[i] > 0.6 && rg.face[i] > 0.6 && (x + y) % 3 === 0) skin.push(diff[k]);
      }
      if (skin.length > 50) {
        // The usual difference between the two pictures on plain skin (overall lighting), taken out first.
        skin.sort((p, q) => p - q);
        const usual = skin[skin.length >> 1];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const k = y * w + x, i = (y + y0) * W + x + x0;
          if (diff[k] - usual > 13 && rg.hair[i] < 0.35 && rg.face[i] > 0.4 && ro.face[i] + ro.hair[i] > 0.4) zone[i] = 1;
        }
      }
    }
  }
  const soft = canvasOf(W, H);
  const sctx = soft.getContext("2d")!;
  const feather = Math.max(2, W * (opts.tight ? 0.006 : 0.01));
  sctx.filter = `blur(${feather}px)`;
  const za = alphaCanvas(zone, W, H);
  // Drawn three times: the blurred edge adds up, which widens the area a little and keeps its inside solid.
  for (let k = 0; k < 3; k++) sctx.drawImage(za, 0, 0);
  sctx.filter = "none";

  // 4. The inner face is never taken from the generated picture: eyes, nose, mouth, and the cheeks down to
  //    the nose when the beard changes (the whole face otherwise).
  if (o) {
    const browY = Math.min(...BROWS.map((i) => o[i].y));
    const faceH = o[CHIN].y - browY;
    const topY = browY - faceH * 0.03;
    const lowY = opts.beardChanged ? o[NOSE_BASE].y - faceH * 0.02 : Infinity;
    const cx = OVAL.reduce((s, i) => s + o[i].x, 0) / OVAL.length;
    const cy = OVAL.reduce((s, i) => s + o[i].y, 0) / OVAL.length;
    const keep = canvasOf(W, H);
    const k = keep.getContext("2d")!;
    k.filter = `blur(${feather}px)`;
    k.beginPath();
    OVAL.forEach((i, j) => {
      const p = { x: cx + (o[i].x - cx) * 0.9, y: Math.min(lowY, Math.max(topY, cy + (o[i].y - cy) * 0.94)) };
      if (j === 0) k.moveTo(p.x, p.y);
      else k.lineTo(p.x, p.y);
    });
    k.closePath();
    k.fillStyle = "#fff";
    k.fill();
    // Only where the original shows face and no hair (a fringe over the eyes still has to be able to go).
    const kd = k.getImageData(0, 0, W, H);
    for (let i = 0; i < n; i++) kd.data[i * 4 + 3] *= Math.max(0, 1 - ro.hair[i] * 1.5);
    k.putImageData(kd, 0, 0);
    sctx.globalCompositeOperation = "destination-out";
    sctx.drawImage(keep, 0, 0);
    sctx.globalCompositeOperation = "source-over";
  }

  // 5. Original everywhere, the generated picture only through the allowed area.
  const patch = canvasOf(W, H);
  const pctx = patch.getContext("2d")!;
  pctx.drawImage(base, 0, 0);
  pctx.globalCompositeOperation = "destination-in";
  pctx.drawImage(soft, 0, 0);
  const out = canvasOf(W, H);
  const octx = out.getContext("2d")!;
  octx.drawImage(orig, 0, 0);
  octx.drawImage(patch, 0, 0);
  return { blob: await canvasToBlob(out), locked: true };
}

/** Does this photo show the face from the front? null when no face is found (a side or back photo, or a poor one). */
export async function facesFront(blob: Blob): Promise<boolean | null> {
  try {
    const f = await detect(await blobToCanvas(blob, 768));
    if (!f) return null;
    const t = (f[1].x - f[234].x) / (f[454].x - f[234].x); // where the nose tip sits between the two cheeks
    return Math.abs(t - 0.5) < 0.2;
  } catch {
    return null;
  }
}

/** How far the face is from looking straight at the camera: 0 = straight. null when no face is found. */
export async function frontScore(blob: Blob): Promise<number | null> {
  try {
    const f = await detect(await blobToCanvas(blob, 512));
    if (!f) return null;
    return Math.abs((f[1].x - f[234].x) / (f[454].x - f[234].x) - 0.5);
  } catch {
    return null;
  }
}
