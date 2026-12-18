import { NextResponse } from "next/server";
import { buildPrompt } from "@/lib/prompt";
import { gemini, hasKey, TEXT_MODEL } from "@/lib/gemini";
import { editImage, imageProvider } from "@/lib/imagegen";
import type { Angle, HaircutSpec, HairProfile } from "@/lib/types";

export const maxDuration = 60;
const TEST_IMAGE = "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCAEAAQADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooA/9k="; // a plain gray square

export async function GET(req: Request) {
  const provider = imageProvider(req.headers.get("x-vercel-oidc-token"));
  const status: Record<string, unknown> = { imageApi: provider !== null, provider, textApi: hasKey() };
  // ?check=1 makes one tiny call to confirm the key and the text model really work.
  if (hasKey() && new URL(req.url).searchParams.get("check")) {
    try {
      await gemini(TEXT_MODEL, [{ text: "Reply with the word ok." }], {});
      status.check = "ok";
    } catch (e) {
      status.check = (e as Error).message;
    }
  }
  // ?check=image makes one tiny real edit to confirm the image provider answers with a picture.
  if (provider && new URL(req.url).searchParams.get("check") === "image") {
    try {
      const out = await editImage({ prompt: "Draw one red circle in the middle of this gray square.", image: TEST_IMAGE, refs: [], width: 256, height: 256, oidc: req.headers.get("x-vercel-oidc-token") });
      status.imageCheck = `ok, ${out.mime}, ${out.image.length} chars`;
    } catch (e) {
      status.imageCheck = (e as Error).message;
    }
  }
  return NextResponse.json(status);
}

export async function POST(req: Request) {
  const oidc = req.headers.get("x-vercel-oidc-token");
  if (!imageProvider(oidc)) return NextResponse.json({ error: "no-image-api" }, { status: 501 });
  const { angle, spec, image, refs, style, profile, width, height, view: rawView } = (await req.json()) as {
    angle: Angle;
    spec: HaircutSpec;
    profile?: HairProfile;
    image: string;
    refs?: string[];
    style?: string;
    width?: number;
    height?: number;
    view?: string;
  };
  // Only our own fixed descriptions of the camera direction are accepted.
  const view = typeof rawView === "string" && /^[a-z -]{4,40}$/.test(rawView) ? rawView : undefined;
  if (!image || !spec || !angle) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const base = { image, refs: refs ?? [], width: width ?? 768, height: height ?? 1024, oidc };
  try {
    if (style) {
      // First try with the finished haircut from another angle as a reference; fall back to the plain edit.
      try {
        return NextResponse.json(await editImage({ ...base, style, prompt: buildPrompt(spec, angle, profile, true, view) }));
      } catch { /* fall through */ }
    }
    return NextResponse.json(await editImage({ ...base, prompt: buildPrompt(spec, angle, profile, false, view) }));
  } catch (e) {
    const msg = (e as Error).message;
    // The free daily allowance of the image provider is used up; it renews at 00:00 UTC.
    if (/daily free allocation|neurons/i.test(msg)) return NextResponse.json({ error: "quota" }, { status: 429 });
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
