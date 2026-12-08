import { statsFor, useStoredAttempts } from "../lib/attempts";
import { questionsInSet } from "../lib/questions";
import { readinessReport } from "../lib/report";
import { hrefFor } from "../lib/router";
import { SERIES_HINT, SET_DOMAIN, SET_NUMBERS, setSeries } from "../lib/sets";
import { Report } from "./Report";

/** Mock exams: the readiness report across all attempts, then the ten sets. */
export function SetsIndex() {
  const stored = useStoredAttempts();
  const data = readinessReport(stored);

  const card = (n: number) => {
    const tasks = questionsInSet("CKAD", n);
    const weight = tasks.reduce((s, q) => s + q.weightPercent, 0);
    const cap = tasks.reduce((s, q) => s + q.capMinutes, 0);
    const passed = tasks.filter((q) => statsFor(q.id, stored).passed).length;
    const expected = setSeries(n) === "C" ? "2–3" : "5";
    return (
      <a key={n} className={`panel set-card ${tasks.length ? "" : "empty"}`} href={hrefFor({ name: "set", set: n })}>
        <p className="eyebrow">Set {n} · series {setSeries(n)}</p>
        <h3>{SET_DOMAIN[n]}</h3>
        <p className="mono muted">
          {tasks.length} of {expected} written · {weight}% · {cap} min
        </p>
        <p className="mono">{tasks.length ? `${passed}/${tasks.length} at full marks` : "no questions yet"}</p>
      </a>
    );
  };

  return (
    <div>
      <Report
        data={data}
        actions={
          <>
            <a className="btn btn-primary btn-block" href={data.sessions[0]?.href ?? hrefFor({ name: "set", set: 1 })}>
              Start session 1
            </a>
            <a className="btn btn-block" href={hrefFor({ name: "list" })}>All questions</a>
          </>
        }
      />

      <section className="panel hi">
        <p className="eyebrow">Full mock · 16 tasks · 2:00</p>
        <h2 className="h-lg">Sit a mixed-domain mock exam</h2>
        <p>Tasks drawn from every series, weighted like the exam, one clock, no check blocks until the end. Run one every week from week four.</p>
        <a className="btn btn-primary" href={hrefFor({ name: "mock" })}>Compose a mock exam</a>
      </section>

      <section className="section">
        <h2 className="h-lg">Sets</h2>
        <p className="muted">
          One domain per set, one timer. Run <code>ckad-reset</code> before and after.
        </p>
        {(["A", "B", "C"] as const).map((s, i) => (
          <div key={s}>
            <p className="eyebrow" style={{ marginTop: i ? 24 : 0 }}>Series {s} · <span className="muted">{SERIES_HINT[s]}</span></p>
            <div className="grid3 sets">{SET_NUMBERS.slice(i * 5, i * 5 + 5).map(card)}</div>
          </div>
        ))}
      </section>
    </div>
  );
}
