"use client";
import { use, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ANGLES, type Angle, type Client, type HaircutSpec, type HairProfile, type Session } from "@/lib/types";
import { CATALOG, BACK_HE, SIDES_HE, TOP_HE } from "@/lib/catalog";
import { deleteClient, getClient, newId, saveClient } from "@/lib/db";
import { analyze, generate, parseRequest, serverStatus } from "@/lib/client-api";
import { lockFace } from "@/lib/faceLock";
import { buildPrompt } from "@/lib/prompt";
import { Compare } from "@/components/Compare";
import { Img } from "@/components/Img";
import { SpecEditor } from "@/components/SpecEditor";
import { VoiceButton } from "@/components/VoiceButton";
import { useObjectUrl } from "@/components/useObjectUrl";

type Status = "idle" | "working" | "done" | "manual" | "error";

export default function Studio({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [client, setClient] = useState<Client | null>();
  const [spec, setSpec] = useState<HaircutSpec>(CATALOG[0].spec);
  const [preset, setPreset] = useState<string | null>(CATALOG[0].id);
  const [ask, setAsk] = useState("");
  const [tweak, setTweak] = useState("");
  const [parsing, setParsing] = useState(false);
  const [viewId, setViewId] = useState<string | null>(null);
  const [status, setStatus] = useState<Partial<Record<Angle, Status>>>({});
  const [err, setErr] = useState("");
  const [showCard, setShowCard] = useState(false);
  const [textApi, setTextApi] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeErr, setAnalyzeErr] = useState("");

  useEffect(() => {
    serverStatus().then((s) => setTextApi(s.textApi));
  }, []);

  useEffect(() => {
    getClient(id).then((c) => {
      setClient(c ?? null);
      const last = c?.sessions.at(-1);
      if (last) {
        setSpec(last.spec);
        setPreset(null);
        setViewId(last.id);
      }
    });
  }, [id]);

  const runAnalysis = async () => {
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
    } else setAnalyzeErr(r.error === "no-key" ? "ניתוח AI לא מחובר עדיין" : r.error ?? "");
  };

  useEffect(() => {
    if (textApi && client && !client.profile && !analyzing && !analyzeErr) runAnalysis();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textApi, client?.id]);

  const angles = useMemo(() => ANGLES.filter((a) => client?.photos[a.id]), [client]);
  const session = client?.sessions.find((s) => s.id === viewId) ?? null;
  const busy = Object.values(status).some((s) => s === "working") || parsing;
  const manual = Object.values(status).some((s) => s === "manual");

  if (client === undefined) return <p className="muted">טוען…</p>;
  if (client === null) return <p>הלקוח לא נמצא. <a href="/" className="btn">חזרה</a></p>;

  const persist = async (c: Client) => {
    setClient({ ...c });
    await saveClient(c);
  };

  /** One result for one angle: generated from the ORIGINAL photo, then the original face is locked back in. */
  const putResult = async (sessionId: string, angle: Angle, generated: Blob) => {
    const fresh = (await getClient(id))!;
    const s = fresh.sessions.find((x) => x.id === sessionId)!;
    const { blob, locked } = await lockFace(fresh.photos[angle]!, generated);
    s.results[angle] = blob;
    s.locked[angle] = locked;
    await persist(fresh);
    setStatus((st) => ({ ...st, [angle]: "done" }));
  };

  const run = async (useSpec: HaircutSpec) => {
    setErr("");
    setShowCard(false);
    const s: Session = { id: newId(), createdAt: Date.now(), spec: useSpec, results: {}, locked: {}, approved: false };
    const c = (await getClient(id))!;
    c.sessions.push(s);
    await persist(c);
    setViewId(s.id);
    // Front first: it is the one the client judges, and the fastest feedback.
    for (const a of angles) {
      setStatus((st) => ({ ...st, [a.id]: "working" }));
      const r = await generate(c.photos[a.id]!, c.extras, useSpec, a.id, c.profile);
      if (r.ok) await putResult(s.id, a.id, r.blob);
      else if (r.manual) {
        setStatus(Object.fromEntries(angles.map((x) => [x.id, "manual"])));
        return;
      } else {
        setErr(r.error);
        setStatus((st) => ({ ...st, [a.id]: "error" }));
      }
    }
  };

  const applyText = async (text: string, base: HaircutSpec, thenRun: boolean) => {
    if (!text.trim()) return;
    setParsing(true);
    try {
      const { spec: next } = await parseRequest(text, base);
      setSpec(next);
      setPreset(null);
      if (thenRun) await run(next);
    } finally {
      setParsing(false);
    }
  };

  const approve = async () => {
    const c = (await getClient(id))!;
    c.sessions.forEach((s) => (s.approved = s.id === viewId));
    await persist(c);
    setShowCard(true);
  };

  return (
    <div className="stack enter">
      <div className="row spread">
        <div>
          <h1>{client.name}</h1>
          <div className="row">
            {angles.map((a) => (
              <div key={a.id} style={{ width: 44 }} title={a.label}>
                <Img blob={client.photos[a.id]} className="thumb" />
              </div>
            ))}
          </div>
        </div>
        <button className="btn ghost small noprint" onClick={async () => {
          if (!confirm("למחוק את הלקוח ואת כל התמונות שלו מהמכשיר?")) return;
          await deleteClient(id);
          router.push("/");
        }}>מחיקת לקוח</button>
      </div>

      {textApi && (
        <HairAnalysis profile={client.profile} analyzing={analyzing} error={analyzeErr} onRun={runAnalysis}
          onPick={(t) => { setAsk(t); applyText(t, spec, false); }} />
      )}

      {/* 1. Choose the haircut */}
      <section className="panel stack noprint">
        <h2>1. איזו תספורת?</h2>
        <div className="grid g4">
          {CATALOG.map((p) => (
            <button key={p.id} className={`preset ${preset === p.id ? "on" : ""}`} onClick={() => { setPreset(p.id); setSpec(p.spec); }}>
              <b>{p.title}</b>
              <span className="muted small">{p.desc}</span>
            </button>
          ))}
        </div>
        <div className="stack" style={{ gap: 8 }}>
          <span className="muted small">או לתאר במילים, בכתב או בקול:</span>
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <input className="input" value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="למשל: פייד נמוך, למעלה 4 ס״מ עם טקסטורה"
              onKeyDown={(e) => e.key === "Enter" && applyText(ask, spec, false)} />
            <VoiceButton onText={(t) => { setAsk(t); applyText(t, spec, false); }} />
            <button className="btn" disabled={!ask.trim() || parsing} onClick={() => applyText(ask, spec, false)}>עדכן</button>
          </div>
        </div>
        <details>
          <summary className="muted" style={{ cursor: "pointer" }}>כרטיס התספורת (אפשר לכוונן כל פרט)</summary>
          <div style={{ marginTop: 12 }}><SpecEditor spec={spec} onChange={(s) => { setSpec(s); setPreset(null); }} /></div>
        </details>
        <button className="btn primary big" disabled={busy} onClick={() => run(spec)}>
          {busy ? <><span className="spin" /> יוצר…</> : `הצג את התספורת מ-${angles.length} זוויות`}
        </button>
        {err && <div className="notice">שגיאה: {err}</div>}
      </section>

      {/* Manual (free) mode */}
      {manual && session && (
        <section className="panel stack noprint enter">
          <h2>מצב חינמי: יצירה דרך Gemini</h2>
          <ol className="muted small" style={{ margin: 0, paddingInlineStart: 18 }}>
            <li>לכל זווית: לחץ &quot;העתק הוראה&quot; ו&quot;הורד תמונה&quot;.</li>
            <li>פתח את Gemini, הדבק את ההוראה וצרף את התמונה.</li>
            <li>הורד את התמונה ש-Gemini יצר, וחזור לכאן ללחוץ &quot;העלה תוצאה&quot;. האתר ינעל את הפנים המקוריות.</li>
          </ol>
          <a className="btn" href="https://gemini.google.com/app" target="_blank" rel="noreferrer">פתח את Gemini ↗</a>
          <div className="grid g2">
            {angles.map((a) => (
              <ManualAngle key={a.id} angle={a.id} label={a.label} photo={client.photos[a.id]!} spec={session.spec} profile={client.profile}
                done={Boolean(session.results[a.id])} working={status[a.id] === "working"}
                onResult={async (b) => { setStatus((st) => ({ ...st, [a.id]: "working" })); await putResult(session.id, a.id, b); }} />
            ))}
          </div>
        </section>
      )}

      {/* 2. Results */}
      {session && (
        <section className="panel stack">
          <div className="row spread">
            <h2 style={{ margin: 0 }}>2. איך זה ייראה</h2>
            <span className="muted small">{session.spec.name}</span>
          </div>
          <div className="grid g2">
            {angles.map((a) => (
              <div key={a.id} className="stack" style={{ gap: 6 }}>
                {session.results[a.id] ? (
                  <Compare before={client.photos[a.id]} after={session.results[a.id]} />
                ) : (
                  <div className="compare" style={{ display: "grid", placeItems: "center" }}>
                    {status[a.id] === "working" ? <span className="spin" /> : <span className="muted small">ממתין</span>}
                  </div>
                )}
                <div className="row spread">
                  <b className="small">{a.label}</b>
                  {session.results[a.id] && (session.locked[a.id]
                    ? <span className="badge ok">🔒 פנים מקוריות</span>
                    : <span className="badge warn">פנים לא ננעלו בזווית הזו</span>)}
                </div>
              </div>
            ))}
          </div>

          <div className="stack noprint" style={{ gap: 8 }}>
            <span className="muted small">רוצים לשנות משהו? כל שינוי נוצר מחדש מהתמונות המקוריות, כך שהפנים לא משתנות.</span>
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <input className="input" value={tweak} onChange={(e) => setTweak(e.target.value)} placeholder="למשל: קצת יותר קצר למעלה, פייד גבוה יותר"
                onKeyDown={(e) => e.key === "Enter" && applyText(tweak, session.spec, true)} />
              <VoiceButton onText={(t) => { setTweak(t); applyText(t, session.spec, true); }} />
              <button className="btn" disabled={!tweak.trim() || busy} onClick={() => applyText(tweak, session.spec, true)}>שנה</button>
            </div>
          </div>

          <div className="row noprint">
            <button className="btn primary" disabled={busy || !Object.keys(session.results).length} onClick={approve}>✓ זה מה שאני רוצה</button>
            {client.sessions.length > 1 && (
              <select className="select" style={{ width: "auto" }} value={viewId ?? ""} onChange={(e) => { setViewId(e.target.value); setShowCard(false); }}>
                {client.sessions.map((s, i) => (
                  <option key={s.id} value={s.id}>ניסיון {i + 1}: {s.spec.name}{s.approved ? " ✓" : ""}</option>
                ))}
              </select>
            )}
          </div>
        </section>
      )}

      {/* 3. The card for the barber */}
      {showCard && session && <FinalCard client={client} session={session} angles={angles.map((a) => a.id)} />}
    </div>
  );
}

