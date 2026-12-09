import { CATEGORIES, scoreColor } from "@/lib/categories";
import type { PlayerStats } from "@/lib/session";

// Four-point shape of a player's scores (top: toxicity, right: teamwork, bottom: comms, left: skill).
// An optional second player is drawn as an outline for comparisons.
type Scores = Pick<PlayerStats, "toxicity" | "teamwork" | "comms" | "skill" | "overall">;

const R = 80;
const C = 100;
const ANG = [-90, 0, 90, 180].map((d) => (d * Math.PI) / 180);
const pt = (i: number, v: number) => [C + Math.cos(ANG[i]) * R * (v / 100), C + Math.sin(ANG[i]) * R * (v / 100)];
const poly = (p: Scores) => CATEGORIES.map((c, i) => pt(i, Math.max(4, p[c.key] ?? 0)).map((n) => n.toFixed(1)).join(",")).join(" ");

export default function Radar({ p, vs, size = 200 }: { p: Scores; vs?: Scores; size?: number }) {
  const col = scoreColor(p.overall);
  return (
    <svg className="radar" viewBox="-28 -8 256 216" width={size} height={size * 216 / 256} role="img"
      aria-label={CATEGORIES.map((c) => `${c.label} ${p[c.key] ?? "none"}`).join(", ")}>
      {[25, 50, 75, 100].map((v) => (
        <polygon key={v} points={[0, 1, 2, 3].map((i) => pt(i, v).join(",")).join(" ")} className="ring" />
      ))}
      {[0, 1, 2, 3].map((i) => { const [x, y] = pt(i, 100); return <line key={i} x1={C} y1={C} x2={x} y2={y} className="ring" />; })}
      {vs && <polygon points={poly(vs)} className="shape vs" />}
      <polygon points={poly(p)} className="shape" style={{ ["--c" as string]: vs ? "var(--accent)" : col }} />
      {CATEGORIES.map((c, i) => {
        const [x, y] = pt(i, 122);
        return (
          <text key={c.key} x={x} y={y + 4} textAnchor={i === 1 ? "start" : i === 3 ? "end" : "middle"} className="axis">
            {c.label.toUpperCase()}
          </text>
        );
      })}
    </svg>
  );
}
