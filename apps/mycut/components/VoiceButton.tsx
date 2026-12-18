"use client";
import { Icon } from "@/components/Icon";
import { useRef, useState } from "react";

type SR = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void;
  onresult: (e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void; onend: () => void; onerror: (e: { error?: string }) => void };

/**
 * Hebrew dictation using the browser's built-in speech recognition (free).
 * The browser ends a recording by itself after a short silence, so we keep restarting it
 * until the barber presses stop. Only then is the whole text handed over.
 */
export function VoiceButton({ onText, onLive }: { onText: (t: string) => void; onLive?: (t: string) => void }) {
  const [on, setOn] = useState(false);
  const rec = useRef<SR | null>(null);
  const want = useRef(false);
  const said = useRef("");
  const Ctor = typeof window !== "undefined"
    ? ((window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as (new () => SR) | undefined
    : undefined;
  if (!Ctor) return null;
  const finish = () => {
    want.current = false;
    setOn(false);
    const t = said.current.trim();
    if (t) onText(t);
  };
  const listen = () => {
    const r = new Ctor();
    r.lang = "he-IL";
    r.interimResults = true;
    r.continuous = true;
    r.onresult = (e) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) said.current = `${said.current} ${t}`.trim();
        else live += t;
      }
      onLive?.(`${said.current} ${live}`.trim());
    };
    r.onend = () => {
      if (!want.current) return;
      try { listen(); } catch { finish(); } // silence ended the session: carry on recording
    };
    r.onerror = (e) => {
      if (e?.error === "not-allowed" || e?.error === "service-not-allowed" || e?.error === "audio-capture") finish();
    };
    rec.current = r;
    r.start();
  };
  const toggle = () => {
    if (on) {
      rec.current?.stop();
      return finish();
    }
    said.current = "";
    want.current = true;
    setOn(true);
    listen();
  };
  return (
    <button type="button" className={`btn mic ${on ? "on" : ""}`} onClick={toggle} aria-label="הקלטה">
      {on ? "מקליט… לחץ לסיום" : <><Icon name="mic" /> הקלטה</>}
    </button>
  );
}
