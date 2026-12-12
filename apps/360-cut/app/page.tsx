"use client";
import { useEffect, useState } from "react";
import { listClients } from "@/lib/db";
import { serverStatus } from "@/lib/client-api";
import type { Client } from "@/lib/types";
import { Img } from "@/components/Img";

export default function Home() {
  const [clients, setClients] = useState<Client[] | null>(null);
  const [api, setApi] = useState<boolean | null>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    listClients().then(setClients);
    serverStatus().then((s) => setApi(s.imageApi));
  }, []);
  const shown = (clients ?? []).filter((c) => !q || c.name.includes(q) || c.phone?.includes(q));

  return (
    <div className="stack enter">
      <div className="row spread">
        <div>
          <h1>הלקוחות שלי</h1>
          <p className="muted" style={{ margin: 0 }}>רואים את התספורת על הראש של הלקוח, לפני שחותכים.</p>
        </div>
        <a href="/client/new" className="btn primary">+ לקוח חדש</a>
      </div>

      {api === false && (
        <div className="notice">
          מצב חינמי: התמונות נוצרות דרך Gemini באתר שלו (העתק-הדבק), והאתר נועל את הפנים המקוריות. לחיבור אוטומטי צריך להוסיף מפתח Gemini בהגדרות.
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
          <p className="muted">מצלמים 3–4 תמונות של הראש, בוחרים תספורת, ורואים את התוצאה מכל הצדדים.</p>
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
      <p className="muted small">כל התמונות נשמרות רק על המכשיר הזה, לא בשרת.</p>
    </div>
  );
}
