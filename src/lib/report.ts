import { CKAD_DOMAINS, type Question } from "../schema";
import { attemptsFor, type AnyAttempt, type StoredAttempt } from "./attempts";
import { fmtMinutes, pct } from "./format";
import { questions } from "./questions";
import { hrefFor } from "./router";
import { SET_NUMBERS } from "./sets";

// Shapes behind the "Mock exam report" design, computed from local data.

export const PASS_MARK = 66;
export const BOOK_MARK = 75;

export interface Tile {
  value: string;
  label: string;
  hi?: boolean;
}

export interface Bar {
  label: string;
  earned: number;
  available: number;
  /** Extra note shown instead of numbers when there is nothing to show. */
  empty?: string;
}

export interface Session {
  title: string;
  body: string;
  href?: string;
  linkText?: string;
}

export interface ReportData {
  crumb: string;
  headline: string;
  sub: string;
  tiles: Tile[];
  barsTitle: string;
  barsHint: string;
  bars: Bar[];
  sessions: Session[];
}

/** Verdict wording shared by the readiness report and the set summary. */
export function verdict(scorePct: number, hasData: boolean, weakest?: { label: string; dropped: number }) {
  if (!hasData) {
    return { headline: "No marks yet.", sub: "Run Set 1 to get a first reading. Everything here fills in from your attempts." };
  }
  const under = PASS_MARK - scorePct;
  const where = weakest && weakest.dropped > 0 ? ` Most of it sits in ${weakest.label}.` : "";
  if (scorePct >= BOOK_MARK) {
    return { headline: "Ready to book.", sub: `You are ${scorePct - PASS_MARK} points over the pass mark. Book once two sets in a row score ${BOOK_MARK}% or more.` };
  }
  if (scorePct >= PASS_MARK) {
    return { headline: "At the pass mark. Not safe yet.", sub: `Only ${scorePct - PASS_MARK} points of margin.${where} Push the weakest domain up before booking.` };
  }
  if (under <= 10) {
    return { headline: "Not ready to book yet. Close.", sub: `You are ${under} points under the pass mark.${where} Fix that and retake.` };
  }
  return { headline: "Not ready to book yet.", sub: `You are ${under} points under the pass mark.${where} Work the domains in weight order.` };
}

const latestFor = (q: Question, stored: StoredAttempt[]): AnyAttempt | undefined =>
  attemptsFor(q.id, stored).at(-1);

