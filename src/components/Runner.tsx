import { useEffect, useState } from "react";
import type { Question } from "../schema";
import { useTimer } from "../hooks/useTimer";
import { addAttempt } from "../lib/attempts";
import { copyText, drillLogLine } from "../lib/export";
import { fmtClock, fmtMinutes, parseMinutes, todayIso } from "../lib/format";
import type { ReportData, SetResult } from "../lib/report";
import { hrefFor } from "../lib/router";
import { contextCommand, sendToTerminal, setLabTask, useBus, useLab } from "../lib/terminal";
import { namesFor, reqParts } from "../lib/text";
import { CheckOutput } from "./CheckOutput";
import { CodeBlock } from "./CodeBlock";
import { Report } from "./Report";
import { RichText } from "./RichText";
import { Timer, timerTone } from "./Timer";
import { TrapChecklist } from "./TrapChecklist";
import { YourTraps } from "./YourTraps";

export interface RunnerProps {
  crumb: string;
  title: string;
  tasks: Question[];
  /** Overall cap in minutes (sum of task caps for a set, 120 for a mock). */
  totalCap: number;
  /** Mock exam: no checks until every task is done, then grade them all. */
  deferGrading: boolean;
  /** Set mode links to the full task page; a mock does not (no reveals). */
  showTaskLinks: boolean;
  report: (tasks: Question[], results: Record<string, SetResult>) => ReportData;
  logTopic: string;
  /** Text under the task list before starting. */
  intro: string;
}

type Phase = "idle" | "task" | "grading" | "summary";

/**
 * Runs an ordered list of tasks on one overall timer. Set mode grades each
 * task as it is finished; mock mode records times as you go and grades all
 * tasks at the end, like the real exam.
 */
