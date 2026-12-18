import { useMemo, useState } from "react";
import { EXAMS, type MistakeKind } from "../schema";
import { useStoredAttempts } from "../lib/attempts";
import { KIND_INFO, shortDate } from "../lib/mistakes";
import { allDomains } from "../lib/questions";
import { hrefFor } from "../lib/router";
import { allTraps, kindStats } from "../lib/traps";
import { TrapList } from "./TrapList";

/**
 * Every common mistake in the bank, grouped by the way you fall into it.
 * The ones you ticked when logging attempts carry a date badge, and the
 * kinds you repeat rise to the top with their one-line rule.
 */
export function Mistakes() {
  const stored = useStoredAttempts();
  const [exam, setExam] = useState("");
  const [domain, setDomain] = useState("");
  const [kind, setKind] = useState<MistakeKind | "">("");
  const [hitOnly, setHitOnly] = useState(false);
  const [search, setSearch] = useState("");

  const traps = useMemo(() => allTraps(stored), [stored]);
  const stats = useMemo(() => kindStats(stored), [stored]);
  const recurring = stats.filter((k) => k.hits > 0);
  const domains = useMemo(() => allDomains(exam || undefined), [exam]);

  const hitCount = traps.reduce((s, t) => s + t.hits.length, 0);
  const hitQuestions = new Set(traps.filter((t) => t.hits.length).map((t) => t.q.id)).size;

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return traps.filter((t) => {
      if (exam && t.q.exam !== exam) return false;
      if (domain && t.q.domain !== domain) return false;
      if (kind && t.kind !== kind) return false;
      if (hitOnly && !t.hits.length) return false;
      if (needle && ![t.text, t.fix ?? "", t.q.id, t.q.topic].join(" ").toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [traps, exam, domain, kind, hitOnly, search]);

  // Groups in the same order as the stats table: most-hit kinds first.
  const groups = stats
    .map((k) => ({ ...k, list: rows.filter((t) => t.kind === k.kind) }))
    .filter((g) => g.list.length);

  return (
    <div>
      <p className="eyebrow">Mistakes</p>
      <h1 className="display">The same slip, across every task.</h1>
      <p className="lede">
        Every trap in the bank, grouped by the way you fall into it rather than by task. Tick the ones you hit when you log an attempt. The kinds you repeat rise to the top here and are shown again before every task starts.
      </p>

      <div className="tiles three">
        <div className="tile"><div className="tile-value">{traps.length}</div><div className="tile-label">traps in the bank</div></div>
        <div className={`tile ${hitCount ? "hi" : ""}`}><div className="tile-value">{hitCount}</div><div className="tile-label">times you hit one{hitQuestions ? `, across ${hitQuestions} task${hitQuestions === 1 ? "" : "s"}` : ""}</div></div>
        <div className="tile"><div className="tile-value">{recurring.length}</div><div className="tile-label">kinds of slip you have made, of {stats.length}</div></div>
      </div>

      <section className={`panel ${recurring.length ? "hi" : ""}`}>
        <div className="panel-head">
          <h2>Your recurring traps</h2>
          <span className="muted">{recurring.length ? "most repeated first" : "nothing ticked yet"}</span>
        </div>
        {recurring.length === 0 ? (
          <p className="muted">
            When you log an attempt, tick the common mistakes you hit. They land here as a pattern, with the rule that closes each one. Until then, the groups below are the full catalogue.
          </p>
        ) : (
          <table className="table">
            <thead>
              <tr><th>Kind</th><th>Rule</th><th className="num">Hits</th><th className="num">Last</th><th>Tasks</th></tr>
            </thead>
            <tbody>
              {recurring.map((k) => (
                <tr key={k.kind}>
                  <td><button type="button" className={`tag ${kind === k.kind ? "on" : ""}`} onClick={() => setKind(kind === k.kind ? "" : k.kind)}>{k.label}</button></td>
                  <td>{k.rule}</td>
                  <td className="mono num warn">{k.hits}</td>
                  <td className="mono num">{k.lastHit ? shortDate(k.lastHit) : "–"}</td>
                  <td className="mono">
                    {k.questionIds.map((id, i) => (
                      <span key={id}>{i > 0 && ", "}<a href={hrefFor({ name: "task", id })}>{id}</a></span>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="filters">
        <input type="search" placeholder="Search traps, fixes, task ids…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search" />
        <select value={exam} onChange={(e) => { setExam(e.target.value); setDomain(""); }} aria-label="Exam">
          <option value="">All exams</option>
          {EXAMS.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
        <select value={domain} onChange={(e) => setDomain(e.target.value)} aria-label="Domain">
          <option value="">All domains</option>
          {domains.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <label className="check">
          <input type="checkbox" checked={hitOnly} onChange={(e) => setHitOnly(e.target.checked)} />
          Only ones I hit
        </label>
      </section>
      <div className="tags kind-filter">
        {stats.map((k) => (
          <button key={k.kind} type="button" className={`tag ${kind === k.kind ? "on" : ""}`} onClick={() => setKind(kind === k.kind ? "" : k.kind)} title={k.rule}>
            {k.label} <span className="muted">{k.traps}</span>{k.hits > 0 && <span className="warn"> · {k.hits}</span>}
          </button>
        ))}
      </div>

      {groups.length === 0 && (
        <section className="panel"><p className="muted center">No traps match.</p></section>
      )}
      {groups.map((g) => (
        <section className="panel" key={g.kind} id={`kind-${g.kind}`}>
          <div className="panel-head">
            <h2>{g.label}</h2>
            <span className="muted">{g.list.length} trap{g.list.length === 1 ? "" : "s"}{g.hits > 0 && <span className="warn"> · hit {g.hits} time{g.hits === 1 ? "" : "s"}</span>}</span>
          </div>
          <p className="rule">{KIND_INFO[g.kind].rule}</p>
          <TrapList traps={g.list} />
        </section>
      ))}
      <p className="muted tiny">
        {rows.length} of {traps.length} traps. Entries written as plain strings are grouped by a guess from their text; give them a kind in the question file to pin them.
      </p>
    </div>
  );
}
