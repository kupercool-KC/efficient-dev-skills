// Copies MediaPipe's WASM files and the face model into /public so the app does not depend on a CDN at runtime.
import { cp, mkdir, writeFile, access } from "node:fs/promises";

const out = new URL("../public/mediapipe/", import.meta.url);
await mkdir(out, { recursive: true });
await cp(new URL("../node_modules/@mediapipe/tasks-vision/wasm/", import.meta.url), out, { recursive: true });

// The face points model and the region model (hair, face skin, clothes, background). Both are needed on the live site.
const models = {
  "face_landmarker.task": "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
  "hair_segmenter.tflite": "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite",
};
for (const [name, url] of Object.entries(models)) {
  const file = new URL(name, out);
  try {
    await access(file);
  } catch {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`model download failed: ${name} ${res.status}`);
    await writeFile(file, Buffer.from(await res.arrayBuffer()));
  }
}
console.log("mediapipe vendored to public/mediapipe");
