import type { Metadata } from "next";
import Link from "next/link";
import Radar from "@/components/Radar";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIES, cleanName, profileHref, scoreColor, verdict } from "@/lib/categories";
import type { PlayerStats } from "@/lib/session";

export const dynamic = "force-dynamic";

type SP = { searchParams: Promise<{ a?: string; b?: string }> };

export async function generateMetadata({ searchParams }: SP): Promise<Metadata> {
  const { a, b } = await searchParams;
  const A = cleanName(a), B = cleanName(b);
  return { title: A && B ? `${A} vs ${B}` : "Compare players" };
}

async function find(supabase: Awaited<ReturnType<typeof createClient>>, name: string) {
  if (name.length < 3) return null;
  const escaped = name.replace(/[\\%_]/g, (m) => "\\" + m);
  const { data } = await supabase.from("player_stats").select("*").ilike("epic_name", escaped).limit(1);
  return ((data ?? []) as PlayerStats[])[0] ?? null;
}

export default async function Compare({ searchParams }: SP) {
  const sp = await searchParams;
  const a = cleanName(sp.a), b = cleanName(sp.b);
  const supabase = await createClient();
  const [A, B] = await Promise.all([find(supabase, a), find(supabase, b)]);
  const ready = A && B && A.rating_count > 0 && B.rating_count > 0;

  const missing = (n: string, p: PlayerStats | null) =>
    n.length >= 3 && (!p || p.rating_count === 0) ? <p className="small" style={{ margin: "4px 0 0", color: "var(--bad)" }}>No ratings found for “{n}”.</p> : null;

  let aWins = 0, bWins = 0;
  if (ready) for (const c of CATEGORIES) {
    if ((A[c.key] ?? 0) > (B[c.key] ?? 0)) aWins++;
    else if ((B[c.key] ?? 0) > (A[c.key] ?? 0)) bWins++;
  }
  const winner = ready ? ((A.overall ?? 0) === (B.overall ?? 0) ? null : (A.overall ?? 0) > (B.overall ?? 0) ? A : B) : null;

  return (
    <>
      <section className="hero">
        <span className="label">Head to head</span>
        <h1>Compare <span className="hl">players</span></h1>
        <p className="lede">Put two players side by side. Who’s the better teammate?</p>
      </section>

      <form action="/compare" method="get" className="panel cut vsform">
        <label className="stack" style={{ gap: 4 }}>
          <span className="label">Player 1</span>
          <input name="a" defaultValue={a} placeholder="Epic name" required minLength={3} maxLength={32} autoComplete="off" autoCapitalize="off" spellCheck={false} />
          {missing(a, A)}
        </label>
        <span className="vsdot" aria-hidden="true">VS</span>
        <label className="stack" style={{ gap: 4 }}>
          <span className="label">Player 2</span>
          <input name="b" defaultValue={b} placeholder="Epic name" required minLength={3} maxLength={32} autoComplete="off" autoCapitalize="off" spellCheck={false} autoFocus={!!a && !b} />
          {missing(b, B)}
        </label>
        <button className="btn full" type="submit">Compare</button>
      </form>

      {ready && (
        <section className="panel cut vs">
          <div className="vshead">
            {[A, B].map((p, i) => (
              <Link key={p.player_id} href={profileHref(p.epic_name)} className={`vsname${i ? " r" : ""}`}>
                <span className="n">{p.epic_name}</span>
                <span className="o" style={{ color: scoreColor(p.overall) }}>{p.overall}</span>
                <span className="tiny faint">{verdict(p.overall)} · {p.rating_count} ratings</span>
              </Link>
            ))}
          </div>
          <div className="vsrows">
            {CATEGORIES.map((c) => {
              const x = A[c.key] ?? 0, y = B[c.key] ?? 0;
              return (
                <div key={c.key} className="vsrow">
                  <span className={`v${x > y ? " win" : ""}`} style={{ color: scoreColor(x) }}>{x}</span>
                  <span className="bars">
                    <span className="bar l"><i style={{ ["--w" as string]: `${x}%`, ["--c" as string]: x >= y ? "var(--accent)" : "var(--s3)" }} /></span>
                    <span className="k">{c.label}</span>
                    <span className="bar"><i style={{ ["--w" as string]: `${y}%`, ["--c" as string]: y >= x ? "var(--link)" : "var(--s3)" }} /></span>
                  </span>
                  <span className={`v${y > x ? " win" : ""}`} style={{ color: scoreColor(y) }}>{y}</span>
                </div>
              );
            })}
          </div>
          <div className="vsfoot">
            <Radar p={A} vs={B} size={220} />
            <div className="stack" style={{ gap: 6 }}>
              <span className="row small" style={{ gap: 14 }}>
                <span className="key a">{A.epic_name}</span><span className="key b">{B.epic_name}</span>
              </span>
              <h3 style={{ textTransform: "uppercase" }}>
                {winner ? <>{winner.epic_name} wins</> : <>Dead even</>}
              </h3>
              <span className="small muted">
                {A.epic_name} takes {aWins} of 4 categories, {B.epic_name} takes {bWins}.
              </span>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