/** Readiness across every CKAD question that has at least one attempt, latest attempt per question. */
export function readinessReport(stored: StoredAttempt[]): ReportData {
  const ckad = questions.filter((q) => q.exam === "CKAD");
  type Row = { domain: string; qs: Question[]; attempted: { q: Question; a: AnyAttempt }[] };
  const rows: Row[] = CKAD_DOMAINS.map((domain) => {
    const qs = ckad.filter((q) => q.domain === domain);
    const attempted = qs.flatMap((q) => {
      const a = latestFor(q, stored);
      return a ? [{ q, a }] : [];
    });
    return { domain, qs, attempted };
  });

  const all = rows.flatMap((r) => r.attempted);
  const earned = all.reduce((s, x) => s + x.a.scorePercent, 0);
  const availableAttempted = all.reduce((s, x) => s + x.q.weightPercent, 0);
  const scorePct = pct(earned, availableAttempted);
  const minutes = all.reduce((s, x) => s + x.a.minutes, 0);
  const capTotal = all.reduce((s, x) => s + x.q.capMinutes, 0);
  const pastCap = all.filter((x) => x.a.minutes > x.q.capMinutes);

  const domainStats = rows.map((r) => {
    const avail = r.attempted.reduce((s, x) => s + x.q.weightPercent, 0);
    const got = r.attempted.reduce((s, x) => s + x.a.scorePercent, 0);
    return { ...r, avail, got, dropped: avail - got };
  });
  const weakest = [...domainStats].filter((d) => d.attempted.length).sort((a, b) => b.dropped - a.dropped || pct(a.got, a.avail) - pct(b.got, b.avail))[0];
  const v = verdict(scorePct, all.length > 0, weakest ? { label: weakest.domain, dropped: weakest.dropped } : undefined);

  const bars: Bar[] = domainStats.map((d) => ({
    label: d.domain,
    earned: d.got,
    available: d.qs.reduce((s, q) => s + q.weightPercent, 0),
    empty: d.qs.length === 0 ? "no questions yet" : d.attempted.length === 0 ? `${d.qs.length} question${d.qs.length === 1 ? "" : "s"}, not attempted` : undefined,
  }));

  const sessions: Session[] = [];
  if (weakest && weakest.dropped > 0) {
    const firstMiss = weakest.attempted.find((x) => x.a.scorePercent < x.q.weightPercent)?.q;
    sessions.push({
      title: `1 · ${weakest.domain}`,
      body: `${weakest.dropped} marks dropped here. ${firstMiss ? `Starts with ` : "Redo the set."}`,
      href: firstMiss ? hrefFor({ name: "task", id: firstMiss.id }) : undefined,
      linkText: firstMiss?.id,
    });
  } else {
    sessions.push({ title: "1 · Services and Networking", body: "Start where the exam weighs most of the hands-on work. Set 1, five tasks.", href: hrefFor({ name: "set", set: 1 }), linkText: "Set 1" });
  }
  if (pastCap.length) {
    sessions.push({
      title: `${sessions.length + 1} · Speed drill`,
      body: `${pastCap.length} question${pastCap.length === 1 ? "" : "s"} ran past the cap. Ten minutes of imperative kubectl and YAML edits, then redo ${pastCap[0].q.id} timed.`,
      href: hrefFor({ name: "task", id: pastCap[0].q.id }),
      linkText: pastCap[0].q.id,
    });
  }
  const nextSet = SET_NUMBERS.find((n) => ckad.some((q) => q.set === n && !latestFor(q, stored)));
  sessions.push({
    title: `${sessions.length + 1} · ${nextSet ? `Set ${nextSet}` : "Retake a set"}`,
    body: nextSet
      ? `Different questions, same rules. Book the exam once two sets in a row score ${BOOK_MARK}% or more.`
      : `Every written question has an attempt. Retake the weakest set; book once two in a row score ${BOOK_MARK}% or more.`,
    href: hrefFor({ name: "set", set: nextSet ?? 1 }),
    linkText: `Set ${nextSet ?? 1}`,
  });

  return {
    crumb: `Mock exams / CKAD / ${all.length} of ${ckad.length} questions attempted`,
    headline: v.headline,
    sub: v.sub,
    tiles: [
      { value: all.length ? `${scorePct}%` : "–", label: "Your score", hi: true },
      { value: `${PASS_MARK}%`, label: "Pass mark" },
      { value: all.length ? fmtMinutes(minutes) : "–", label: capTotal ? `Used of ${capTotal}:00 cap` : "Time used" },
      { value: String(pastCap.length), label: "Questions past their cap" },
    ],
    barsTitle: "Marks by domain",
    barsHint: "Track length is the marks available in the bank; the fill is what your latest attempt earned.",
    bars,
    sessions: sessions.slice(0, 3),
  };
}

export interface SetResult {
  minutes: number;
  scorePercent: number;
  outOf: number;
  notes: string;
  /** Keys of the question's common mistakes hit in this task. */
  mistakes: string[];
}

export const MOCK_CAP_MINUTES = 120;

/** Report for a mixed-domain mock exam: bars by domain, like the real result sheet. */
export function mockReport(tasks: Question[], results: Record<string, SetResult>): ReportData {
  const done = tasks.filter((q) => results[q.id]);
  const total = tasks.reduce((s, q) => s + q.weightPercent, 0);
  const earned = done.reduce((s, q) => s + results[q.id].scorePercent, 0);
  const minutes = done.reduce((s, q) => s + results[q.id].minutes, 0);
  const scorePct = pct(earned, total);
  const pastCap = done.filter((q) => results[q.id].minutes > q.capMinutes);

  const byDomain = CKAD_DOMAINS.map((domain) => {
    const qs = tasks.filter((q) => q.domain === domain);
    const avail = qs.reduce((s, q) => s + q.weightPercent, 0);
    const got = qs.reduce((s, q) => s + (results[q.id]?.scorePercent ?? 0), 0);
    return { domain, qs, avail, got, dropped: avail - got };
  }).filter((d) => d.qs.length);
  const weakest = [...byDomain].sort((a, b) => b.dropped - a.dropped)[0];
  const v = verdict(scorePct, done.length > 0, weakest ? { label: weakest.domain, dropped: weakest.dropped } : undefined);

  const sessions: Session[] = [];
  if (weakest && weakest.dropped > 0) {
    const firstMiss = weakest.qs.find((q) => (results[q.id]?.scorePercent ?? 0) < q.weightPercent);
    const setNo = CKAD_DOMAINS.indexOf(weakest.domain as (typeof CKAD_DOMAINS)[number]) + 1;
    sessions.push({
      title: `1 · ${weakest.domain}`,
      body: `${weakest.dropped} marks dropped here. Redo ${firstMiss ? firstMiss.id : "the set"} first, then the domain set.`,
      href: firstMiss ? hrefFor({ name: "task", id: firstMiss.id }) : hrefFor({ name: "set", set: setNo }),
      linkText: firstMiss ? firstMiss.id : `Set ${setNo}`,
    });
  }
  if (pastCap.length) {
    sessions.push({
      title: `${sessions.length + 1} · Speed drill`,
      body: `${pastCap.length} task${pastCap.length === 1 ? "" : "s"} ran past the cap. Ten minutes of imperative kubectl and YAML edits, then redo ${pastCap[0].id} timed.`,
      href: hrefFor({ name: "task", id: pastCap[0].id }),
      linkText: pastCap[0].id,
    });
  }
  sessions.push({
    title: `${sessions.length + 1} · Next mock`,
    body: `A fresh mix of 16 tasks in a week. Book once two mocks in a row score ${BOOK_MARK}% or more.`,
    href: hrefFor({ name: "mock" }),
    linkText: "Mock exam",
  });

  return {
    crumb: `Mock exams / CKAD / ${tasks.length} mixed tasks`,
    headline: v.headline,
    sub: v.sub,
    tiles: [
      { value: `${scorePct}%`, label: "Your score", hi: true },
      { value: `${PASS_MARK}%`, label: "Pass mark" },
      { value: fmtMinutes(minutes), label: `Used of ${MOCK_CAP_MINUTES / 60}:00` },
      { value: String(pastCap.length), label: "Tasks past their cap" },
    ],
    barsTitle: "Marks by domain",
    barsHint: "Track length is the marks available in this mock; the fill is what you earned.",
    bars: byDomain.map((d) => ({ label: d.domain, earned: d.got, available: d.avail })),
    sessions: sessions.slice(0, 3),
  };
}

