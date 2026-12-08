import { QUICK, scoreColor } from "@/lib/categories";

export default function Slider({ name, label, low, high, hint, value, touched, onChange }: {
  name: string; label: string; low: string; high: string; hint?: string; value: number; touched: boolean; onChange: (v: number) => void;
}) {
  const c = touched ? scoreColor(value) : "var(--faint)";
  return (
    <div className="slider">
      <div className="head">
        <label htmlFor={`s-${name}`}>{label}</label>
        <span className={`v${touched ? " pop" : ""}`} key={touched ? value : "x"} style={{ color: c }}>{touched ? value : "–"}</span>
      </div>
      {hint && <div className="hint">{hint}</div>}
      <div className="quick" role="group" aria-label={`Quick ${label.toLowerCase()} score`}>
        {QUICK.map((q) => (
          <button key={q.v} type="button" className={touched && Math.abs(value - q.v) < 10 ? "on" : ""}
            style={{ ["--c" as string]: scoreColor(q.v) }} onClick={() => onChange(q.v)} aria-label={`${q.label}, ${q.v}`}>
            {q.label}
          </button>
        ))}
      </div>
      <input id={`s-${name}`} type="range" name={name} min={1} max={100} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ ["--c" as string]: c, ["--p" as string]: `${value}%` }} />
      <div className="ends"><span>{low}</span><span>{high}</span></div>
    </div>
  );
}
