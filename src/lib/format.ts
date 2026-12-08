/** Seconds → "mm:ss" (or "h:mm:ss" past an hour). */
export function fmtClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return `${h ? `${h}:` : ""}${mm}:${String(sec).padStart(2, "0")}`;
}

/** Decimal minutes → "m:ss", e.g. 7.5 → "7:30". */
export function fmtMinutes(minutes: number): string {
  return fmtClock(Math.round(minutes * 60));
}

/**
 * Parse what a person types for a duration: "7:30", "7.5", "7", "7m30s".
 * Returns decimal minutes, or null when unreadable.
 */
export function parseMinutes(input: string): number | null {
  const s = input.trim().toLowerCase();
  if (!s) return null;
  let m = /^(\d+):([0-5]?\d)$/.exec(s);
  if (m) return Number(m[1]) + Number(m[2]) / 60;
  m = /^(?:(\d+)m)?\s*(?:(\d+)s)?$/.exec(s);
  if (m && (m[1] || m[2])) return Number(m[1] ?? 0) + Number(m[2] ?? 0) / 60;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Local calendar date as YYYY-MM-DD (not UTC, which is a day off east of Greenwich in the evening). */
export const localIso = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const todayIso = (): string => localIso(new Date());

export const fmtScore = (score: number, outOf: number): string => `${score} of ${outOf}%`;

export const pct = (part: number, whole: number): number =>
  whole > 0 ? Math.round((part / whole) * 100) : 0;
