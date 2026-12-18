"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { framesFromVideo, grab, SCAN_FRAMES, SCAN_SECONDS, startFromFront } from "@/lib/scan";

type Phase = "ready" | "count" | "rec" | "work" | "nocam";
const STAGES = ["מתחילים מול הפנים", "מסתובבים לאט, צד ראשון", "עכשיו העורף", "צד שני", "חוזרים אל הפנים"];

/**
 * Guided head scan. The phone stays in one place and the chair makes one slow full turn.
 * A head outline on the screen shows where the head should sit and how big, so every side is caught whole.
 */
export function ScanCapture({ onDone, onClose }: { onDone: (frames: Blob[]) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const live = useRef(true);
  const [phase, setPhase] = useState<Phase>("ready");
  const [count, setCount] = useState(3);
  const [done, setDone] = useState(0);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    live.current = true;
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } });
        if (!live.current) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        if (video.current) { video.current.srcObject = s; await video.current.play().catch(() => {}); }
      } catch {
        if (live.current) setPhase("nocam");
      }
    })();
    return () => { live.current = false; stream.current?.getTracks().forEach((t) => t.stop()); };
  }, []);

  const finish = async (frames: Blob[]) => {
    setPhase("work");
    try {
      onDone(await startFromFront(frames));
    } catch {
      onDone(frames);
    }
  };

  const record = async () => {
    setPhase("count");
    for (let c = 3; c > 0; c--) { setCount(c); await new Promise((r) => setTimeout(r, 900)); if (!live.current) return; }
    setPhase("rec");
    setDone(0);
    const frames: Blob[] = [];
    const gap = (SCAN_SECONDS * 1000) / SCAN_FRAMES;
    const t0 = performance.now();
    for (let k = 0; k < SCAN_FRAMES; k++) {
      const wait = t0 + k * gap - performance.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      if (!live.current || !video.current) return;
      try { frames.push(await grab(video.current)); } catch { /* skip a frame that could not be read */ }
      setDone(k + 1);
    }
    if (frames.length < SCAN_FRAMES * 0.75) { setProblem("הצילום לא נקלט. נסו שוב."); return setPhase("ready"); }
    finish(frames);
  };

  const upload = async (f?: File) => {
    if (!f) return;
    setProblem("");
    setPhase("work");
    setDone(0);
    try {
      finish(await framesFromVideo(f, SCAN_FRAMES, setDone));
    } catch {
      setProblem("לא הצלחנו לקרוא את הסרטון. נסו סרטון אחר, או צלמו כאן.");
      setPhase(stream.current ? "ready" : "nocam");
    }
  };

  const p = done / SCAN_FRAMES;
  const R = 2 * Math.PI * 30;
  // Drawn straight on the page body, so it covers the whole screen whatever it was opened from.
  return createPortal(
    <div className="scan" role="dialog" aria-label="צילום סיבוב הראש">
      <div className="scan-view">
        <video ref={video} playsInline muted />
        {/* Where the head goes and how big: the whole head with the hair, a little room around it. */}
        <svg viewBox="0 0 100 133" preserveAspectRatio="xMidYMid meet" aria-hidden>
          <ellipse cx="50" cy="54" rx="24" ry="31" className="guide" />
          <path d="M14 133 C16 104 32 96 42 92 M86 133 C84 104 68 96 58 92" className="guide" />
          <line x1="50" y1="14" x2="50" y2="20" className="guide" />
          {phase === "rec" && <ellipse cx="50" cy="54" rx="30" ry="37" className="progress" pathLength={R} strokeDasharray={R} strokeDashoffset={R * (1 - p)} />}
        </svg>
        {phase === "count" && <div className="scan-count">{count}</div>}
        <button className="btn small scan-x" onClick={onClose}>סגירה</button>
      </div>
      <div className="scan-panel">
        {phase === "ready" && (
          <>
            <b>סיבוב אחד שלם של הכיסא</b>
            <ol className="small">
              <li>הניחו את הטלפון יציב, בגובה הראש, במרחק של כמטר.</li>
              <li>מקמו את כל הראש בתוך המסגרת, כולל השיער, כשהלקוח מול המצלמה.</li>
              <li>לחצו על התחלה וסובבו את הכיסא לאט סיבוב שלם, {SCAN_SECONDS} שניות.</li>
            </ol>
            {problem && <div className="notice">{problem}</div>}
            <button className="btn primary big" onClick={record}>התחלת הצילום</button>
          </>
        )}
        {phase === "count" && <b>מתחילים. הלקוח מול המצלמה.</b>}
        {phase === "rec" && <><b>{STAGES[Math.min(STAGES.length - 1, Math.floor(p * STAGES.length))]}</b><span className="muted small">ממשיכים לסובב לאט ובקצב קבוע. הראש נשאר בתוך המסגרת.</span></>}
        {phase === "work" && <b><span className="spin" /> מסדרים את הצילום…</b>}
        {phase === "nocam" && <><b>המצלמה לא זמינה כאן</b><span className="muted small">אפשר להעלות סרטון מוכן: סיבוב אחד שלם ואיטי סביב הראש, כ־{SCAN_SECONDS} שניות, כשהראש כולו בפריים.</span>{problem && <div className="notice">{problem}</div>}</>}
        {(phase === "ready" || phase === "nocam") && (
          <label className="btn">
            העלאת סרטון מוכן
            <input hidden type="file" accept="video/*" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        )}
      </div>
    </div>,
    document.body,
  );
}
