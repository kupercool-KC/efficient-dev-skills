// Copies MediaPipe's WASM files and the face model into /public so the app does not depend on a CDN at runtime.
import { cp, mkdir, writeFile, access } from "node:fs/promises";

const out = new URL("../public/mediapipe/", import.meta.url);
await mkdir(out, { recursive: true });
await cp(new URL("../node_modules/@mediapipe/tasks-vision/wasm/", import.meta.url), out, { recursive: true });

const model = new URL("face_landmarker.task", out);
try {
  await access(model);
} catch {
  const res = await fetch(
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
  );
  if (!res.ok) throw new Error(`model download failed: ${res.status}`);
  await writeFile(model, Buffer.from(await res.arrayBuffer()));
}
console.log("mediapipe vendored to public/mediapipe");
