"use client";
import { Icon } from "@/components/Icon";
import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ANGLES, changesBeard, type Angle, type Client, type HaircutSpec, type HairProfile, type Session } from "@/lib/types";
import { BEARD_HE, CATALOG, WOMEN_CATALOG } from "@/lib/catalog";
import { barberPlan } from "@/lib/barber";
import { deleteClient, getClient, newId, saveClient } from "@/lib/db";
import { analyze, generate, parseRequest, serverStatus, specFromPhoto } from "@/lib/client-api";
import { facesFront, lockFace } from "@/lib/faceLock";
import { buildPrompt } from "@/lib/prompt";
import { BEARD_STYLES, HAIR_TWEAKS, WOMEN_GROUPS, WOMEN_TWEAKS, setBeard, setWomen, specKey, specTitle } from "@/lib/tweaks";
import { BarberMap } from "@/components/BarberMap";
import { Compare } from "@/components/Compare";
import { Turn } from "@/components/Turn";
import { Spin } from "@/components/Spin";
import { ScanCapture } from "@/components/ScanCapture";
import { keysOf, viewOf } from "@/lib/scan";
import { Img } from "@/components/Img";
import { SpecEditor } from "@/components/SpecEditor";
import { SidesGauge } from "@/components/SidesGauge";
import { VoiceButton } from "@/components/VoiceButton";
import { useObjectUrl } from "@/components/useObjectUrl";

type Status = "working" | "manual" | "error";
const key = (sessionId: string, angle: Angle) => `${sessionId}:${angle}`;

