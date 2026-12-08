import { useMemo, useState } from "react";
import { EXAMS } from "../schema";
import { statsFor, useStoredAttempts } from "../lib/attempts";
import { fmtMinutes } from "../lib/format";
import { useVerified } from "../lib/prefs";
import { dueItemFor } from "../lib/queue";
import { allDomains, allTags, questions } from "../lib/questions";
import { hrefFor } from "../lib/router";
import { reqPlain } from "../lib/text";
import { DataTools } from "./DataTools";

export function QuestionList() {
  const stored = useStoredAttempts();
  const verified = useVerified();
  const [exam, setExam] = useState("");
  const [domain, setDomain] = useState("");
  const [tag, setTag] = useState("");
  const [neverPassed, setNeverPassed] = useState(false);
  const [unverified, setUnverified] = useState(false);
  const [dueOnly, setDueOnly] = useState(false);
  const [search, setSearch] = useState("");

  const domains = useMemo(() => allDomains(exam || undefined), [exam]);
  const tags = useMemo(() => allTags(), []);

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return questions
      .map((q) => ({ q, stats: statsFor(q.id, stored), due: dueItemFor(q, stored) }))
      .filter(({ q, stats, due }) => {
        if (exam && q.exam !== exam) return false;
        if (domain && q.domain !== domain) return false;
        if (tag && !q.tags.includes(tag)) return false;
        if (neverPassed && stats.passed) return false;
        if (unverified && verified.has(q.id)) return false;
        if (dueOnly && !(due && due.daysLeft <= 0)) return false;
        if (needle) {
          const hay = [q.id, q.topic, q.situation, ...q.requirements.map(reqPlain), ...q.tags].join(" ").toLowerCase();
          if (!hay.includes(needle)) return false;
        }
        return true;
      });
  }, [exam, domain, tag, neverPassed, unverified, dueOnly, search, stored, verified]);

  return (
    <>
      <section className="filters">
        <input
          type="search"
          placeholder="Search topic, requirements, tags…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search"
        />
        <select value={exam} onChange={(e) => { setExam(e.target.value); setDomain(""); }} aria-label="Exam">
          <option value="">All exams</option>
          {EXAMS.map((x) => (
            <option key={x} value={x}>{x}</option>
          ))}
        </select>
        <select value={domain} onChange={(e) => setDomain(e.target.value)} aria-label="Domain">
          <option value="">All domains</option>
          {domains.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Tag">
          <option value="">All tags</option>
          {tags.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <label className="check">
          <input type="checkbox" checked={neverPassed} onChange={(e) => setNeverPassed(e.target.checked)} />
          Never passed
        </label>
        <label className="check">
          <input type="checkbox" checked={dueOnly} onChange={(e) => setDueOnly(e.target.checked)} />
          Due for review
        </label>
        <label className="check">
          <input type="checkbox" checked={unverified} onChange={(e) => setUnverified(e.target.checked)} />
          Unverified checks
        </label>
      </section>

      <table className="table list">
        <thead>
          <tr>
            <th>ID</th>
            <th>Topic</th>
            <th>Domain</th>
            <th className="num">Set</th>
            <th className="num">Weight</th>
            <th className="num">Cap</th>
            <th className="num">Best</th>
            <th className="num">Last</th>
            <th title="Check block verified on the cluster">✓</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={9} className="muted center">No questions match.</td>
            </tr>
          )}
          {rows.map(({ q, stats, due }) => (
            <tr key={q.id}>
              <td className="mono">
                <a href={hrefFor({ name: "task", id: q.id })}>{q.id}</a>
              </td>
              <td>
                <a href={hrefFor({ name: "task", id: q.id })}>{q.topic}</a>
                <div className="tags">
                  {q.tags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={`tag ${tag === t ? "on" : ""}`}
                      onClick={() => setTag(tag === t ? "" : t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </td>
              <td>{q.domain}</td>
              <td className="mono num">{q.set}.{q.taskInSet}</td>
              <td className="mono num">{q.weightPercent}%</td>
              <td className="mono num">{q.capMinutes}m</td>
              <td className="mono num">
                {stats.bestMinutes !== undefined ? (
                  <span className={stats.bestMinutes <= q.capMinutes ? "ok" : "warn"}>{fmtMinutes(stats.bestMinutes)}</span>
                ) : (
                  <span className="muted">–</span>
                )}
              </td>
              <td className="mono num">
                {stats.last ? (
                  <span className={stats.last.scorePercent >= stats.last.outOf ? "ok" : stats.last.scorePercent === 0 ? "bad" : "warn"}>
                    {stats.last.scorePercent}/{stats.last.outOf}%
                  </span>
                ) : (
                  <span className="muted">–</span>
                )}
                {due && due.daysLeft <= 0 && <span className="due-badge" title={`due ${due.dueDate}`}>due</span>}
              </td>
              <td className={verified.has(q.id) ? "ok" : "muted"}>{verified.has(q.id) ? "✓" : "·"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted tiny">
        {rows.length} of {questions.length} questions. Best = fastest full-marks attempt. Last = most recent score.
      </p>

      <DataTools />
    </>
  );
}