/** The same report shape for one finished set. */
export function setReport(set: number, domain: string, tasks: Question[], results: Record<string, SetResult>): ReportData {
  const done = tasks.filter((q) => results[q.id]);
  const total = tasks.reduce((s, q) => s + q.weightPercent, 0);
  const capTotal = tasks.reduce((s, q) => s + q.capMinutes, 0);
  const earned = done.reduce((s, q) => s + results[q.id].scorePercent, 0);
  const minutes = done.reduce((s, q) => s + results[q.id].minutes, 0);
  const scorePct = pct(earned, total);
  const pastCap = done.filter((q) => results[q.id].minutes > q.capMinutes);
  const ranked = [...done].sort((a, b) => {
    const ra = results[a.id], rb = results[b.id];
    return (ra.outOf - ra.scorePercent) - (rb.outOf - rb.scorePercent) || rb.minutes / b.capMinutes - ra.minutes / a.capMinutes;
  }).reverse();
  const weakest = ranked[0];
  const v = verdict(scorePct, done.length > 0, weakest ? { label: weakest.topic, dropped: results[weakest.id].outOf - results[weakest.id].scorePercent } : undefined);

  const sessions: Session[] = [];
  if (weakest) {
    const r = results[weakest.id];
    sessions.push({
      title: `1 · Redo ${weakest.id}`,
      body: `${r.outOf - r.scorePercent} of ${r.outOf} marks dropped. ${r.notes || "Walk the solution, then redo alone and timed after ckad-reset."}`,
      href: hrefFor({ name: "task", id: weakest.id }),
      linkText: weakest.topic,
    });
  }
  if (pastCap.length) {
    sessions.push({
      title: `${sessions.length + 1} · Speed drill`,
      body: `${pastCap.length} task${pastCap.length === 1 ? "" : "s"} ran past the cap. Ten minutes of imperative kubectl and YAML edits.`,
    });
  }
  const last = SET_NUMBERS[SET_NUMBERS.length - 1];
  const next = set < last ? set + 1 : 1;
  sessions.push({
    title: `${sessions.length + 1} · ${set < last ? `Set ${next}` : "Retake as Set 1"}`,
    body: `Different questions, same rules. Book once two sets in a row score ${BOOK_MARK}% or more.`,
    href: hrefFor({ name: "set", set: next }),
    linkText: `Set ${next}`,
  });

  return {
    crumb: `Mock exams / CKAD / Set ${set} · ${domain}`,
    headline: v.headline,
    sub: v.sub,
    tiles: [
      { value: `${scorePct}%`, label: "Your score", hi: true },
      { value: `${PASS_MARK}%`, label: "Pass mark" },
      { value: fmtMinutes(minutes), label: `Used of ${capTotal}:00` },
      { value: String(pastCap.length), label: "Tasks past their cap" },
    ],
    barsTitle: "Marks by task",
    barsHint: "Track length is the task weight; the fill is what you earned.",
    bars: tasks.map((q) => ({
      label: `${q.taskInSet} · ${q.topic}`,
      earned: results[q.id]?.scorePercent ?? 0,
      available: q.weightPercent,
      empty: results[q.id] ? undefined : "not recorded",
    })),
    sessions: sessions.slice(0, 3),
  };
}
