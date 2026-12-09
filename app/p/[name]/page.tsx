import type { Metadata } from "next";
import Link from "next/link";
import ScoreBlock from "@/components/ScoreBlock";
import StatRows from "@/components/StatRows";
import ReviewItem from "@/components/ReviewItem";
import Badge from "@/components/Badge";
import ShareButton from "@/components/ShareButton";
import Radar from "@/components/Radar";
import PlayerRow from "@/components/PlayerRow";
import RecentTracker from "@/components/RecentTracker";
import { IconArrowDown, IconArrowUp, IconPin, IconThumb, IconTrophy, IconVs } from "@/components/Icons";
import { createClient } from "@/lib/supabase/server";
import { getUserAndPinned, type PlayerStats, type RatingStatus, type Review } from "@/lib/session";
import { CATEGORIES, LEADERBOARDS, catLabel, tagSummary, isCategory, profileHref, scoreColor, verdict, type CategoryKey } from "@/lib/categories";
import { isValidName, nameFromParam } from "@/lib/names";
import { pinPlayer } from "@/app/actions";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ name: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const name = nameFromParam((await params).name);
  if (!isValidName(name)) return { title: "Player not found" };
  const supabase = await createClient();
  const { data: p } = await supabase.from("player_stats").select("*").eq("epic_name", name).maybeSingle<PlayerStats>();
  if (!p || !p.rating_count) return { title: `${name} on FNRate`, description: `Nobody has rated ${name} yet. Played with them? Be the first.` };
  const desc = `${p.overall}/100 overall from ${p.rating_count} players. Toxicity ${p.toxicity}, teamwork ${p.teamwork}, comms ${p.comms}, skill ${p.skill}.`;
  return { title: `${p.epic_name}: ${p.overall}/100`, description: desc, openGraph: { title: `${p.epic_name} on FNRate`, description: desc } };
}

