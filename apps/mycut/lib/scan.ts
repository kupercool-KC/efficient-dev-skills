"use client";
// The head scan: one slow full turn of the client, kept as a ring of still frames.
// Frame 0 looks at the camera; the ring is what the 360 view turns through.

export const SCAN_FRAMES = 24;
export const SCAN_SECONDS = 12;
/** The frames that get the haircut: 8 stops around the head, evenly spaced. */
export const keysOf = (n: number) => Array.from({ length: 8 }, (_, i) => Math.round((i * n) / 8) % n);

const VIEWS = ["front view", "three-quarter front view", "side profile view", "three-quarter view from behind", "view from behind", "three-quarter view from behind", "side profile view", "three-quarter front view"];
/** Words for the camera direction of frame k out of n. The side is not named: the turn can go either way. */
export const viewOf = (k: number, n: number) => VIEWS[Math.round((k / n) * 8) % 8];

/** One still from a playing or paused video, as a portrait-or-landscape JPEG no larger than max on its long side. */
export function grab(video: HTMLVideoElement, max = 1024): Promise<Blob> {
  const s = Math.min(1, max / Math.max(video.videoWidth, video.videoHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(video.videoWidth * s);
  c.height = Math.round(video.videoHeight * s);
  c.getContext("2d")!.drawImage(video, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("frame"))), "image/jpeg", 0.88));
}

/** Evenly spaced stills from a video file the barber already has. */
export async function framesFromVideo(file: Blob, n = SCAN_FRAMES, onProgress?: (done: number) => void): Promise<Blob[]> {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.src = url;
  try {
    await new Promise<void>((res, rej) => {
      v.onloadeddata = () => res();
      v.onerror = () => rej(new Error("video"));
    });
    if (!isFinite(v.duration) || v.duration < 2 || !v.videoWidth) throw new Error("video");
    const out: Blob[] = [];
    for (let i = 0; i < n; i++) {
      const t = (v.duration * i) / n + 0.02;
      await new Promise<void>((res, rej) => {
        const to = setTimeout(() => rej(new Error("video")), 8000);
        v.onseeked = () => { clearTimeout(to); res(); };
        v.currentTime = t;
      });
      out.push(await grab(v));
      onProgress?.(i + 1);
    }
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Turn the ring so it starts at the frame that looks most directly at the camera. */
export async function startFromFront(frames: Blob[]): Promise<Blob[]> {
  const { frontScore } = await import("./faceLock");
  let best = 0, bestScore = Infinity;
  for (let i = 0; i < frames.length; i++) {
    const s = await frontScore(frames[i]);
    if (s !== null && s < bestScore) { bestScore = s; best = i; }
  }
  return [...frames.slice(best), ...frames.slice(0, best)];
}
