"use client";
import { Icon } from "@/components/Icon";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ANGLES, type Angle, type Client, type Gender } from "@/lib/types";
import { newId, saveClient } from "@/lib/db";
import { blobToCanvas, canvasToBlob, hasFace } from "@/lib/faceLock";
import { Img } from "@/components/Img";

const shrink = async (f: Blob) => canvasToBlob(await blobToCanvas(f, 1600));

export default function NewClient() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<Gender>("men");
  const [consent, setConsent] = useState(false);
  const [photos, setPhotos] = useState<Partial<Record<Angle, Blob>>>({});
  const [faceOk, setFaceOk] = useState<Partial<Record<Angle, boolean>>>({});
  const [extras, setExtras] = useState<Blob[]>([]);
  const [saving, setSaving] = useState(false);
  const inputs = useRef<Partial<Record<Angle, HTMLInputElement | null>>>({});

  const pick = async (angle: Angle, f?: File) => {
    if (!f) return;
    const b = await shrink(f);
    setPhotos((p) => ({ ...p, [angle]: b }));
    if (angle === "front") hasFace(b).then((ok) => setFaceOk((s) => ({ ...s, front: ok })));
  };
  const required = ANGLES.filter((a) => a.required).every((a) => photos[a.id]);
  const ready = name.trim() && consent && required;

  const save = async () => {
    setSaving(true);
    const c: Client = { id: newId(), name: name.trim(), gender, phone: phone.trim() || undefined, createdAt: Date.now(), consent, photos, extras, sessions: [] };
    await saveClient(c);
    router.push(`/client/${c.id}`);
  };

  return (
    <div className="stack enter">
      <h1>לקוח חדש</h1>
      <div className="tabs" role="tablist" style={{ justifySelf: "start" }}>
        {([["men", "גבר"], ["women", "אישה"]] as const).map(([g, t]) => (
          <button key={g} role="tab" aria-selected={gender === g} className={gender === g ? "on" : ""} onClick={() => setGender(g)}>{t}</button>
        ))}
      </div>
      <div className="panel grid g2">
        <label className="field">שם<input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="למשל: עידו" /></label>
        <label className="field">טלפון (לא חובה)<input className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
      </div>

      <div className="panel stack">
        <div>
          <h2>צילום הראש</h2>
          <p className="muted small" style={{ margin: 0 }}>אור טוב, רקע פשוט, כל הראש והשיער בתוך הפריים. אותו מרחק בכל התמונות. העורף לא חובה.</p>
        </div>
        <div className="grid g4">
          {ANGLES.map((a) => (
            <div key={a.id} className="slot" onClick={() => inputs.current[a.id]?.click()}>
              {photos[a.id] ? (
                <>
                  <Img blob={photos[a.id]} />
                  <span className="tag">{a.label}</span>
                </>
              ) : (
                <div style={{ padding: 10 }}>
                  <Icon name="camera" size={28} />
                  <b>{a.label}{a.required ? "" : " (רשות)"}</b>
                  <div className="muted small">{a.hint}</div>
                </div>
              )}
              <input ref={(el) => { inputs.current[a.id] = el; }} hidden type="file" accept="image/*" capture="environment"
                onChange={(e) => pick(a.id, e.target.files?.[0])} />
            </div>
          ))}
        </div>
        {faceOk.front === false && <div className="notice">לא זיהיתי פנים בתמונת החזית. כדאי לצלם שוב, מקרוב ובאור טוב יותר.</div>}
        {faceOk.front === true && <span className="badge ok">✓ הפנים בחזית נקלטו טוב</span>}
      </div>

      <div className="panel stack">
        <div>
          <h2>תמונות פנים נוספות (רשות)</h2>
          <p className="muted small" style={{ margin: 0 }}>עד 3 סלפי רגילים. עוזרות לדייק את הפנים, לא משמשות לעריכה.</p>
        </div>
        <div className="row">
          {extras.map((b, i) => (
            <div key={i} style={{ width: 80 }}><Img blob={b} className="thumb" /></div>
          ))}
          {extras.length < 3 && (
            <label className="btn">
              + הוסף
              <input hidden type="file" accept="image/*" multiple onChange={async (e) => {
                const fs = Array.from(e.target.files ?? []).slice(0, 3 - extras.length);
                const bs = await Promise.all(fs.map(shrink));
                setExtras((x) => [...x, ...bs]);
              }} />
            </label>
          )}
        </div>
      </div>

      <label className="panel row" style={{ cursor: "pointer" }}>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>הלקוח מסכים שיצלמו אותו לצורך הדמיית התספורת. התמונות נשמרות רק במכשיר הזה ואפשר למחוק אותן בכל רגע.</span>
      </label>

      <button className="btn primary big" disabled={!ready || saving} onClick={save}>
        {saving ? <span className="spin" /> : "המשך לבחירת תספורת"}
      </button>
      {!ready && <p className="muted small" style={{ textAlign: "center", margin: 0 }}>צריך שם, 3 תמונות (חזית ושני צדדים) והסכמה.</p>}
    </div>
  );
}
