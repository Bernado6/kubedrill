import { useState } from "react";
import type { Question } from "../schema";
import { attemptsFor, deleteAttempt, isFullMarks, type StoredAttempt } from "../lib/attempts";
import { copyText, drillLogLineFor } from "../lib/export";
import { fmtMinutes } from "../lib/format";
import { KIND_INFO, mistakesOf } from "../lib/mistakes";

interface Props {
  question: Question;
  stored: StoredAttempt[];
}

export function AttemptHistory({ question, stored }: Props) {
  const list = attemptsFor(question.id, stored);
  const trapByKey = new Map(mistakesOf(question).map((t) => [t.key, t]));
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (list.length === 0) {
    return (
      <section className="panel">
        <div className="panel-head">
          <h2>Attempts</h2>
        </div>
        <p className="muted">No attempts yet.</p>
      </section>
    );
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Attempts</h2>
        <span className="muted">{list.length} total</span>
      </div>
      <table className="table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Where</th>
            <th className="num">Time</th>
            <th className="num">Score</th>
            <th>Notes</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {list.map((a, i) => {
            const key = a.id ?? `seed-${i}`;
            const pass = isFullMarks(a);
            return (
              <tr key={key}>
                <td className="mono">{a.date}</td>
                <td>{a.where}</td>
                <td className={`mono num ${a.minutes > question.capMinutes ? "bad" : ""}`}>
                  {fmtMinutes(a.minutes)}
                </td>
                <td className={`mono num ${pass ? "ok" : a.scorePercent === 0 ? "bad" : "warn"}`}>
                  {a.scorePercent}/{a.outOf}%
                </td>
                <td className="notes">
                  {a.notes}
                  {a.mistakes.length > 0 && (
                    <div className="tags">
                      {a.mistakes.map((k) => {
                        const t = trapByKey.get(k);
                        return (
                          <span key={k} className="kind-tag" title={t?.text ?? k}>
                            {t ? KIND_INFO[t.kind].label : k}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </td>
                <td className="actions">
                  <button
                    type="button"
                    className="btn btn-sm"
                    title="Copy drill-log line"
                    onClick={async () => {
                      if (await copyText(drillLogLineFor(question, a))) {
                        setCopiedId(key);
                        window.setTimeout(() => setCopiedId(null), 1500);
                      }
                    }}
                  >
                    {copiedId === key ? "Copied" : "Log line"}
                  </button>
                  {a.source === "app" && a.id && (
                    confirmId === a.id ? (
                      <span className="inline">
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => {
                            deleteAttempt(a.id!);
                            setConfirmId(null);
                          }}
                        >
                          Confirm
                        </button>
                        <button type="button" className="btn btn-sm" onClick={() => setConfirmId(null)}>
                          Keep
                        </button>
                      </span>
                    ) : (
                      <button type="button" className="btn btn-sm" onClick={() => setConfirmId(a.id!)}>
                        Delete
                      </button>
                    )
                  )}
                  {a.source === "seed" && <span className="muted tiny">from data/</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
