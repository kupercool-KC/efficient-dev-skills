"use client";
import { Icon } from "@/components/Icon";
import { useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ANGLES, type Angle, type Client, type Gender } from "@/lib/types";
import { newId, saveClient } from "@/lib/db";
import { blobToCanvas, canvasToBlob, facesFront, hasFace } from "@/lib/faceLock";
import { sortPhotos } from "@/lib/client-api";
import { Img } from "@/components/Img";
import { ScanCapture } from "@/components/ScanCapture";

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

  const [scan, setScan] = useState<Blob[]>();
  const [scanning, setScanning] = useState(false);
  /** The head scan also fills the still photos that are missing: front, back and the two sides. */
  const tookScan = async (frames: Blob[]) => {
    setScanning(false);
    setScan(frames);
    const n = frames.length;
    let a = frames[Math.round(n / 4)], b = frames[Math.round((3 * n) / 4)];
    const kinds = await sortPhotos([a, b]).catch(() => null);
    if (kinds?.[0] === "left" || kinds?.[1] === "right") [a, b] = [b, a];
    const next = { front: frames[0], right: a, left: b, back: frames[Math.round(n / 2)], ...photos };
    setPhotos(next);
    checkFront(next.front);
  };
  const [sorting, setSorting] = useState(false);
  // A side or back slot that holds a photo taken from the front gives a wrong picture later, so say it now.
  const [misplaced, setMisplaced] = useState<Angle[]>([]);
  useEffect(() => {
    let live = true;
    (async () => {
      const bad: Angle[] = [];
      for (const a of ["left", "right", "back"] as Angle[]) if (photos[a] && (await facesFront(photos[a]!)) === true) bad.push(a);
      if (live) setMisplaced(bad);
    })();
    return () => { live = false; };
  }, [photos]);
  const checkFront = (b?: Blob) => {
    if (!b) return setFaceOk({});
    hasFace(b).then((ok) => setFaceOk({ front: ok }));
  };
  const pick = async (angle: Angle, f?: File) => {
    if (!f) return;
    const b = await shrink(f);
    setPhotos((p) => ({ ...p, [angle]: b }));
    if (angle === "front") checkFront(b);
  };
  /** Several photos at once: the site decides which one is the front, each side and the back. */
  const pickMany = async (files: File[]) => {
    if (!files.length) return;
    setSorting(true);
    const blobs = await Promise.all(files.slice(0, 8).map(shrink));
    const kinds = await sortPhotos(blobs);
    const next = { ...photos };
    const rest: Blob[] = [];
    blobs.forEach((b, i) => {
      const k = kinds?.[i];
      if (k && k !== "extra" && !next[k]) next[k] = b;
      else if (!kinds) {
        const free = ANGLES.find((a) => !next[a.id]);
        if (free) next[free.id] = b; else rest.push(b);
      } else rest.push(b);
    });
    setPhotos(next);
    setExtras((x) => [...x, ...rest].slice(0, 3));
    checkFront(next.front);
    setSorting(false);
  };
  /** Fix a photo that landed in the wrong place: move it, swapping with whatever is there. */
  const move = (from: Angle, to: Angle) => {
    const next = { ...photos, [to]: photos[from], [from]: photos[to] };
    if (!next[from]) delete next[from];
    setPhotos(next);
    checkFront(next.front);
  };
  const required = ANGLES.filter((a) => a.required).every((a) => photos[a.id]);
  const ready = name.trim() && consent && required;

  const save = async () => {
    setSaving(true);
    const c: Client = { id: newId(), name: name.trim(), gender, phone: phone.trim() || undefined, createdAt: Date.now(), consent, photos, extras, scan, sessions: [] };
    await saveClient(c);
    router.push(`/client/${c.id}`);
  };

  return (
    <div className="stack enter">
      {scanning && <ScanCapture onDone={tookScan} onClose={() => setScanning(false)} />}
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
          <p className="muted small" style={{ margin: 0 }}>חזית ושני הצדדים. העורף לא חובה. אור טוב, כל הראש והשיער בתוך הפריים, אותו מרחק בכל התמונות.</p>
        </div>
        <label className={`btn primary big ${sorting ? "disabled" : ""}`}>
          {sorting ? <><span className="spin" /> מסדר את התמונות…</> : <><Icon name="camera" /> העלאת כל התמונות יחד</>}
          <input hidden type="file" accept="image/*" multiple disabled={sorting} onChange={(e) => { pickMany(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
        </label>
        <button className="btn big" onClick={() => setScanning(true)}><Icon name="camera" /> {scan ? "סיבוב 360 צולם. לצלם שוב" : "צילום סיבוב 360 של הראש"}</button>
        <p className="muted small" style={{ margin: 0 }}>סיבוב אחד של הכיסא מול הטלפון. ממנו נוצרות גם תמונות החזית, הצדדים והעורף, ואפשר יהיה לסובב את הראש ולראות את התספורת מכל כיוון.</p>
        <p className="muted small" style={{ margin: 0 }}>בוחרים את כל התמונות בבת אחת, והאתר מסדר לבד איזו חזית ואיזו צד. אפשר גם לצלם אחת אחת בלחיצה על משבצת.</p>
        <div className="grid g4">
          {ANGLES.map((a) => (
            <div key={a.id} className="slot" onClick={() => !photos[a.id] && inputs.current[a.id]?.click()}>
              {photos[a.id] ? (
                <>
                  <Img blob={photos[a.id]} />
                  <select className="tag" aria-label="איזו זווית זו" value={a.id} onChange={(e) => move(a.id, e.target.value as Angle)}>
                    {ANGLES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                  </select>
                  <button className="tag swap" onClick={() => inputs.current[a.id]?.click()}>החלף</button>
                </>
              ) : (
                <div style={{ padding: 10 }}>
                  <Icon name="camera" size={28} />
                  <b>{a.label}{a.required ? "" : " (רשות)"}</b>
                  <div className="muted small">{a.hint}</div>
                </div>
              )}
              <input ref={(el) => { inputs.current[a.id] = el; }} hidden type="file" accept="image/*" capture="environment" onClick={(e) => e.stopPropagation()}
                onChange={(e) => pick(a.id, e.target.files?.[0])} />
            </div>
          ))}
        </div>
        {misplaced.length > 0 && <div className="notice">{misplaced.map((a) => ANGLES.find((x) => x.id === a)!.label).join(", ")}: התמונה נראית כמו צילום מהחזית. כדאי לצלם שוב מהצד, או לשנות את הזווית בתווית שעל התמונה.</div>}
        {faceOk.front === false && <div className="notice">בתמונת החזית לא רואים פנים. אם זו תמונת צד, שנו את הזווית בתווית שעל התמונה. אחרת כדאי לצלם שוב מקרוב ובאור טוב.</div>}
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
        <span>הלקוח מסכים שיצלמו אותו לצורך הדמיית התספורת. התמונות נשמרות באופן פרטי, רק לשימוש המספרה, ואפשר למחוק אותן בכל רגע.</span>
      </label>

      <button className="btn primary big" disabled={!ready || saving} onClick={save}>
        {saving ? <span className="spin" /> : "המשך לבחירת תספורת"}
      </button>
      {!ready && <p className="muted small" style={{ textAlign: "center", margin: 0 }}>צריך שם, 3 תמונות (חזית ושני צדדים) והסכמה.</p>}
    </div>
  );
}
