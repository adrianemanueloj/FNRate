// Players you looked at recently, kept on this device only.
export type RecentPlayer = { name: string; overall: number | null };
const KEY = "fnrate:recent";

export function readRecent(): RecentPlayer[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function pushRecent(p: RecentPlayer) {
  try {
    const list = readRecent().filter((r) => r.name.toLowerCase() !== p.name.toLowerCase());
    localStorage.setItem(KEY, JSON.stringify([p, ...list].slice(0, 5)));
  } catch {
    /* storage off */
  }
}
