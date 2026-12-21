import Link from "next/link";
import PlayerRow from "@/components/PlayerRow";
import { createClient } from "@/lib/supabase/server";
import Badge from "@/components/Badge";
import { LEADERBOARDS, MIN_RATINGS_FOR_BOARDS, profileHref, scoreColor } from "@/lib/categories";
import type { PlayerStats } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Leaderboards" };

export default async function Leaderboards({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tabKey = (await searchParams).tab;
  const tab = LEADERBOARDS.find((b) => b.key === tabKey) ?? LEADERBOARDS[0];
  const supabase = await createClient();
  const { data } = await supabase.rpc("leaderboard", { p_kind: tab.key, p_limit: 50 });
  const list = (data ?? []) as PlayerStats[];

  return (
    <>
      <section className="hero">
        <h1>{tab.label}</h1>
        <p className="lede">{tab.blurb}. Players need {MIN_RATINGS_FOR_BOARDS} or more ratings to show up.</p>
      </section>
      <div className="stack" style={{ gap: 14 }}>
      <nav className="tabs" aria-label="Leaderboard">
        {LEADERBOARDS.map((b) => (
          <Link key={b.key} href={`/leaderboards?tab=${b.key}`} className={b.key === tab.key ? "on" : ""}>{b.label}</Link>
        ))}
      </nav>
      {list.length > 0 && (
        <section className={`podium t-${tab.key}`} key={`pod-${tab.key}`} aria-label="Top 3">
          {[1, 0, 2].map((i) => {
            const p = list[i];
            if (!p) return <div key={i} className="pod empty-pod" />;
            return (
              <Link key={p.player_id} href={profileHref(p.epic_name)} className={`pod p${i + 1}`}>
                <span className="place">{i + 1}</span>
                <span className="n">{p.epic_name}</span>
                {p.badge && <Badge />}
                <span className="s" style={{ color: scoreColor(p[tab.stat]) }}>{p[tab.stat]}</span>
                <span className="tiny faint">{p.rating_count} ratings</span>
              </Link>
            );
          })}
        </section>
      )}
      <section className="panel flush" key={tab.key}>
        {list.length > 3 ? (
          list.slice(3).map((p, i) => (
            <PlayerRow key={p.player_id} p={p} rank={i + 4} stat={tab.stat}
              sub={tab.stat === "overall" ? `${p.rating_count} ratings` : `${p.rating_count} ratings · overall ${p.overall}`} />
          ))
        ) : list.length > 0 ? (
          <div className="empty">That’s everyone so far. <Link className="link" href="/search">Rate more players</Link> to fill the board.</div>
        ) : (
          <div className="empty">Nobody has {MIN_RATINGS_FOR_BOARDS} ratings yet, so this board is empty. <Link className="link" href="/search">Rate someone you played with</Link> to get it going.</div>
        )}
      </section>
      </div>
    </>
  );
}
