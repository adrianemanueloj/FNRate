"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { IconClock, IconSearch } from "./Icons";
import { profileHref, scoreColor } from "@/lib/categories";
import { readRecent, type RecentPlayer } from "@/lib/recent";

type Hit = { epic_name: string; overall: number | null; rating_count: number; badge?: boolean };
type Option = { kind: "player" | "rate" | "all"; name: string; overall?: number | null; sub: string; href: string };

// Search with instant suggestions. Works without JavaScript too (plain GET to /search).
export default function SearchBox({ defaultValue = "", autoFocus = false, hotkey = false }: { defaultValue?: string; autoFocus?: boolean; hotkey?: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState(defaultValue);
  const [hits, setHits] = useState<Hit[]>([]);
  const [recent, setRecent] = useState<RecentPlayer[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLFormElement>(null);
  const api = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Press "/" anywhere to jump to the search box.
  useEffect(() => {
    if (!hotkey) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hotkey]);

  useEffect(() => {
    const close = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const term = q.trim().replace(/\s+/g, " ").slice(0, 32);
  useEffect(() => {
    setSel(-1);
    if (term.length < 2 || !api || !key) { setHits([]); setBusy(false); return; }
    setBusy(true);
    const ctrl = new AbortController();
    let live = true;
    const t = setTimeout(async () => {
      // Plain REST call keeps the page light (no database library in the browser).
      const escaped = term.replace(/\*/g, "").replace(/[\\%_]/g, (m) => "\\" + m);
      const url = `${api}/rest/v1/player_stats?select=epic_name,overall,rating_count,badge&order=rating_count.desc&limit=6&epic_name=ilike.${encodeURIComponent(`*${escaped}*`)}`;
      const rows: Hit[] = await fetch(url, { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []);
      if (!live) return;
      // Names that start with what you typed first.
      const lower = term.toLowerCase();
      rows.sort((a, b) => Number(b.epic_name.toLowerCase().startsWith(lower)) - Number(a.epic_name.toLowerCase().startsWith(lower)));
      setHits(rows);
      setBusy(false);
    }, 160);
    return () => { live = false; clearTimeout(t); ctrl.abort(); };
  }, [term, api, key]);

  const options: Option[] = useMemo(() => {
    if (term.length < 2) {
      return recent.map((r) => ({ kind: "player", name: r.name, overall: r.overall, sub: "Viewed recently", href: profileHref(r.name) }));
    }
    const list: Option[] = hits.map((h) => ({
      kind: "player", name: h.epic_name, overall: h.rating_count ? h.overall : null,
      sub: h.rating_count ? `${h.rating_count} rating${h.rating_count === 1 ? "" : "s"}` : "No ratings yet", href: profileHref(h.epic_name),
    }));
    const exact = hits.some((h) => h.epic_name.toLowerCase() === term.toLowerCase());
    if (!exact && term.length >= 3 && !busy) list.push({ kind: "rate", name: term, sub: "Not on FNRate yet. Be the first to rate them", href: `/rate/${encodeURIComponent(term)}` });
    return list;
  }, [term, hits, recent, busy]);

  function go(o: Option) {
    setOpen(false);
    router.push(o.href);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || options.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => (s + 1) % options.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => (s <= 0 ? options.length - 1 : s - 1)); }
    else if (e.key === "Escape") { setOpen(false); }
    else if (e.key === "Enter" && sel >= 0) { e.preventDefault(); go(options[sel]); }
  }

  const showList = open && (options.length > 0 || (busy && term.length >= 2));

  return (
    <form ref={box} action="/search" method="get" className={`search${showList ? " open" : ""}`} role="search"
      onSubmit={(e) => {
        if (term.length < 3) { e.preventDefault(); return; }
        e.preventDefault();
        setOpen(false);
        router.push(`/search?q=${encodeURIComponent(term)}`);
      }}>
      <IconSearch className="ico" />
      <input ref={input} type="search" name="q" value={q} placeholder="Type an Epic name" aria-label="Epic name"
        autoComplete="off" autoCapitalize="off" spellCheck={false} minLength={3} maxLength={32} autoFocus={autoFocus} required
        enterKeyHint="search" role="combobox" aria-expanded={showList} aria-controls="search-list" aria-autocomplete="list"
        aria-activedescendant={sel >= 0 ? `opt-${sel}` : undefined}
        onFocus={() => { setRecent(readRecent()); setOpen(true); }}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onKeyDown={onKeyDown} />
      {hotkey && !q && <kbd className="kbd" aria-hidden="true">/</kbd>}
      <button className="btn" type="submit">Search</button>
      {showList && (
        <ul className="suggest" id="search-list" role="listbox" aria-label="Suggestions">
          {term.length < 2 && options.length > 0 && <li className="suggest-head" role="presentation">Recent</li>}
          {options.map((o, i) => (
            <li key={o.kind + o.name} id={`opt-${i}`} role="option" aria-selected={i === sel}
              className={`${i === sel ? "sel " : ""}${o.kind}`}
              onPointerDown={(e) => e.preventDefault()} onClick={() => go(o)} onMouseEnter={() => setSel(i)}>
              {term.length < 2 && <IconClock className="lead" />}
              <span className="who">
                <span className="n">{o.kind === "rate" ? <>Rate <b>{o.name}</b></> : o.name}</span>
                <span className="s">{o.sub}</span>
              </span>
              {o.kind === "player" && <span className="v" style={{ color: scoreColor(o.overall) }}>{o.overall ?? "–"}</span>}
              {o.kind === "rate" && <span className="go">Rate</span>}
            </li>
          ))}
          {busy && options.length === 0 && <li className="suggest-head" role="presentation">Searching…</li>}
        </ul>
      )}
    </form>
  );
}
