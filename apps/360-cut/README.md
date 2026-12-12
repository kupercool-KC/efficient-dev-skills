# 360 cut

Haircut preview for barbers: the client sees the haircut on their own head, from every angle, before the cut.

- Next.js app, Hebrew RTL UI. Client photos are stored only on the barber's device (IndexedDB).
- Every generation starts from the client's ORIGINAL photos plus a structured haircut card, never from a previous result.
- Face lock: after the hair is edited, MediaPipe (in the browser) finds the face and pastes the original face back.
- Image generation: with `GEMINI_API_KEY` set, `/api/generate` calls Gemini (`GEMINI_IMAGE_MODEL`, default `gemini-3.1-flash-image`).
  Without a key the app runs in free manual mode: it prepares the prompt and photo for the Gemini web app, and the barber uploads the result back.
- Request parsing (Hebrew text/voice to haircut card) uses the Gemini text model when a key is set, keyword rules otherwise.

```bash
npm install   # also vendors MediaPipe WASM + face model into public/mediapipe
npm run dev
```