export function Runner(p: RunnerProps) {
  const timer = useTimer();
  const [phase, setPhase] = useState<Phase>("idle");
  const [queue, setQueue] = useState<string[]>([]);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [results, setResults] = useState<Record<string, SetResult>>({});
  const [autoMinutes, setAutoMinutes] = useState<Record<string, number>>({});
  const [taskStart, setTaskStart] = useState(0);
  const [gradeList, setGradeList] = useState<string[]>([]);
  // grading inputs
  const [minutes, setMinutes] = useState("");
  const [score, setScore] = useState("");
  const [notes, setNotes] = useState("");
  const [mistakes, setMistakes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [where, setWhere] = useState("homelab k3s");
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  const byId = new Map(p.tasks.map((q) => [q.id, q]));
  const current: Question | undefined = phase === "task" ? byId.get(queue[0]) : phase === "grading" ? byId.get(gradeList[0]) : undefined;
  const taskElapsed = timer.elapsed - taskStart;
  const totalWeight = p.tasks.reduce((s, q) => s + q.weightPercent, 0);
  const lab = useLab();
  const bus = useBus();
  const termReady = lab.open && bus.state === "open";

  // The terminal pane follows the task on screen; cleared when the run ends.
  useEffect(() => {
    if (current) setLabTask({ id: current.id, context: current.context, namespace: current.namespace });
    else setLabTask(null);
  }, [current]);
  useEffect(() => () => setLabTask(null), []);

  const start = () => {
    setQueue(p.tasks.map((q) => q.id));
    setResults({});
    setAutoMinutes({});
    setSkipped(new Set());
    setGradeList([]);
    setTaskStart(0);
    timer.reset();
    timer.start();
    setPhase("task");
  };

  const openGrading = (ids: string[]) => {
    const first = byId.get(ids[0]);
    if (!first) return;
    setGradeList(ids);
    setMinutes(fmtMinutes(autoMinutes[first.id] ?? taskElapsed / 60));
    setScore("");
    setNotes("");
    setMistakes([]);
    setError(null);
    setPhase("grading");
  };

  const done = () => {
    if (!current) return;
    const mins = Math.round((taskElapsed / 60) * 100) / 100;
    const rest = queue.slice(1);
    if (p.deferGrading) {
      const nextAuto = { ...autoMinutes, [current.id]: mins };
      setAutoMinutes(nextAuto);
      setQueue(rest);
      setTaskStart(timer.elapsed);
      if (rest.length === 0) {
        timer.pause();
        const ids = p.tasks.map((q) => q.id).filter((id) => nextAuto[id] !== undefined);
        setGradeList(ids);
        const first = byId.get(ids[0]);
        setMinutes(fmtMinutes(first ? nextAuto[first.id] : 0));
        setScore("");
        setNotes("");
        setMistakes([]);
        setError(null);
        setPhase("grading");
      }
    } else {
      timer.pause();
      setAutoMinutes({ ...autoMinutes, [current.id]: mins });
      openGrading([current.id]);
    }
  };

  const skip = () => {
    if (!current || queue.length < 2 || skipped.has(current.id)) return;
    setSkipped(new Set([...skipped, current.id]));
    setQueue([...queue.slice(1), current.id]);
    setTaskStart(timer.elapsed);
  };

  const record = () => {
    if (!current) return;
    const m = parseMinutes(minutes);
    const s = Number(score);
    if (m === null) return setError("Minutes: use 7:30 or 7.5");
    if (!Number.isFinite(s) || s < 0 || s > current.weightPercent) {
      return setError(`Score must be between 0 and ${current.weightPercent}`);
    }
    setError(null);
    const next = { ...results, [current.id]: { minutes: Math.round(m * 100) / 100, scorePercent: s, outOf: current.weightPercent, notes: notes.trim(), mistakes } };
    setResults(next);
    const restGrades = gradeList.slice(1);
    if (restGrades.length) {
      const nq = byId.get(restGrades[0])!;
      setGradeList(restGrades);
      setMinutes(fmtMinutes(autoMinutes[nq.id] ?? 0));
      setScore("");
      setNotes("");
      setMistakes([]);
      return;
    }
    if (!p.deferGrading && queue.length > 1) {
      setQueue(queue.slice(1));
      setTaskStart(timer.elapsed);
      timer.start();
      setPhase("task");
      return;
    }
    if (!p.deferGrading) setQueue([]);
    setPhase("summary");
  };

  const finished = p.tasks.filter((q) => results[q.id]);
  const scoreSum = finished.reduce((s, q) => s + results[q.id].scorePercent, 0);
  const minutesSum = finished.reduce((s, q) => s + results[q.id].minutes, 0);
  const weakest = [...finished].sort((a, b) => results[a.id].scorePercent / results[a.id].outOf - results[b.id].scorePercent / results[b.id].outOf)[0];
  const logLine = drillLogLine({
    date: todayIso(),
    exam: "CKAD",
    topic: p.logTopic,
    minutes: minutesSum,
    scorePercent: scoreSum,
    outOf: totalWeight,
    mainMistake: weakest ? `${weakest.topic}: ${results[weakest.id].notes || "see task"}` : "",
  });
  const report = phase === "summary" ? p.report(p.tasks, results) : null;

  const saveAll = () => {
    const date = todayIso();
    for (const q of finished) addAttempt({ questionId: q.id, date, where, ...results[q.id] });
    setSaved(true);
  };

  return (
    <article className="task">
      <header className="task-head">
        <div>
          <span className="mono muted">{p.crumb}</span>
          <h1>{p.title}</h1>
        </div>
        <dl className="meta">
          <div><dt>Tasks</dt><dd className="mono">{p.tasks.length}</dd></div>
          <div><dt>Weight</dt><dd className="mono">{totalWeight}%</dd></div>
          <div><dt>Cap</dt><dd className="mono">{p.totalCap} min</dd></div>
        </dl>
      </header>

      {phase !== "idle" && <Timer timer={timer} capMinutes={p.totalCap} label={p.deferGrading ? "Exam clock" : "Set timer"} />}

      {phase === "idle" && (
        <section className="panel">
          <div className="panel-head">
            <h2>Tasks in order</h2>
            <button type="button" className="btn btn-primary" onClick={start}>Start</button>
          </div>
          <table className="table">
            <thead>
              <tr><th>#</th><th>ID</th><th>Topic</th><th>Domain</th><th>Context</th><th>Namespace</th><th className="num">Weight</th><th className="num">Cap</th></tr>
            </thead>
            <tbody>
              {p.tasks.map((q, i) => (
                <tr key={q.id}>
                  <td className="mono">{i + 1}</td>
                  <td className="mono">{p.showTaskLinks ? <a href={hrefFor({ name: "task", id: q.id })} target="_blank" rel="noreferrer">{q.id}</a> : q.id}</td>
                  <td>{q.topic}</td>
                  <td className="muted">{q.domain}</td>
                  <td className="mono">{q.context}</td>
                  <td className="mono">{q.namespace}</td>
                  <td className="mono num">{q.weightPercent}%</td>
                  <td className="mono num">{q.capMinutes}m</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted tiny">{p.intro}</p>
        </section>
      )}
      {phase === "idle" && <YourTraps />}

      {phase === "task" && current && (
        <section className="panel">
          <div className="panel-head">
            <h2>
              Task {p.tasks.findIndex((q) => q.id === current.id) + 1} of {p.tasks.length}
              {skipped.has(current.id) && <span className="muted"> (returned after skip)</span>}
            </h2>
            <span className={`mono tone-${timerTone(taskElapsed, current.capMinutes)}`}>
              this task {fmtClock(taskElapsed)} / cap {current.capMinutes}:00
            </span>
          </div>
          <p className="mono muted">
            {current.id} · {current.weightPercent}% · {current.domain}
            {p.showTaskLinks && <> · <a href={hrefFor({ name: "task", id: current.id })} target="_blank" rel="noreferrer">open full task</a></>}
          </p>
          {termReady && (
            <div className="inline wrap prep-inline">
              <button
                type="button"
                className="btn btn-primary"
                title="kubectl config use-context, set the namespace, then qb setup on the node"
                onClick={() => sendToTerminal(`${contextCommand(current)} && qb setup ${current.id}`)}
              >
                Set up this task ▸
              </button>
              <span className="muted tiny">switches to {current.context} / {current.namespace} and runs the setup block on the node; the set clock keeps running</span>
            </div>
          )}
          <CodeBlock title="context" code={`kubectl config use-context ${current.context}\nkubectl config set-context --current --namespace=${current.namespace}`} />
          <h3>Setup (untimed)</h3>
          <CodeBlock title="setup" code={current.setup} />
          <h3>Situation</h3>
          <p><RichText text={current.situation} names={namesFor(current)} /></p>
          <h3>Task</h3>
          <ol className="reqs">
            {current.requirements.map(reqParts).map((r, i) => (
              <li key={i}>
                {r.title && <strong>{r.title}. </strong>}
                <RichText text={r.text} names={namesFor(current)} />
                {r.warn && <> <span className="warn"><RichText text={r.warn} names={namesFor(current)} /></span></>}
              </li>
            ))}
          </ol>
          <div className="form-actions">
            <button type="button" className="btn btn-primary" onClick={done}>Done</button>
            <button type="button" className="btn" onClick={skip} disabled={queue.length < 2 || skipped.has(current.id)}>
              Skip
            </button>
          </div>
        </section>
      )}

      {phase === "grading" && current && (
        <section className="panel">
          <div className="panel-head">
            <h2>
              Grade {current.id}
              {p.deferGrading && <span className="muted"> · {gradeList.length} left</span>}
            </h2>
            <span className="mono muted">{current.topic}</span>
          </div>
          <CheckOutput question={current} onVerdicts={(_, o) => setScore(String(o.score))} />
          <CodeBlock title="checks" code={current.checks} />
          <h3>Pass criteria</h3>
          <ul>
            {current.passCriteria.map((c, i) => <li key={i}><code>{c}</code></li>)}
          </ul>
          <div className="form">
            <label>
              Minutes
              <input className="mono" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
            </label>
            <label>
              Score (0–{current.weightPercent})
              <input className="mono" type="number" min={0} max={current.weightPercent} step={0.5} value={score} onChange={(e) => setScore(e.target.value)} />
            </label>
            <div className="wide">
              <p className="form-label">Traps you hit</p>
              <TrapChecklist question={current} ticked={mistakes} onChange={setMistakes} />
            </div>
            <label className="wide">
              Main mistake
              <input value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
            <div className="form-actions wide">
              <button type="button" className="btn btn-primary" onClick={record}>
                {gradeList.length > 1 || (!p.deferGrading && queue.length > 1) ? "Record and next" : "Record and finish"}
              </button>
              {!p.deferGrading && (
                <button type="button" className="btn" onClick={() => { timer.start(); setPhase("task"); }}>Back to task</button>
              )}
              {error && <span className="error">{error}</span>}
            </div>
          </div>
        </section>
      )}

      {phase === "summary" && report && (
        <>
          <Report
            data={report}
            actions={
              <>
                <label className="field">
                  <span>Where</span>
                  <input value={where} onChange={(e) => setWhere(e.target.value)} />
                </label>
                <button type="button" className="btn btn-primary btn-block" onClick={saveAll} disabled={saved}>
                  {saved ? "Attempts saved" : "Save all as attempts"}
                </button>
                <button type="button" className="btn btn-block" onClick={() => { setPhase("idle"); setSaved(false); }}>Back</button>
              </>
            }
          >
            <table className="table">
              <thead>
                <tr><th>#</th><th>Topic</th><th className="num">Time</th><th className="num">Cap</th><th className="num">Score</th><th>Main mistake</th></tr>
              </thead>
              <tbody>
                {finished.map((q) => {
                  const r = results[q.id];
                  return (
                    <tr key={q.id}>
                      <td className="mono">{p.tasks.findIndex((x) => x.id === q.id) + 1}</td>
                      <td><a href={hrefFor({ name: "task", id: q.id })}>{q.topic}</a></td>
                      <td className={`mono num ${r.minutes > q.capMinutes ? "bad" : "ok"}`}>{fmtMinutes(r.minutes)}</td>
                      <td className="mono num">{q.capMinutes}m</td>
                      <td className={`mono num ${r.scorePercent >= r.outOf ? "ok" : r.scorePercent === 0 ? "bad" : "warn"}`}>{r.scorePercent}/{r.outOf}%</td>
                      <td>{r.notes}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Report>
          <section className="panel">
            <h3>Drill-log line</h3>
            <div className="inline">
              <code className="logline">{logLine}</code>
              <button type="button" className="btn btn-sm" onClick={async () => { if (await copyText(logLine)) { setCopied(true); window.setTimeout(() => setCopied(false), 1500); } }}>
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="muted tiny">Now run <code>ckad-reset</code> on the node.</p>
          </section>
        </>
      )}
    </article>
  );
}
