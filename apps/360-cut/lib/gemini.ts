// Server-only helper for the Gemini REST API. The key never reaches the browser.
const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export const IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";
export const TEXT_MODEL = process.env.GEMINI_TEXT_MODEL || "gemini-2.5-flash";
export const hasKey = () => Boolean(process.env.GEMINI_API_KEY);

type Part = { text: string } | { inline_data: { mime_type: string; data: string } };

export async function gemini(model: string, parts: Part[], generationConfig: Record<string, unknown>) {
  const res = await fetch(`${BASE}/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
    body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message || `Gemini ${res.status}`);
  return json as {
    candidates?: { content?: { parts?: { text?: string; inlineData?: { mimeType: string; data: string } }[] } }[];
  };
}