function ManualAngle({ angle, label, photo, spec, profile, done, working, onResult }: {
  angle: Angle; label: string; photo: Blob; spec: HaircutSpec; profile?: HairProfile; done: boolean; working: boolean; onResult: (b: Blob) => void;
}) {
  const url = useObjectUrl(photo);
  const prompt = buildPrompt(spec, angle, profile);
  const [copied, setCopied] = useState(false);
  return (
    <div className="card" style={{ padding: 12 }}>
      <div className="row spread"><b>{label}</b>{done && <span className="badge ok">✓ הועלה</span>}</div>
      <pre className="prompt">{prompt}</pre>
      <div className="row">
        <button className="btn" onClick={async () => { await navigator.clipboard.writeText(prompt); setCopied(true); }}>{copied ? "✓ הועתק" : "העתק הוראה"}</button>
        {url && <a className="btn" href={url} download={`${angle}.jpg`}>הורד תמונה</a>}
        <label className="btn primary">
          {working ? <span className="spin" /> : "העלה תוצאה"}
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
  return (
    <section className="panel stack noprint enter">
      <div className="row spread">
        <h2 style={{ margin: 0 }}>ניתוח השיער</h2>
        <button className="btn small" disabled={analyzing} onClick={onRun}>
          {analyzing ? <><span className="spin" /> מנתח…</> : profile ? "נתח שוב" : "נתח תמונות"}
        </button>
      </div>
      {error && <div className="notice">הניתוח נכשל: {error}</div>}
      {profile && (
        <>
          <div className="grid g4 small">
            {[
              ["צבע", profile.hairColor],
              ["מרקם", profile.texture],
              ["צפיפות", profile.density],
              ["אורך היום", profile.currentLength],
              ["קו שיער", profile.hairline],
              ["מבנה פנים", profile.faceShape],
              ["זקן", profile.beard],
            ].filter(([, v]) => v).map(([k, v]) => (
              <div key={k}><span className="muted">{k}: </span>{v}</div>
            ))}
          </div>
          {profile.photoIssues.length > 0 && (
            <div className="notice small">
              {profile.photoIssues.map((p, i) => <div key={i}>{label(p.angle)}: {p.issue}</div>)}
            </div>
          )}
          {profile.recommendations.length > 0 && (
            <div className="stack" style={{ gap: 6 }}>
              <span className="muted small">הצעות שמתאימות ללקוח (לחיצה ממלאת את הבקשה):</span>
              <div className="row">
                {profile.recommendations.map((r) => <button key={r} className="btn small" onClick={() => onPick(r)}>{r}</button>)}
              </div>
            </div>
          )}
        </>
      )}
      <span className="muted small">הניתוח רץ על המפתח החינמי של Gemini. בשכבה החינמית גוגל רשאית להשתמש בתמונות לשיפור המוצרים שלה.</span>
    </section>
  );
}

function FinalCard({ client, session, angles }: { client: Client; session: Session; angles: Angle[] }) {
  const s = session.spec;
  const share = async () => {
    const files = angles.filter((a) => session.results[a]).map((a) => new File([session.results[a]!], `${client.name}-${a}.jpg`, { type: "image/jpeg" }));
    const text = `${client.name}: ${s.name}`;
    if (navigator.canShare?.({ files })) await navigator.share({ files, text });
    else window.print();
  };
  return (
    <section className="panel stack enter">
      <div className="row spread">
        <h2 style={{ margin: 0 }}>3. כרטיס לספר</h2>
        <div className="row noprint">
          <button className="btn" onClick={share}>שליחה ללקוח</button>
          <button className="btn" onClick={() => window.print()}>הדפסה</button>
        </div>
      </div>
      <div className="grid g4">
        {angles.map((a) => session.results[a] && (
          <div key={a}><Img blob={session.results[a]} className="thumb" /><div className="small muted">{ANGLES.find((x) => x.id === a)?.label}</div></div>
        ))}
      </div>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <tbody>
          {[
            ["תספורת", s.name],
            ["צדדים", `${SIDES_HE[s.sides]}${s.sidesGuardMm ? `, מכונה ${s.sidesGuardMm} מ״מ` : ", על העור"}`],
            ["למעלה", `${s.topLengthCm} ס״מ, ${TOP_HE[s.topStyle]}${s.stripWidthCm && s.topStyle === "mohawk-strip" ? `, פס ברוחב ${s.stripWidthCm} ס״מ` : ""}`],
            ["עורף", BACK_HE[s.back]],
            ["קווים", s.lineUp ? "קווים חדים" : "טבעי"],
            ["הערות", s.notes || "—"],
          ].map(([k, v]) => (
            <tr key={k} style={{ borderTop: "1px solid var(--line)" }}>
              <td style={{ padding: "8px 0", width: 90 }} className="muted">{k}</td>
              <td style={{ padding: "8px 0" }}>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
