import type { BarberPlan, ZoneId } from "@/lib/barber";

// A side view of the head, split into the zones a barber works in. Each zone shows its clipper number.
const HEAD = "M92 58C72 80 68 100 70 120L58 146L70 152L68 166L72 184Q80 200 104 197L132 184L136 232H196L194 180C222 158 230 104 206 68C184 34 124 26 92 58Z";
const HAIR = "M90 60C124 24 186 34 208 70C230 106 222 158 194 182L168 182C168 160 160 148 148 146L140 126L128 132L112 96Z";
const BEARD = "M112 132L128 136L134 184L104 197Q80 200 72 184L70 168L84 170Q100 168 108 152Z";
const ZONE_Y: Record<BarberPlan["fadeHeight"], number> = { none: 124, low: 142, mid: 122, high: 100 };

export function BarberMap({ plan }: { plan: BarberPlan }) {
  const z = Object.fromEntries(plan.zones.map((x) => [x.id, x])) as Record<ZoneId, BarberPlan["zones"][number]>;
  const ridge = 84; // where the top ends and the sides begin
  const split = ZONE_Y[plan.fadeHeight];
  const fill = (id: ZoneId) => `rgba(232,176,74,${z[id].shade})`;
  const Mark = ({ x, y, id }: { x: number; y: number; id: ZoneId }) => (
    <g>
      <circle cx={x} cy={y} r="13" fill="#0c0c0e" stroke="var(--accent)" strokeWidth="1.5" />
      <text x={x} y={y + 4.5} textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--text)" style={{ direction: "ltr" }}>{z[id].mark}</text>
    </g>
  );
  const Steps = () => plan.steps.length > 0 && (
    <ol className="bm-steps">{plan.steps.map((t, i) => <li key={i}>{t}</li>)}</ol>
  );
  if (!plan.map) {
    return (
      <div className="barbermap nomap">
        <ul>
          {plan.zones.map((zone) => (
            <li key={zone.id}><span><b>{zone.label}</b><br /><span className="muted">{zone.value}</span></span></li>
          ))}
        </ul>
        <div className="bm-notes"><b className="small">סדר העבודה</b><Steps />{plan.notes.length > 0 && <p className="muted small">{plan.notes.join(" ")}</p>}</div>
      </div>
    );
  }
  return (
    <div className="barbermap">
      <svg viewBox="40 20 210 220" role="img" aria-label="מפת מספרי מכונה לפי אזור בראש">
        <defs>
          <clipPath id="hair"><path d={HAIR} /></clipPath>
        </defs>
        <path d={HEAD} fill="#26262d" stroke="var(--line)" strokeWidth="1.5" />
        <g clipPath="url(#hair)">
          <rect x="40" y="20" width="210" height={ridge - 20} fill={fill("top")} />
          <rect x="40" y={ridge} width="210" height={split - ridge} fill={fill("upper")} />
          <rect x="40" y={split} width="210" height="60" fill={fill("lower")} />
          <rect x="150" y="160" width="100" height="40" fill={fill("nape")} />
          <line x1="40" x2="250" y1={ridge} y2={ridge} stroke={plan.hardStep ? "var(--text)" : "rgba(12,12,14,.55)"} strokeWidth={plan.hardStep ? 3 : 1.2} />
          {!plan.hardStep && <line x1="40" x2="250" y1={split} y2={split} stroke="rgba(12,12,14,.55)" strokeWidth="1.2" strokeDasharray="4 4" />}
        </g>
        <path d={HAIR} fill="none" stroke="var(--accent)" strokeOpacity=".5" strokeWidth="1.2" />
        <path d={BEARD} fill={fill("beard")} stroke="var(--accent)" strokeOpacity=".4" strokeWidth="1" strokeDasharray={z.beard.mark === "=" ? "3 3" : undefined} />
        <ellipse cx="138" cy="150" rx="9" ry="14" fill="#26262d" stroke="var(--line)" strokeWidth="1.5" />
        <Mark x={150} y={58} id="top" />
        <Mark x={186} y={(ridge + split) / 2 + 2} id="upper" />
        <Mark x={196} y={Math.min(158, split + 18)} id="lower" />
        <Mark x={180} y={190} id="nape" />
        <Mark x={96} y={176} id="beard" />
      </svg>
      <ul>
        {plan.zones.map((zone) => (
          <li key={zone.id}>
            <span className="mk">{zone.mark}</span>
            <span><b>{zone.label}</b><br /><span className="muted">{zone.value}</span></span>
          </li>
        ))}
      </ul>
      <div className="bm-notes"><b className="small">סדר העבודה</b><Steps />{plan.notes.length > 0 && <p className="muted small">{plan.notes.join(" ")}</p>}</div>
    </div>
  );
}
