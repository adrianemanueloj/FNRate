"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { submitRating, type RateState } from "@/app/actions";
import { CATEGORIES, scoreColor, verdict } from "@/lib/categories";
import { IconPlus } from "@/components/Icons";
import Slider from "@/components/Slider";

export default function RateForm({ name, leftToday, limit }: { name: string; leftToday: number; limit: number }) {
  const [state, action, pending] = useActionState<RateState, FormData>(submitRating, {});
  const [vals, setVals] = useState<Record<string, number>>({ toxicity: 50, teamwork: 50, comms: 50, skill: 50 });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [open, setOpen] = useState<string[]>([]);
  const [text, setText] = useState<Record<string, string>>({});
  // Keep a draft on this device so a closed tab or a sign-in detour doesn't lose your answers.
  const draftKey = `fnrate:draft:${name.toLowerCase()}`;
  const loaded = useRef(false);
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) || "null");
      if (d && Date.now() - d.at < 86400e3) { setVals(d.vals); setTouched(d.touched); setText(d.text); setOpen(d.open); }
    } catch { /* ignore */ }
    loaded.current = true;
  }, [draftKey]);
  useEffect(() => {
    if (!loaded.current) return;
    try { localStorage.setItem(draftKey, JSON.stringify({ at: Date.now(), vals, touched, text, open })); } catch { /* ignore */ }
  }, [draftKey, vals, touched, text, open]);

  const set = (k: string) => (v: number) => { setVals((o) => ({ ...o, [k]: v })); setTouched((o) => ({ ...o, [k]: true })); };
  const done = CATEGORIES.filter((c) => touched[c.key]).length;
  const overall = Math.round(CATEGORIES.reduce((sum, c) => sum + vals[c.key], 0) / CATEGORIES.length);

  function addTag(k: string, tag: string) {
    setOpen((o) => (o.includes(k) ? o : [...o, k]));
    setText((o) => {
      const cur = (o[k] ?? "").trim();
      if (cur.toLowerCase().includes(tag.toLowerCase())) return o;
      const next = cur ? `${cur.replace(/[.!]?$/, ".")} ${tag}.` : `${tag}.`;
      return { ...o, [k]: next.slice(0, 500) };
    });
  }

  return (
    <form action={action} className="stack rateform" style={{ gap: 18 }}
      onSubmit={() => { try { localStorage.removeItem(draftKey); } catch { /* ignore */ } }}>
      <input type="hidden" name="epic_name" value={name} />
      <div className="spread small muted">
        <span>{leftToday} of {limit} ratings left today</span>
        <span className="dots" aria-label={`${done} of 4 scored`}>
          {CATEGORIES.map((c) => <i key={c.key} className={touched[c.key] ? "on" : ""} />)}
        </span>
      </div>

      <section className="panel cut" style={{ paddingBlock: 6 }}>
        {CATEGORIES.map((c) => (
          <div key={c.key} className={`rate-item${touched[c.key] ? " done" : ""}`}>
            <Slider name={c.key} label={c.label} low={c.low} high={c.high} hint={c.ask} value={vals[c.key]} touched={!!touched[c.key]} onChange={set(c.key)} />
            <div className="tags" role="group" aria-label={`${c.label} review tags`}>
              {c.tags.map((t) => {
                const used = (text[c.key] ?? "").toLowerCase().includes(t.toLowerCase());
                return (
                  <button key={t} type="button" className={`tag${used ? " on" : ""}`} onClick={() => addTag(c.key, t)} aria-pressed={used}>{t}</button>
                );
              })}
            </div>
            {open.includes(c.key) ? (
              <div>
                <textarea id={`r-${c.key}`} name={`review_${c.key}`} maxLength={500}
                  placeholder={`Your ${c.label.toLowerCase()} review (optional)`} value={text[c.key] ?? ""}
                  onChange={(e) => setText((o) => ({ ...o, [c.key]: e.target.value }))} />
                <div className="counter">{(text[c.key] ?? "").length}/500</div>
              </div>
            ) : (
              <button type="button" className="addrev" onClick={() => setOpen([...open, c.key])}>
                <IconPlus /> Write a {c.label.toLowerCase()} review
              </button>
            )}
          </div>
        ))}
      </section>

      {state.error && <div className="notice err" role="alert">{state.error}</div>}
      <p className="small faint" style={{ margin: 0 }}>You can only rate each player once. Keep reviews about how they played. Slurs are blocked and anyone can report a review.</p>

      <div className="submitbar" aria-live="polite">
        <span className="stack" style={{ gap: 0, minWidth: 0 }}>
          <span className="label">Overall</span>
          <span className="tiny faint">{done === 0 ? "Pick a score for each" : done < 4 ? `${4 - done} left at 50` : verdict(overall)}</span>
        </span>
        <span className="num ov" style={{ color: done === 0 ? "var(--faint)" : scoreColor(overall) }}>{done === 0 ? "–" : overall}</span>
        <button className="btn" type="submit" disabled={pending || done === 0}>{pending ? "Saving…" : "Submit"}</button>
      </div>
    </form>
  );
}
