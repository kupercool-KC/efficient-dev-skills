// Server-only helper for the Gemini REST API. The key never reaches the browser.
const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export const IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";
// Free tier covers this model (text and image input, text output). Image OUTPUT models have no free tier.
export const TEXT_MODEL = process.env.GEMINI_TEXT_MODEL || "gemini-3.5-flash-lite";
export const hasKey = () => Boolean(process.env.GEMINI_API_KEY);
/** Image generation is paid only, so it stays off unless explicitly enabled on a paid key. */
export const hasImageApi = () => hasKey() && process.env.GEMINI_IMAGE_API === "on";

type Part = { text: string } | { inline_data: { mime_type: string; data: string } };

export async function gemini(model: string, parts: Part[], generationConfig: Record<string, unknown>) {
  // The free tier is sometimes busy for a few seconds: try up to three times before giving up.
  let res!: Response;
  let json: { error?: { message?: string } } & Record<string, unknown> = {};
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 1500 * attempt));
    res = await fetch(`${BASE}/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
      body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig }),
    });
    json = await res.json().catch(() => ({}));
    if (res.ok || ![429, 500, 503].includes(res.status)) break;
  }
  if (!res.ok) throw new Error(json?.error?.message || `Gemini ${res.status}`);
  return json as {
    candidates?: { content?: { parts?: { text?: string; inlineData?: { mimeType: string; data: string } }[] } }[];
  };
}
