import { useStoredAttempts } from "../lib/attempts";
import { fmtMinutes } from "../lib/format";
import { dueQueue, INTERVALS_DAYS } from "../lib/queue";
import { hrefFor } from "../lib/router";

/** "Misses come back": the review queue built from attempt history. */
export function DueList() {
  const stored = useStoredAttempts();
  const items = dueQueue(stored);
  const due = items.filter((d) => d.daysLeft <= 0);
  const upcoming = items.filter((d) => d.daysLeft > 0);

  return (
    <div>
      <p className="eyebrow">Review</p>
      <h1 className="display">{due.length ? `${due.length} task${due.length === 1 ? "" : "s"} due for review.` : "Nothing due."}</h1>
      <p className="lede">
        Anything failed or solved past its cap returns after {INTERVALS_DAYS.join(", then ")} days, until you pass it at full marks under the cap. Redo the task alone and timed after <code>ckad-reset</code>, then log the attempt.
      </p>

      {items.length === 0 && (
        <section className="panel">
          <p className="muted">No misses on record. Run a set and the queue fills itself from what you drop.</p>
        </section>
      )}

      {[{ title: "Due now", list: due }, { title: "Coming up", list: upcoming }].map(({ title, list }) =>
        list.length ? (
          <section className="panel" key={title}>
            <div className="panel-head">
              <h2>{title}</h2>
              <span className="muted">{list.length}</span>
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th><th>Topic</th><th>Why</th><th className="num">Misses</th><th className="num">Last</th><th className="num">Cap</th><th>Due</th>
                </tr>
              </thead>
              <tbody>
                {list.map((d) => (
                  <tr key={d.q.id}>
                    <td className="mono"><a href={hrefFor({ name: "task", id: d.q.id })}>{d.q.id}</a></td>
                    <td><a href={hrefFor({ name: "task", id: d.q.id })}>{d.q.topic}</a></td>
                    <td className={d.reason === "failed" ? "bad" : "warn"}>{d.reason === "failed" ? "marks dropped" : "over the cap"}</td>
                    <td className="mono num">{d.misses}</td>
                    <td className="mono num">{d.last.scorePercent}/{d.last.outOf}% · {fmtMinutes(d.last.minutes)}</td>
                    <td className="mono num">{d.q.capMinutes}m</td>
                    <td className={`mono ${d.daysLeft < 0 ? "bad" : d.daysLeft === 0 ? "warn" : "muted"}`}>
                      {d.daysLeft < 0 ? `${-d.daysLeft}d overdue` : d.daysLeft === 0 ? "today" : `in ${d.daysLeft}d (${d.dueDate})`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : null,
      )}
    </div>
  );
}
