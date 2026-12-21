"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { readRecent, type RecentPlayer } from "@/lib/recent";
import { profileHref, scoreColor } from "@/lib/categories";

// Players this device looked at recently (nothing shows until there are some).
export default function RecentList() {
  const [list, setList] = useState<RecentPlayer[]>([]);
  useEffect(() => setList(readRecent()), []);
  if (!list.length) return null;
  return (
    <section>
      <div className="sec-head">
        <h2>Recently viewed</h2>
        <button type="button" className="linkbtn" onClick={() => { try { localStorage.removeItem("fnrate:recent"); } catch {} setList([]); }}>Clear</button>
      </div>
      <div className="panel flush">
        {list.map((r) => (
          <Link key={r.name} href={profileHref(r.name)} className="prow">
            <span className="who"><span className="name"><span>{r.name}</span></span></span>
            <span className="score" style={{ color: scoreColor(r.overall) }}>{r.overall ?? "–"}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
