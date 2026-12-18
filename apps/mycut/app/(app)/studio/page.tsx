"use client";
import { useEffect, useState } from "react";
import { listClients } from "@/lib/db";
import { serverStatus } from "@/lib/client-api";
import { getCode, setCode, storeStatus, syncAll } from "@/lib/sync";
import type { Client } from "@/lib/types";
import { Img } from "@/components/Img";

export default function Home() {
  const [clients, setClients] = useState<Client[] | null>(null);
  const [api, setApi] = useState<boolean | null>(null);
  const [q, setQ] = useState("");
  const [store, setStore] = useState<"off" | "no-code" | "bad-code" | "on" | "syncing" | "failed" | null>(null);
  const [code, setCodeText] = useState("");
  const sync = async () => {
    const st = await storeStatus();
    if (st !== "on") return setStore(st);
    setStore("syncing");
    const r = await syncAll();
    if (r.pulled) setClients(await listClients());
    setStore(r.ok ? "on" : "failed");
  };
  useEffect(() => {
    listClients().then(setClients);
    serverStatus().then((s) => setApi(s.imageApi));
    setCodeText(getCode());
    sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const shown = (clients ?? []).filter((c) => !q || c.name.includes(q) || c.phone?.includes(q));

  return (
    <div className="stack enter">
      <div className="row spread">
        <div>
          <h1>הלקוחות שלי</h1>
          <p className="muted" style={{ margin: 0 }}>רואים את התספורת על הראש של הלקוח, לפני שחותכים.</p>
        </div>
        
      </div>

      {api === false && (
        <div className="notice">
          ההדמיה נוצרת כרגע בשלבים ידניים (העתק והדבק), והפנים המקוריות נשמרות.
        </div>
      )}

      {clients && clients.length > 3 && (
        <input className="input" placeholder="חיפוש לפי שם או טלפון" value={q} onChange={(e) => setQ(e.target.value)} />
      )}

      {clients === null ? (
        <p className="muted">טוען…</p>
      ) : clients.length === 0 ? (
        <div className="panel" style={{ textAlign: "center", padding: 40 }}>
          <h2>עוד אין לקוחות</h2>
          <p className="muted">גברים ונשים. מצלמים 3 תמונות של הראש, בוחרים תספורת, ורואים את התוצאה מכל הצדדים.</p>
          <a href="/client/new" className="btn primary">להתחיל עם הלקוח הראשון</a>
        </div>
      ) : (
        <div className="grid g4">
          {shown.map((c) => (
            <a key={c.id} href={`/client/${c.id}`} className="card enter">
              <Img blob={c.sessions.at(-1)?.results.front ?? c.photos.front} className="thumb" />
              <div style={{ padding: 10 }}>
                <b>{c.name}</b>
                <div className="muted small">
                  {new Date(c.createdAt).toLocaleDateString("he-IL")} · {c.sessions.length} ניסיונות
                </div>
              </div>
            </a>
          ))}
        </div>
      )}
      {(store === "no-code" || store === "bad-code") && (
        <form className="panel stack" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); setCode(code); sync(); }}>
          <b>גיבוי הלקוחות</b>
          <span className="muted small">מקלידים את הקוד האישי פעם אחת, והלקוחות נשמרים גם מחוץ למכשיר ומופיעים בכל מכשיר שבו מקלידים אותו.</span>
          <div className="row" style={{ gap: 8 }}>
            <input className="input" type="password" autoComplete="off" placeholder="הקוד האישי" value={code} onChange={(e) => setCodeText(e.target.value)} style={{ flex: 1 }} />
            <button className="btn primary" disabled={code.trim().length < 6}>שמירה</button>
          </div>
          {store === "bad-code" && <span className="small" style={{ color: "var(--danger, #e66)" }}>הקוד לא נכון.</span>}
        </form>
      )}
      <p className="muted small">
        {store === "on" ? "כל הלקוחות מגובים. התמונות פרטיות ונגישות רק עם הקוד האישי."
          : store === "syncing" ? "מגבה את הלקוחות…"
          : store === "failed" ? "הגיבוי לא הושלם. ננסה שוב בכניסה הבאה; הכול שמור במכשיר."
          : "התמונות שמורות כרגע רק במכשיר הזה."}
      </p>
    </div>
  );
}
