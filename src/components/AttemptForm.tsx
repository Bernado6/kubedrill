import { useState, type FormEvent } from "react";
import type { Question } from "../schema";
import { addAttempt, type StoredAttempt } from "../lib/attempts";
import { copyText, drillLogLineFor } from "../lib/export";
import { fmtMinutes, parseMinutes, todayIso } from "../lib/format";
import { mistakesOf } from "../lib/mistakes";
import { TrapChecklist } from "./TrapChecklist";

interface Props {
  question: Question;
  /** Prefill from the timer, in seconds. */
  elapsedSeconds?: number;
  /** Prefill from the Check step's pass/fail marks. */
  defaultScore?: number;
  onSaved?: (a: StoredAttempt) => void;
}

export function AttemptForm({ question, elapsedSeconds = 0, defaultScore, onSaved }: Props) {
  const [date, setDate] = useState(todayIso());
  const [where, setWhere] = useState("homelab k3s");
  const [minutes, setMinutes] = useState(elapsedSeconds > 0 ? fmtMinutes(elapsedSeconds / 60) : "");
  const [score, setScore] = useState(defaultScore !== undefined ? String(defaultScore) : "");
  const [outOf, setOutOf] = useState(String(question.weightPercent));
  const [notes, setNotes] = useState("");
  const [mistakes, setMistakes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<StoredAttempt | null>(null);
  const [copied, setCopied] = useState(false);

  const useTimerValue = () => setMinutes(fmtMinutes(elapsedSeconds / 60));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const m = parseMinutes(minutes);
    const s = Number(score);
    const o = Number(outOf);
    if (m === null) return setError("Minutes: use 7:30, 7.5 or 7m30s");
    if (!Number.isFinite(s) || s < 0) return setError("Score must be a number ≥ 0");
    if (!Number.isFinite(o) || o <= 0) return setError("Out of must be a positive number");
    if (s > o) return setError("Score cannot exceed the task weight");
    setError(null);
    // The drill-log line wants the main mistake first: when notes are empty,
    // the ticked traps become the notes.
    const tickedTexts = mistakesOf(question).filter((t) => mistakes.includes(t.key)).map((t) => t.text);
    const entry = addAttempt({
      questionId: question.id,
      date,
      where,
      minutes: Math.round(m * 100) / 100,
      scorePercent: s,
      outOf: o,
      notes: notes.trim() || tickedTexts.join("; "),
      mistakes,
    });
    setSaved(entry);
    setScore("");
    setNotes("");
    setMistakes([]);
    onSaved?.(entry);
  };

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Log attempt</h2>
      </div>
      <form className="form" onSubmit={submit}>
        <label>
          Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label>
          Where
          <input value={where} onChange={(e) => setWhere(e.target.value)} required />
        </label>
        <label>
          Minutes
          <span className="inline">
            <input
              className="mono"
              placeholder="7:30"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              required
            />
            {elapsedSeconds > 0 && (
              <button type="button" className="btn btn-sm" onClick={useTimerValue}>
                from timer
              </button>
            )}
          </span>
        </label>
        <label>
          Score (% earned)
          <input
            type="number"
            className="mono"
            min={0}
            step={0.5}
            value={score}
            onChange={(e) => setScore(e.target.value)}
            required
          />
        </label>
        <label>
          Out of
          <input
            type="number"
            className="mono"
            min={0.5}
            step={0.5}
            value={outOf}
            onChange={(e) => setOutOf(e.target.value)}
            required
          />
        </label>
        <div className="wide">
          <p className="form-label">Traps you hit · tick to track the pattern</p>
          <TrapChecklist question={question} ticked={mistakes} onChange={setMistakes} />
        </div>
        <label className="wide">
          Notes (main mistake first; empty = the ticked traps)
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        <div className="form-actions wide">
          <button type="submit" className="btn btn-primary">
            Save attempt
          </button>
          {error && <span className="error">{error}</span>}
        </div>
      </form>
      {saved && (
        <div className="saved">
          <p className="ok">Saved. Drill-log line:</p>
          <div className="inline">
            <code className="logline">{drillLogLineFor(question, saved)}</code>
            <button
              type="button"
              className="btn btn-sm"
              onClick={async () => {
                if (await copyText(drillLogLineFor(question, saved))) {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1500);
                }
              }}
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