export default async function ProfilePage({
  params,
  searchParams,
}: Params & { searchParams: Promise<{ cat?: string; sort?: string; rated?: string; reported?: string; err?: string }> }) {
  const name = nameFromParam((await params).name);
  const sp = await searchParams;

  if (!isValidName(name)) {
    return (
      <section className="hero">
        <h1>Player not found</h1>
        <p className="lede">Epic names are 3 to 32 characters. Try searching instead.</p>
        <Link className="btn" href="/search">Search players</Link>
      </section>
    );
  }

  const { supabase, user, pinned } = await getUserAndPinned();
  const esc = (v: string) => v.replace(/[\\%_]/g, (m) => "\\" + m);
  let { data: player } = await supabase.from("player_stats").select("*").eq("epic_name", name).maybeSingle<PlayerStats>();
  if (!player) {
    // Links typed with different capitals still find the player.
    const { data } = await supabase.from("player_stats").select("*").ilike("epic_name", esc(name)).limit(1);
    player = ((data ?? []) as PlayerStats[])[0] ?? null;
  }

  if (!player || player.rating_count === 0) {
    const n = player?.epic_name ?? name;
    const { data: like } = await supabase.from("player_stats").select("*").gt("rating_count", 0)
      .ilike("epic_name", `%${esc(n.slice(0, 4))}%`).order("rating_count", { ascending: false }).limit(5);
    const similar = ((like ?? []) as PlayerStats[]).filter((p) => p.epic_name.toLowerCase() !== n.toLowerCase());
    return (
      <>
        <section className="hero">
          <span className="label">No ratings yet</span>
          <h1 style={{ wordBreak: "break-all", textTransform: "none" }}>{n}</h1>
          <p className="lede">Nobody has rated {n} yet. If you played with them, your rating will be the first thing people see.</p>
          <Link className="btn full" href={`/rate/${encodeURIComponent(n)}`}>Rate {n}</Link>
        </section>
        {similar.length > 0 && (
          <section>
            <div className="sec-head"><h2>Did you mean</h2></div>
            <div className="panel flush">{similar.map((p) => <PlayerRow key={p.player_id} p={p} />)}</div>
          </section>
        )}
      </>
    );
  }

  const cat: CategoryKey | "all" = isCategory(sp.cat) ? sp.cat : "all";
  const sort = sp.sort === "new" ? "new" : "top";
  const [{ data: all }, statusRes, votesRes, below, rated, ...boards] = await Promise.all([
    supabase.from("public_reviews").select("*").eq("player_id", player.player_id).order("created_at", { ascending: false }).limit(200),
    user ? supabase.rpc("my_rating_status", { p_epic_name: player.epic_name }) : Promise.resolve({ data: null }),
    user ? supabase.rpc("my_helpful_votes", { p_player_id: player.player_id }) : Promise.resolve({ data: null }),
    supabase.from("player_stats").select("player_id", { count: "exact", head: true }).gt("rating_count", 0).lt("overall", player.overall ?? 0),
    supabase.from("player_stats").select("player_id", { count: "exact", head: true }).gt("rating_count", 0),
    ...LEADERBOARDS.map((b) => supabase.rpc("leaderboard", { p_kind: b.key, p_limit: 100 })),
  ]);
  const reviews = (all ?? []) as Review[];
  const status = (statusRes.data ?? {}) as RatingStatus;
  const voted = new Set((votesRes.data ?? []) as string[]);
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c.key, reviews.filter((r) => r.category === c.key).length]));
  const shown = reviews.filter((r) => cat === "all" || r.category === cat)
    .sort((a, b) => sort === "new" ? b.created_at.localeCompare(a.created_at) : b.helpful - a.helpful || b.created_at.localeCompare(a.created_at));
  const said = tagSummary(reviews);
  const best = [...reviews].sort((a, b) => b.helpful - a.helpful || b.body.length - a.body.length)[0];
  const isMine = pinned?.player_id === player.player_id;
  const base = profileHref(player.epic_name);
  const here = `${base}?cat=${cat}&sort=${sort}`;

  // Where they sit on each board (top 100 only), and how they compare to everyone rated.
  const ranks = LEADERBOARDS.map((b, i) => {
    const list = ((boards[i]?.data ?? []) as PlayerStats[]);
    return { ...b, rank: list.findIndex((x) => x.player_id === player.player_id) + 1 };
  }).filter((b) => b.rank > 0 && b.rank <= 10 && (b.key !== "toxic" || (player.toxicity ?? 100) < 50));
  const totalRated = rated.count ?? 0;
  const pct = totalRated >= 5 && below.count != null ? Math.round((below.count / (totalRated - 1 || 1)) * 100) : null;
  const sorted = CATEGORIES.map((c) => ({ ...c, v: player[c.key] ?? 0 })).sort((a, b) => b.v - a.v);
  const strong = sorted[0];
  const weak = sorted[sorted.length - 1];

  return (
    <>
      <RecentTracker name={player.epic_name} overall={player.overall} />
      {sp.rated && (
        <section className="saved" role="status">
          <span className="tick" aria-hidden="true">✓</span>
          <span className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
            <b>Rating saved</b>
            <span className="small muted">
              {status.left_today != null ? `${status.left_today} of ${status.daily_limit ?? 3} ratings left today.` : "Thanks for helping other players."}
            </span>
          </span>
          {(status.left_today ?? 1) > 0 && <Link className="btn sm" href="/search">Rate another</Link>}
        </section>
      )}
      {sp.reported && <div className="notice ok">Reported. A review is hidden after 3 reports.</div>}
      {sp.err && <div className="notice err">{sp.err}</div>}

      <div className="pgrid wide">
      <div className="pcol">
      <section className="stack" style={{ gap: 6 }}>
        <div className="row" style={{ gap: 8 }}>
          {isMine && <span className="chip"><IconPin /> My account</span>}
          {player.badge && <Badge />}
        </div>
        <h1 style={{ wordBreak: "break-all", textTransform: "none", fontSize: "clamp(34px, 9vw, 50px)" }}>{player.epic_name}</h1>
      </section>

      {(ranks.length > 0 || pct != null) && (
        <div className="row ranks" style={{ gap: 8, marginTop: -14 }}>
          {ranks.map((r) => (
            <Link key={r.key} href={`/leaderboards?tab=${r.key}`} className={`rankchip t-${r.key}`}>
              <IconTrophy /> #{r.rank} {r.label}
            </Link>
          ))}
          {pct != null && <span className="chip">Better than {pct}% of rated players</span>}
        </div>
      )}

      <section className="panel cut scorepanel">
        <ScoreBlock value={player.overall} count={player.rating_count} />
        <div className="split">
          <StatRows p={player} active={cat === "all" ? undefined : cat} />
          <div className="radarbox">
            <Radar p={player} />
            {player.rating_count > 0 && strong.v !== weak.v && (
              <div className="sw">
                <span><IconArrowUp style={{ color: scoreColor(strong.v) }} />Best at <b>{strong.label}</b></span>
                <span><IconArrowDown style={{ color: scoreColor(weak.v) }} />Weakest at <b>{weak.label}</b></span>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="stack">
        {isMine ? null : status.already_rated ? (
          <div className="notice">You rated {player.epic_name} already. Each player can only be rated once by you.</div>
        ) : (
          <Link className="btn full" href={`/rate/${encodeURIComponent(player.epic_name)}`}>Rate {player.epic_name}</Link>
        )}
        <div className="trio">
          <Link className="btn ghost full" href={`/compare?a=${encodeURIComponent(player.epic_name)}`}><IconVs />Compare</Link>
          <ShareButton title={`${player.epic_name} on FNRate: ${player.overall}/100 (${verdict(player.overall)})`} />
          {user && (
            <form action={pinPlayer}>
              <input type="hidden" name="player_id" value={isMine ? "" : player.player_id} />
              <input type="hidden" name="back" value={profileHref(player.epic_name)} />
              <button className="btn ghost full" type="submit"><IconPin />{isMine ? "Unpin" : "This is me"}</button>
            </form>
          )}
        </div>
      </div>
      </div>

      <div className="pcol">
      {said.length > 0 && (
        <section aria-label="What players say">
          <div className="sec-head"><h2>What players say</h2></div>
          <div className="said">
            {said.map((t) => (
              <Link key={t.tag} href={`${base}?cat=${t.cat}#reviews`} scroll={false} className={`saytag${t.neg ? " neg" : ""}`}>
                {t.tag}<span className="n">×{t.n}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {best && (
        <section aria-label="Top review">
          <div className="topreview">
            <q>{best.body}</q>
            <div className="meta">
              <span className="chip">{catLabel(best.category)}</span>
              {best.helpful > 0 ? <span className="row" style={{ gap: 4 }}><IconThumb />{best.helpful} found this helpful</span> : <span>Top review</span>}
            </div>
          </div>
        </section>
      )}

      <section id="reviews" style={{ scrollMarginTop: 70 }}>
        <div className="sec-head"><h2>Reviews</h2><span className="small faint">{reviews.length} total</span></div>
        <nav className="tabs" aria-label="Review category">
          {[{ key: "all", label: "All" }, ...CATEGORIES].map((c) => (
            <Link key={c.key} href={`${base}?cat=${c.key}&sort=${sort}#reviews`} scroll={false}
              className={c.key === cat ? "on" : ""} aria-current={c.key === cat ? "true" : undefined}>
              {c.label}<span className="n">{c.key === "all" ? reviews.length : counts[c.key]}</span>
            </Link>
          ))}
        </nav>
        {shown.length > 1 && (
          <div className="sortbar" role="group" aria-label="Sort reviews">
            <Link href={`${base}?cat=${cat}&sort=top#reviews`} scroll={false} className={sort === "top" ? "on" : ""}>Most helpful</Link>
            <Link href={`${base}?cat=${cat}&sort=new#reviews`} scroll={false} className={sort === "new" ? "on" : ""}>Newest</Link>
          </div>
        )}
        <div>
          {shown.length === 0 ? (
            <div className="empty" style={{ paddingInline: 0 }}>
              No {cat === "all" ? "" : catLabel(cat).toLowerCase() + " "}reviews yet.
              {!isMine && !status.already_rated && <> <Link className="link" href={`/rate/${encodeURIComponent(player.epic_name)}`}>Write the first one</Link>.</>}
            </div>
          ) : (
            shown.map((r) => <ReviewItem key={r.id} r={r} voted={voted.has(r.id)} back={here} showCat={cat === "all"} />)
          )}
        </div>
      </section>
      </div>
      </div>
    </>
  );
}