export default function Studio({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [client, setClient] = useState<Client | null>();
  const [spec, setSpec] = useState<HaircutSpec>(CATALOG[0].spec);
  const [viewId, setViewId] = useState<string | null>(null);
  const [angle, setAngle] = useState<Angle>("front");
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [err, setErr] = useState("");
  const [ask, setAsk] = useState("");
  const [parsing, setParsing] = useState(false);
  const [api, setApi] = useState<{ imageApi: boolean; textApi: boolean } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeErr, setAnalyzeErr] = useState("");
  const [approving, setApproving] = useState(false);
  const [photoErr, setPhotoErr] = useState("");
  const [mode, setMode] = useState<"photos" | "spin">("photos");
  const [scanning, setScanning] = useState(false);
  const [spinAt, setSpinAt] = useState<{ id: string; n: number; of: number; quota?: boolean } | null>(null);
  const inflight = useRef(new Set<string>());
  const stale = useRef<Partial<Record<Angle, Blob>>>({}); // last picture shown per angle, kept on screen while the next one is made

  useEffect(() => {
    serverStatus().then(setApi);
    getClient(id).then(async (c) => {
      // A front photo filed as a side, while the "front" place holds a side photo: put the two back in their places.
      // Pictures already made for those two places belonged to the wrong view, so they are made again.
      try {
        if (c?.photos.front && (await facesFront(c.photos.front)) !== true) {
          for (const a of ["right", "left", "back"] as Angle[]) {
            if (!c.photos[a] || (await facesFront(c.photos[a]!)) !== true) continue;
            [c.photos.front, c.photos[a]] = [c.photos[a], c.photos.front];
            for (const s of c.sessions) for (const x of ["front", a] as Angle[]) if (s.results[x]) s.locked[x] = false; // hidden and made again
            await saveClient(c);
            break;
          }
        }
      } catch { /* leave the photos as they are */ }
      setClient(c ?? null);
      if (c?.scan?.length) setMode("spin"); // a client with a head scan opens on the full turn
      const last = c?.sessions.filter((s) => Object.keys(s.results).length).at(-1) ?? c?.sessions.at(-1);
      if (last) {
        setSpec(last.spec);
        setViewId(last.id);
      } else if (c?.gender === "women") setSpec(WOMEN_CATALOG[0].spec);
    });
  }, [id]);

  const persist = async (c: Client) => {
    setClient({ ...c });
    await saveClient(c);
  };
  const imageApi = api?.imageApi;
  const mark = useCallback((k: string, v?: Status) =>
    setStatus((st) => {
      const next = { ...st };
      if (v) next[k] = v;
      else delete next[k];
      return next;
    }), []);

  /** Lock the original face into a generated picture and store it. */
  const putResult = useCallback(async (sessionId: string, a: Angle, generated: Blob) => {
    const fresh = (await getClient(id))!;
    const s = fresh.sessions.find((x) => x.id === sessionId);
    if (!s) return false;
    const { blob, locked, reframed } = await lockFace(fresh.photos[a]!, generated, { beardChanged: changesBeard(s.spec), tight: Boolean(s.spec.women), keepColor: !s.spec.women || s.spec.women.color === "keep", keepHairline: !s.spec.women && !["crop-fringe", "textured"].includes(s.spec.topStyle) });
    // Kept only when the original face is really in it. A different picture, or one we could not check, is never shown.
    if (reframed || !locked) return false;
    s.results[a] = blob;
    s.locked[a] = locked;
    setClient({ ...fresh });
    await saveClient(fresh);
    return true;
  }, [id]);

  /** Make sure one angle of one session has a picture. Always generated from the ORIGINAL photo. */
  const ensure = useCallback(async (sessionId: string, a: Angle) => {
    const k = key(sessionId, a);
    const c = await getClient(id);
    const s = c?.sessions.find((x) => x.id === sessionId);
    if (!c || !s || (s.results[a] && s.locked[a] !== false) || !c.photos[a] || inflight.current.has(k)) return;
    if (imageApi === false) return mark(k, "manual"); // no image provider: the barber makes the picture by hand
    inflight.current.add(k);
    mark(k, "working");
    setErr("");
    try {
      // If another angle of this haircut is ready, hand it over so this angle shows the very same cut.
      const style = s.results.front ?? Object.values(s.results)[0];
      const r = await generate(c.photos[a]!, c.extras, s.spec, a, c.profile, style);
      if (r.ok) {
        let kept = await putResult(sessionId, a, r.blob);
        if (!kept) {
          // One more try, this time without the second reference picture, which is what usually pulls the framing away.
          const again = await generate(c.photos[a]!, c.extras, s.spec, a, c.profile);
          kept = again.ok ? await putResult(sessionId, a, again.blob) : false;
        }
        if (!kept) setErr("face");
        mark(k, kept ? undefined : "error");
      } else if (r.manual) mark(k, "manual");
      else {
        setErr(r.error);
        mark(k, "error");
      }
    } catch (e) {
      setErr((e as Error).message);
      mark(k, "error");
    } finally {
      inflight.current.delete(k);
    }
  }, [id, putResult, imageApi, mark]);

  /** The same haircut on 8 stops around the head scan, one after the other. Each one is built on its own original frame. */
  const ensureSpin = useCallback(async (sessionId: string, all = false) => {
    const k0 = `spin|${sessionId}`;
    if (inflight.current.has(k0)) return;
    inflight.current.add(k0);
    try {
      const first = await getClient(id);
      const n = first?.scan?.length ?? 0;
      if (!n) return;
      // The 8 stops first; with all=true every frame after them, so the turn becomes continuous.
      const stops = keysOf(n);
      const keys = all ? [...stops, ...Array.from({ length: n }, (_, i) => i).filter((i) => !stops.includes(i))] : stops;
      for (let j = 0; j < keys.length; j++) {
        const k = keys[j];
        const c = await getClient(id);
        const s = c?.sessions.find((x) => x.id === sessionId);
        if (!c?.scan?.[k] || !s) return;
        if (s.spin?.[k]) continue;
        setSpinAt({ id: sessionId, n: j + 1, of: keys.length });
        const style = Object.values(s.spin ?? {})[0] ?? (s.locked.front !== false ? s.results.front : undefined);
        const opts = { beardChanged: changesBeard(s.spec), tight: Boolean(s.spec.women), keepColor: !s.spec.women || s.spec.women.color === "keep", keepHairline: !s.spec.women && !["crop-fringe", "textured"].includes(s.spec.topStyle) };
        let kept: Blob | undefined;
        for (const ref of style ? [style, undefined] : [undefined]) {
          const r = await generate(c.scan[k], c.extras, s.spec, "front", c.profile, ref, viewOf(k, n));
          if (!r.ok) {
            if (r.error === "quota") { setSpinAt({ id: sessionId, n: j, of: keys.length, quota: true }); return; }
            break;
          }
          const l = await lockFace(c.scan[k], r.blob, opts);
          if (l.locked && !l.reframed) { kept = l.blob; break; }
        }
        if (!kept) continue; // this stop stays out of the turn rather than showing a picture we could not check
        const fresh = (await getClient(id))!;
        const fs = fresh.sessions.find((x) => x.id === sessionId);
        if (!fs) return;
        (fs.spin ??= {})[k] = kept;
        setClient({ ...fresh });
        await saveClient(fresh);
      }
      setSpinAt(null);
    } catch {
      setSpinAt(null);
    } finally {
      inflight.current.delete(k0);
    }
  }, [id]);

  useEffect(() => {
    if (mode === "spin" && viewId && api?.imageApi) ensureSpin(viewId);
  }, [mode, viewId, api, ensureSpin]);

  /** A new head scan replaces the old one; haircut pictures made on the old frames no longer fit. */
  const saveScan = async (frames: Blob[]) => {
    setScanning(false);
    const c = (await getClient(id))!;
    c.scan = frames;
    c.sessions.forEach((x) => { x.spin = {}; });
    await persist(c);
    setMode("spin");
  };

  // Whenever the shown haircut or the angle changes, fetch that picture if it is missing.
  useEffect(() => {
    if (viewId && api) ensure(viewId, angle);
  }, [viewId, angle, ensure, api]);

  /** Show a haircut card: reuse an identical earlier result, or start a new one. One tap is enough. */
  const show = async (next: HaircutSpec) => {
    setSpec(next);
    const c = (await getClient(id))!;
    const same = c.sessions.find((s) => specKey(s.spec) === specKey(next));
    if (same) return setViewId(same.id);
    c.sessions = c.sessions.filter((s) => Object.keys(s.results).length || Object.keys(s.spin ?? {}).length); // drop attempts that never got a picture
    const s: Session = { id: newId(), createdAt: Date.now(), spec: next, results: {}, locked: {}, approved: false };
    c.sessions.push(s);
    await persist(c);
    setViewId(s.id);
  };

  const applyText = async (text: string) => {
    if (!text.trim()) return;
    setParsing(true);
    try {
      const { spec: next } = await parseRequest(text, spec);
      await show(next);
      setAsk("");
    } finally {
      setParsing(false);
    }
  };

  const fromPhoto = async (f?: File) => {
    if (!f) return;
    setParsing(true);
    setErr("");
    const r = await specFromPhoto(f, spec);
    setParsing(false);
    if (r.spec) await show(r.spec);
    else setPhotoErr(r.error === "no-text-api" ? "קריאת תמונת השראה לא זמינה כרגע." : "לא הצלחתי לקרוא את התמונה. נסו שוב בעוד רגע.");
  };

  const runAnalysis = useCallback(async () => {
    const c = await getClient(id);
    if (!c) return;
    setAnalyzing(true);
    setAnalyzeErr("");
    const r = await analyze(c);
    setAnalyzing(false);
    if (r.profile) {
      const fresh = (await getClient(id))!;
      fresh.profile = r.profile;
      setClient({ ...fresh });
      await saveClient(fresh);
    } else setAnalyzeErr(r.error ?? "");
  }, [id]);

  const hasClient = Boolean(client);
  const hasProfile = Boolean(client?.profile);
  useEffect(() => {
    if (api?.textApi && hasClient && !hasProfile) runAnalysis();
  }, [api?.textApi, hasClient, hasProfile, runAnalysis]);

  const angles = useMemo(() => ANGLES.filter((a) => client?.photos[a.id]), [client]);

  if (client === undefined) return <p className="muted">טוען…</p>;
  if (client === null) return <p>הלקוח לא נמצא. <a href="/studio" className="btn">חזרה</a></p>;

  const session = client.sessions.find((s) => s.id === viewId) ?? null;
  const st = session ? status[key(session.id, angle)] : undefined;
  // A picture whose face could not be locked (saved by an earlier version) is not shown; it is made again.
  const result = session && session.locked[angle] !== false ? session.results[angle] : undefined;
  if (result) stale.current[angle] = result;
  const after = result ?? (st === "working" ? stale.current[angle] : undefined);
  const scanKeys = client.scan?.length ? keysOf(client.scan.length) : [];
  const spinFrames = session && client.scan ? client.scan.map((_, k) => session.spin?.[k]).filter((b): b is Blob => Boolean(b)) : [];
  const stopsReady = Boolean(session) && scanKeys.length > 0 && scanKeys.every((k) => session!.spin?.[k]);
  const done = client.sessions.filter((s) => Object.keys(s.results).length || Object.keys(s.spin ?? {}).length);
  const plan = barberPlan(session?.spec ?? spec);
  const beard = (session?.spec ?? spec).beard?.style ?? "keep";
  const women = client.gender === "women";
  const cur = session?.spec ?? spec;
  const catalog = women ? WOMEN_CATALOG : CATALOG;
  const tweaks = women ? WOMEN_TWEAKS : HAIR_TWEAKS;
  // Library search: every word typed must appear in the style's name or description.
  const words = ask.trim().split(/[\s,]+/).filter((w) => w.length > 1);
  const found = words.length ? catalog.filter((p) => words.every((w) => `${p.title} ${p.desc}`.includes(w))) : [];

  const approve = async () => {
    if (!session) return;
    setApproving(true);
    if (api?.imageApi) for (const a of angles) await ensure(session.id, a.id);
    const c = (await getClient(id))!;
    c.sessions.forEach((s) => (s.approved = s.id === session.id));
    await persist(c);
    setApproving(false);
    document.getElementById("barber-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="stack enter">
      {scanning && <ScanCapture onDone={saveScan} onClose={() => setScanning(false)} />}
      <div className="studio">
        {/* The picture */}
        <section className="stage noprint">
          <div className="row spread">
            <h1 style={{ margin: 0 }}>{client.name}</h1>
          </div>
          {client.scan?.length ? (
            <div className="row spread">
              <div className="tabs" role="tablist">
                <button role="tab" aria-selected={mode === "photos"} className={mode === "photos" ? "on" : ""} onClick={() => setMode("photos")}>לפני ואחרי</button>
                <button role="tab" aria-selected={mode === "spin"} className={mode === "spin" ? "on" : ""} onClick={() => setMode("spin")}>סיבוב 360</button>
              </div>
              <button className="btn small ghost" onClick={() => setScanning(true)}>צילום סיבוב חדש</button>
            </div>
          ) : (
            <button className="btn small" style={{ justifySelf: "start" }} onClick={() => setScanning(true)}>הוספת סיבוב 360 של הראש</button>
          )}
          {mode === "spin" && client.scan?.length ? (
            <>
              <Spin
                frames={spinFrames.length ? spinFrames : client.scan}
                label={spinFrames.length ? "אחרי" : "התמונה המקורית"}
                busy={session && spinAt?.id === session.id && !spinAt.quota ? `מכינים את התספורת סביב הראש: ${spinAt.n} מתוך ${spinAt.of}` : undefined}
                note={!session ? "בחרו תספורת מהספרייה, והיא תופיע כאן סביב כל הראש." : spinAt?.quota ? "הגענו למכסת התמונות להיום. מה שכבר הוכן נשמר." : undefined} />
              <div className="small muted">גררו על התמונה ימינה ושמאלה כדי לסובב את הראש.{session && spinFrames.length ? ` התספורת מוצגת ב־${spinFrames.length} מתוך ${client.scan.length} תמונות הסיבוב.` : ""}</div>
              {session && stopsReady && spinFrames.length < client.scan.length && !spinAt && (
                <button className="btn small" style={{ justifySelf: "start" }} onClick={() => ensureSpin(session.id, true)}>סיבוב חלק: להכין את התספורת על כל {client.scan.length} התמונות</button>
              )}
            </>
          ) : (
            <>
          <Compare before={client.photos[angle]} after={after} busy={st === "working"} note={
            !session ? "בחרו תספורת מהספרייה, והיא תופיע כאן על התמונה." :
            st === "error" && err !== "quota" ? <>התספורת לא הוכנה על התמונה הזו. <button className="btn small" onClick={() => { mark(key(session.id, angle)); ensure(session.id, angle); }}>לנסות שוב</button></> :
            undefined} />
          <Turn angles={angles.map((a) => a.id)} value={angle} onChange={setAngle} />
          {angles.length > 1 && <div className="small muted">גררו את הנקודה כדי לראות את אותה תספורת מכל צד שצולם. גררו על התמונה כדי להשוות לפני ואחרי.</div>}
            </>
          )}
          <div className="row spread" style={{ minHeight: 26 }}>
            <b className="small">{session ? specTitle(session.spec) : "התמונה המקורית. בחרו תספורת כדי לראות אותה כאן."}</b>
            {result && session!.locked[angle] && <span className="badge ok"><Icon name="lock" size={13} /> הפנים המקוריות</span>}
          </div>
          {err && st === "error" && (
            err === "quota" ? <div className="notice">הגענו למכסת התמונות להיום. היא מתחדשת בשעה {new Date(Date.UTC(2026, 0, 1, 0)).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" })}, והתמונות שכבר נוצרו נשמרו.</div> :
null
          )}
          {st === "manual" && session && (
            <ManualAngle angle={angle} photo={client.photos[angle]!} spec={session.spec} profile={client.profile}
              onResult={async (b) => { mark(key(session.id, angle), "working"); await putResult(session.id, angle, b); mark(key(session.id, angle)); }} />
          )}
        </section>

        {/* The choices */}
        <aside className="controls noprint">
          {session && (
            <div className="panel stack">
              <h2>כיוון התספורת</h2>
          {session && !session.spec.women && session.spec.sides !== "same-as-top" && (
            <SidesGauge spec={session.spec} onChange={show} />
          )}
          {session && (
            <div className="stack" style={{ gap: 6 }}>
              <span className="muted small">שינוי בלחיצה. כל שינוי נוצר מחדש מהתמונה המקורית, אז הפנים לא זזות.</span>
              <div className="chips">
                {tweaks.filter((t) => (women ? Boolean(session.spec.women) : !session.spec.women) && (!t.show || t.show(session.spec))).map((t) => (
                  <button key={t.id} className="chip" onClick={() => show(t.apply(session.spec))}>{t.label}</button>
                ))}
              </div>
            </div>
          )}
            </div>
          )}
          {api?.textApi && (
            <HairAnalysis profile={client.profile} analyzing={analyzing} error={analyzeErr} onRun={runAnalysis} onPick={applyText} />
          )}
          <div className="panel stack">
            <h2>ספריית תסרוקות</h2>
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <input className="input" value={ask} onChange={(e) => setAsk(e.target.value)} placeholder={women ? "חיפוש או תיאור: קארה עם פוני וילון" : "חיפוש או תיאור: פייד נמוך, למעלה 4 ס״מ"}
                onKeyDown={(e) => e.key === "Enter" && applyText(ask)} />
              <VoiceButton onLive={setAsk} onText={(t) => { setAsk(t); applyText(t); }} />
              <button className="btn" disabled={!ask.trim() || parsing} onClick={() => applyText(ask)}>{parsing ? <span className="spin" /> : "הצג"}</button>
            </div>
            {ask.trim() && (
              <p className="muted small" style={{ margin: 0 }}>
                {found.length ? "תסרוקות מוכנות שמתאימות לחיפוש. לתספורת בדיוק לפי המילים שלך לחצו הצג." : "אין תסרוקת מוכנה כזו. לחצו הצג כדי ליצור אותה לפי התיאור."}
              </p>
            )}
            <div className="presets">
              {(found.length ? found : catalog).map((p) => {
                const on = session && specKey({ ...p.spec, beard: session.spec.beard }) === specKey(session.spec);
                return (
                  <button key={p.id} className={`preset ${on ? "on" : ""}`} onClick={() => { setAsk(""); show({ ...p.spec, beard: (session?.spec ?? spec).beard }); }}>
                    <img src={`/styles/${p.id}.jpg`} alt="" loading="lazy" />
                    <b>{p.title}</b>
                    <span className="muted small">{p.desc}</span>
                  </button>
                );
              })}
            </div>
            {!women && (
              <>
                <h2 style={{ marginTop: 4 }}>זקן</h2>
                <div className="presets beards">
                  {BEARD_STYLES.map((b) => (
                    <button key={b} className={`preset ${beard === b ? "on" : ""}`} onClick={() => show(setBeard(cur, b))}>
                      {b === "keep" ? <span className="asis">כמו עכשיו</span> : <img src={`/styles/beard-${b}.jpg`} alt="" loading="lazy" />}
                      <b>{BEARD_HE[b]}</b>
                    </button>
                  ))}
                </div>
              </>
            )}
            {women && cur.women && WOMEN_GROUPS.map((g) => (
              <div key={g.field} className="stack" style={{ gap: 8 }}>
                <h2 style={{ marginTop: 4 }}>{g.title}</h2>
                <div className="chips">
                  {Object.entries(g.labels).map(([v, t]) => (
                    <button key={v} className={`chip ${cur.women![g.field] === v ? "on" : ""}`} onClick={() => show(setWomen(cur, { [g.field]: v }))}>{t}</button>
                  ))}
                </div>
              </div>
            ))}
            {api?.textApi && (
              <label className="btn small" style={{ justifySelf: "start" }}>
                <Icon name="camera" /> יש לי תמונת השראה
                <input hidden type="file" accept="image/*" onChange={(e) => { fromPhoto(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            )}
            {photoErr && <div className="notice small">{photoErr}</div>}
            <details>
              <summary className="muted small" style={{ cursor: "pointer" }}>כיוון עדין של כל פרט</summary>
              <div className="stack" style={{ marginTop: 12 }}>
                <SpecEditor spec={spec} onChange={setSpec} />
                <button className="btn" onClick={() => show(spec)}>הצג את התספורת הזו</button>
              </div>
            </details>
          </div>

          <div className="approve-bar">
            <button className="btn primary big" disabled={!session || !Object.keys(session.results).length || approving} onClick={approve}>
              {approving ? <><span className="spin" /> מכין את כל הזוויות…</> : "✓ זה מה שאני רוצה"}
            </button>
          </div>
          <div className="row spread">
            {done.length > 1 ? (
              <select className="select" style={{ width: "auto", maxWidth: "70%" }} value={viewId ?? ""} onChange={(e) => { const s = done.find((x) => x.id === e.target.value); if (s) { setSpec(s.spec); setViewId(s.id); } }}>
                {done.map((s, i) => <option key={s.id} value={s.id}>{s.approved ? "✓ " : ""}ניסיון {i + 1}: {specTitle(s.spec)}</option>)}
              </select>
            ) : <span />}
            <button className="btn ghost small" onClick={async () => {
              if (!confirm("למחוק את הלקוח ואת כל התמונות שלו לצמיתות?")) return;
              await deleteClient(id);
              router.push("/studio");
            }}>מחיקת לקוח</button>
          </div>
          {api && !api.imageApi && <p className="muted small" style={{ margin: 0 }}>ההדמיה נוצרת כרגע בשלבים ידניים, והפנים המקוריות נשמרות.</p>}
        </aside>
      </div>

      {/* What the barber does */}
      <section className={`panel stack ${session?.approved ? "approved" : ""}`} id="barber-card">
        <div className="row spread">
          <div>
            <h2 style={{ margin: 0 }}>{women ? "הנחיות למעצב השיער" : "הנחיות לספר"}{session?.approved ? " · מאושר ✓" : ""}</h2>
            <span className="muted small">{client.name} · {specTitle(session?.spec ?? spec)}</span>
          </div>
          {session?.approved && <ShareButtons client={client} session={session} />}
        </div>
        {session?.approved && (
          <div className="grid g4">
            {angles.map((a) => session.results[a.id] && session.locked[a.id] !== false && (
              <div key={a.id}><Img blob={session.results[a.id]} className="thumb" /><div className="small muted">{a.label}</div></div>
            ))}
          </div>
        )}
        <BarberMap plan={plan} />
      </section>
    </div>
  );
}

function ManualAngle({ angle, photo, spec, profile, onResult }: {
  angle: Angle; photo: Blob; spec: HaircutSpec; profile?: HairProfile; onResult: (b: Blob) => void;
}) {
  const url = useObjectUrl(photo);
  const prompt = buildPrompt(spec, angle, profile);
  const [copied, setCopied] = useState(false);
  useEffect(() => setCopied(false), [prompt]);
  return (
    <div className="panel stack enter" style={{ gap: 10 }}>
      <b>יוצרים את התמונה ב-Gemini (חינם)</b>
      <ol className="muted small" style={{ margin: 0, paddingInlineStart: 18 }}>
        <li>לחצו &quot;העתק הוראה&quot; ואז &quot;הורד תמונה&quot;.</li>
        <li>פתחו את Gemini, הדביקו את ההוראה וצרפו את התמונה.</li>
        <li>הורידו את התמונה ש-Gemini יצר ולחצו כאן &quot;העלה תוצאה&quot;.</li>
      </ol>
      <div className="row">
        <button className="btn" onClick={async () => { await navigator.clipboard.writeText(prompt); setCopied(true); }}>{copied ? "✓ הועתק" : "העתק הוראה"}</button>
        {url && <a className="btn" href={url} download={`${angle}.jpg`}>הורד תמונה</a>}
        <a className="btn" href="https://gemini.google.com/app" target="_blank" rel="noreferrer">פתח את Gemini ↗</a>
        <label className="btn primary">
          העלה תוצאה
          <input hidden type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && onResult(e.target.files[0])} />
        </label>
      </div>
    </div>
  );
}

function HairAnalysis({ profile, analyzing, error, onRun, onPick }: {
  profile?: HairProfile; analyzing: boolean; error: string; onRun: () => void; onPick: (t: string) => void;
}) {
  const label = (a: Angle) => ANGLES.find((x) => x.id === a)?.label ?? a;
  const facts = profile ? [profile.hairColor, profile.texture, profile.density, profile.hairline && `קו שיער ${profile.hairline}`, profile.beard].filter(Boolean) : [];
  return (
    <div className="panel stack" style={{ gap: 10 }}>
      <div className="row spread">
        <h2 style={{ margin: 0 }}>מה רואים בתמונות</h2>
        <button className="btn small ghost" disabled={analyzing} onClick={onRun}>
          {analyzing ? <><span className="spin" /> בודק…</> : profile ? "בדוק שוב" : "בדוק תמונות"}
        </button>
      </div>
      {error && <div className="notice small">הבדיקה לא זמינה כרגע. נסו שוב בעוד רגע.</div>}
      {profile && (
        <>
          <p className="small" style={{ margin: 0 }}>{facts.join(" · ")}</p>
          {profile.photoIssues.map((p, i) => <div key={i} className="notice small">{label(p.angle)}: {p.issue}</div>)}
          {profile.recommendations.length > 0 && (
            <div className="stack" style={{ gap: 6 }}>
              <span className="muted small">מתאים ללקוח הזה:</span>
              <div className="chips">
                {profile.recommendations.map((r) => <button key={r} className="chip" onClick={() => onPick(r)}>{r}</button>)}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ShareButtons({ client, session }: { client: Client; session: Session }) {
  const share = async () => {
    const files = (Object.entries(session.results) as [Angle, Blob][]).map(([a, b]) => new File([b], `${client.name}-${a}.jpg`, { type: "image/jpeg" }));
    const text = `${client.name}: ${specTitle(session.spec)}`;
    if (navigator.canShare?.({ files })) await navigator.share({ files, text });
    else window.print();
  };
  return (
    <div className="row noprint">
      <button className="btn small" onClick={share}>שליחה ללקוח</button>
      <button className="btn small" onClick={() => window.print()}>הדפסה</button>
    </div>
  );
}
