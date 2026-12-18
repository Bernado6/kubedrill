import type { MistakeKind, Question } from "../schema";
import type { StoredAttempt } from "./attempts";
import { KIND_INFO, KIND_ORDER, mistakesOf, type MistakeParts } from "./mistakes";
import { questions, seededAttempts } from "./questions";

// "Your traps": every common mistake in the bank joined with the attempts in
// which you ticked it. Seeded attempts (data/) and app attempts both count.

export interface Hit {
  questionId: string;
  key: string;
  date: string;
}

export interface TrapEntry extends MistakeParts {
  q: Question;
  /** Dates on which this exact mistake was ticked, oldest first. */
  hits: string[];
}

export interface KindStat {
  kind: MistakeKind;
  label: string;
  rule: string;
  /** Traps of this kind in the bank. */
  traps: number;
  /** Times a trap of this kind was ticked in an attempt. */
  hits: number;
  lastHit?: string;
  /** Questions in which it was hit, most recent first. */
  questionIds: string[];
}

/** Every (question, mistake, date) tick across seeded and stored attempts. */
export function allHits(stored: StoredAttempt[]): Hit[] {
  const out: Hit[] = [];
  for (const a of [...seededAttempts, ...stored]) {
    for (const key of a.mistakes) out.push({ questionId: a.questionId, key, date: a.date });
  }
  return out.sort((x, y) => x.date.localeCompare(y.date));
}

/** Every trap in the bank with its hits, in bank order. */
export function allTraps(stored: StoredAttempt[]): TrapEntry[] {
  const hits = allHits(stored);
  const byRef = new Map<string, string[]>();
  for (const h of hits) {
    const ref = `${h.questionId}#${h.key}`;
    byRef.set(ref, [...(byRef.get(ref) ?? []), h.date]);
  }
  return questions.flatMap((q) =>
    mistakesOf(q).map((m) => ({ ...m, q, hits: byRef.get(`${q.id}#${m.key}`) ?? [] })),
  );
}

/** Traps of one question with their hits. */
export const trapsFor = (q: Question, stored: StoredAttempt[]): TrapEntry[] =>
  allTraps(stored).filter((t) => t.q.id === q.id);

/** One row per kind, most-hit first, then bank order. */
export function kindStats(stored: StoredAttempt[]): KindStat[] {
  const traps = allTraps(stored);
  return KIND_ORDER.map((kind) => {
    const mine = traps.filter((t) => t.kind === kind);
    const dated = mine.flatMap((t) => t.hits.map((date) => ({ date, id: t.q.id })));
    dated.sort((a, b) => b.date.localeCompare(a.date));
    return {
      kind,
      label: KIND_INFO[kind].label,
      rule: KIND_INFO[kind].rule,
      traps: mine.length,
      hits: dated.length,
      lastHit: dated[0]?.date,
      questionIds: [...new Set(dated.map((d) => d.id))],
    };
  }).sort((a, b) => b.hits - a.hits || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
}

/** Kinds you have hit at least once, most-hit first. The pre-task reminder reads from this. */
export const recurringKinds = (stored: StoredAttempt[]): KindStat[] =>
  kindStats(stored).filter((k) => k.hits > 0);
