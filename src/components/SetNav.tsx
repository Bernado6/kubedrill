import { useEffect } from "react";
import type { Question } from "../schema";
import { statsFor, useStoredAttempts, type StoredAttempt } from "../lib/attempts";
import { fmtMinutes } from "../lib/format";
import { neighborsOf } from "../lib/neighbors";
import { dueItemFor } from "../lib/queue";
import { hrefFor, navigate } from "../lib/router";
import { SET_DOMAIN, setSeries } from "../lib/sets";

type Status = "clean" | "passed" | "tried" | "new";

/** One dot per task: green clean pass, dim green full marks over the cap, amber attempted, grey untouched. */
export function statusOf(q: Question, stored: StoredAttempt[]): Status {
  const s = statsFor(q.id, stored);
  if (!s.count) return "new";
  if (s.passed && s.bestMinutes !== undefined && s.bestMinutes <= q.capMinutes) return "clean";
  if (s.passed) return "passed";
  return "tried";
}

const STATUS_TITLE: Record<Status, string> = {
  clean: "passed under the cap",
  passed: "full marks, over the cap",
  tried: "attempted, not yet passed",
  new: "not attempted",
};

/** Compact strip for the header: ‹ 1 2 3 4 5 › with the current task lit. */
export function SetStrip({ q }: { q: Question }) {
  const stored = useStoredAttempts();
  const n = neighborsOf(q);
  return (
    <nav className="set-strip" aria-label="Tasks in this set">
      <a className={`strip-arrow ${n.prev ? "" : "disabled"}`} href={n.prev ? hrefFor({ name: "task", id: n.prev.id }) : undefined} title={n.prev ? `Previous: ${n.prev.topic}` : "First task"}>‹</a>
      <span className="strip-label mono">Set {q.set}</span>
      {n.set.map((t) => (
        <a
          key={t.id}
          className={`strip-task ${t.id === q.id ? "on" : ""} st-${statusOf(t, stored)}`}
          href={hrefFor({ name: "task", id: t.id })}
          title={`${t.taskInSet} · ${t.topic} · ${STATUS_TITLE[statusOf(t, stored)]}`}
        >
          {t.taskInSet}
        </a>
      ))}
      <a className={`strip-arrow ${n.next ? "" : "disabled"}`} href={n.next ? hrefFor({ name: "task", id: n.next.id }) : undefined} title={n.next ? `Next: ${n.next.topic}` : "Last task"}>›</a>
    </nav>
  );
}

/**
 * Side panel on every step: the set's tasks with status, and previous/next.
 * Keys: [ previous task, ] next task, when not typing in a field.
 */
export function SetNav({ q }: { q: Question }) {
  const stored = useStoredAttempts();
  const n = neighborsOf(q);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "]" && n.next) navigate({ name: "task", id: n.next.id });
      if (e.key === "[" && n.prev) navigate({ name: "task", id: n.prev.id });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [n.next, n.prev]);

  return (
    <section className="panel setnav">
      <div className="panel-head">
        <h2 className="h-md">Set {q.set} · {setSeries(q.set)}</h2>
        <a className="tiny" href={hrefFor({ name: "set", set: q.set })}>run as a set</a>
      </div>
      <p className="muted tiny">{SET_DOMAIN[q.set]}</p>
      <ol className="setnav-list">
        {n.set.map((t) => {
          const s = statsFor(t.id, stored);
          const st = statusOf(t, stored);
          const due = dueItemFor(t, stored);
          return (
            <li key={t.id} className={`${t.id === q.id ? "on" : ""}`}>
              <a href={hrefFor({ name: "task", id: t.id })}>
                <span className={`dot st-${st}`} title={STATUS_TITLE[st]} />
                <span className="mono num-col">{t.taskInSet}</span>
                <span className="topic">{t.topic}</span>
                <span className="mono tiny muted stat">
                  {s.bestMinutes !== undefined ? fmtMinutes(s.bestMinutes) : s.last ? `${s.last.scorePercent}/${s.last.outOf}%` : `${t.capMinutes}m cap`}
                  {due && due.daysLeft <= 0 && <span className="due-badge">due</span>}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
      <div className="setnav-arrows">
        {n.prev ? (
          <a className="btn" href={hrefFor({ name: "task", id: n.prev.id })} title={n.prev.topic}>‹ {n.prevIsNewSet ? `Set ${n.prev.set}` : `Task ${n.prev.taskInSet}`}</a>
        ) : <span />}
        {n.next ? (
          <a className="btn btn-primary" href={hrefFor({ name: "task", id: n.next.id })} title={n.next.topic}>{n.nextIsNewSet ? `Set ${n.next.set}` : `Task ${n.next.taskInSet}`} ›</a>
        ) : <span />}
      </div>
      <p className="muted tiny keys">Keys: <kbd>[</kbd> previous, <kbd>]</kbd> next</p>
    </section>
  );
}

/** Footer for the Log step: the natural "what now" after an attempt is saved. */
export function NextTask({ q }: { q: Question }) {
  const n = neighborsOf(q);
  if (!n.next) return null;
  return (
    <a className="btn btn-primary btn-lg" href={hrefFor({ name: "task", id: n.next.id })}>
      {n.nextIsNewSet ? `Start Set ${n.next.set}` : `Next task: ${n.next.taskInSet} · ${n.next.topic}`} ›
    </a>
  );
}
