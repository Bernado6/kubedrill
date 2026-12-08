import type { Question } from "../schema";
import { attemptsFor, type AnyAttempt, type StoredAttempt } from "./attempts";
import { localIso, todayIso } from "./format";
import { questions } from "./questions";

// "Misses come back": a question whose latest attempt was not a clean pass
// (full marks, under the cap) returns after 3, then 7, then 14 days. A clean
// pass clears it. Never-attempted questions are not in the queue; sets cover them.

export const INTERVALS_DAYS = [3, 7, 14] as const;

export type DueReason = "failed" | "over-cap";

export interface DueItem {
  q: Question;
  last: AnyAttempt;
  misses: number;
  reason: DueReason;
  dueDate: string;
  /** Negative = overdue by that many days. */
  daysLeft: number;
}

export const isCleanPass = (q: Question, a: AnyAttempt): boolean =>
  a.scorePercent >= a.outOf && a.minutes <= q.capMinutes;

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return localIso(d);
}

const dayDiff = (a: string, b: string): number =>
  Math.round((new Date(`${a}T00:00:00`).getTime() - new Date(`${b}T00:00:00`).getTime()) / 86_400_000);

export function dueItemFor(q: Question, stored: StoredAttempt[], today = todayIso()): DueItem | null {
  const list = attemptsFor(q.id, stored);
  const last = list.at(-1);
  if (!last || isCleanPass(q, last)) return null;
  let misses = 0;
  for (let i = list.length - 1; i >= 0 && !isCleanPass(q, list[i]); i--) misses++;
  const interval = INTERVALS_DAYS[Math.min(misses - 1, INTERVALS_DAYS.length - 1)];
  const dueDate = addDays(last.date, interval);
  return {
    q,
    last,
    misses,
    reason: last.scorePercent < last.outOf ? "failed" : "over-cap",
    dueDate,
    daysLeft: dayDiff(dueDate, today),
  };
}

/** Everything in the queue, due-first, then by weight. */
export function dueQueue(stored: StoredAttempt[], today = todayIso()): DueItem[] {
  return questions
    .map((q) => dueItemFor(q, stored, today))
    .filter((x): x is DueItem => x !== null)
    .sort((a, b) => a.daysLeft - b.daysLeft || b.q.weightPercent - a.q.weightPercent);
}

export const dueNow = (stored: StoredAttempt[], today = todayIso()): DueItem[] =>
  dueQueue(stored, today).filter((d) => d.daysLeft <= 0);
