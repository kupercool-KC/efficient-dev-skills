"use client";
import { Icon } from "@/components/Icon";
import { useRef, useState } from "react";

type SR = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void };

/** Hebrew dictation using the browser's built-in speech recognition (free). */
export function VoiceButton({ onText }: { onText: (t: string) => void }) {
  const [on, setOn] = useState(false);
  const rec = useRef<SR | null>(null);
  const Ctor = typeof window !== "undefined"
    ? ((window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as (new () => SR) | undefined
    : undefined;
  if (!Ctor) return null;
  const toggle = () => {
    if (on) return rec.current?.stop();
    const r = new Ctor();
    r.lang = "he-IL";
    r.interimResults = false;
    r.continuous = false;
    r.onresult = (e) => onText(Array.from(e.results).map((x) => x[0].transcript).join(" "));
    r.onend = () => setOn(false);
    r.onerror = () => setOn(false);
    rec.current = r;
    r.start();
    setOn(true);
  };
  return (
    <button type="button" className={`btn mic ${on ? "on" : ""}`} onClick={toggle} aria-label="הקלטה">
      {on ? "מקליט… לחץ לסיום" : <><Icon name="mic" /> הקלטה</>}
    </button>
  );
}
