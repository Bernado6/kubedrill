import { useEffect, useState } from "react";
import type { Question } from "../schema";
import { useTimer } from "../hooks/useTimer";
import { addAttempt } from "../lib/attempts";
import { copyText, drillLogLine } from "../lib/export";
import { fmtClock, fmtMinutes, parseMinutes, todayIso } from "../lib/format";
import { gradeInTerminal, type GradeOutcome } from "../lib/grade";
import type { ReportData, SetResult } from "../lib/report";
import { hrefFor } from "../lib/router";
import { captureFromTerminal, setLabTask, useBus, useLab } from "../lib/terminal";
import { namesFor, reqParts } from "../lib/text";
import { CheckOutput } from "./CheckOutput";
import { CodeBlock } from "./CodeBlock";
import { Report } from "./Report";
import { Chip, RichText } from "./RichText";
import { remaining, Timer, timerTone } from "./Timer";
import { TrapChecklist } from "./TrapChecklist";
import { YourTraps } from "./YourTraps";

export interface RunnerProps {
  crumb: string;
  title: string;
  tasks: Question[];
  /** Overall cap in minutes (sum of task caps for a set, 120 for a mock). */
  totalCap: number;
  /** Mock exam: no checks until you submit, then every task is graded at once. */
  deferGrading: boolean;
  /** Set mode links to the full task page; a mock does not (no reveals). */
  showTaskLinks: boolean;
  report: (tasks: Question[], results: Record<string, SetResult>) => ReportData;
  logTopic: string;
  /** Text under the task list before starting. */
  intro: string;
}

type Phase = "idle" | "prepare" | "task" | "confirm" | "autograde" | "grading" | "summary";
type PrepStatus = "waiting" | "running" | "ready" | "failed";

/** The reset, then a wait until the old practice namespaces are really gone (ckad-reset deletes without waiting). */
const RESET_CMD =
  "ckad-reset; for i in $(seq 1 60); do [ -z \"$(kubectl get ns -l ckad=practice -o name 2>/dev/null)\" ] && break; sleep 2; done; echo RESET-DONE";

/**
 * Runs an ordered list of tasks on one overall timer, the way the exam does:
 * the cluster is prepared for every task before the clock starts, each task
 * shows only its text, and a mock is graded in one pass when you submit.
 * Set mode keeps grading each task as it is finished.
 */
export function Runner(p: RunnerProps) {
  const timer = useTimer();
  const lab = useLab();
  const bus = useBus();
  const termReady = lab.open && bus.state === "open";

  const [phase, setPhase] = useState<Phase>("idle");
  const [queue, setQueue] = useState<string[]>([]);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [results, setResults] = useState<Record<string, SetResult>>({});
  const [autoMinutes, setAutoMinutes] = useState<Record<string, number>>({});
  const [taskStart, setTaskStart] = useState(0);
  const [gradeList, setGradeList] = useState<string[]>([]);
  // preparation
  const [resetFirst, setResetFirst] = useState(true);
  const [prep, setPrep] = useState<Record<string, { status: PrepStatus; output: string }>>({});
  const [prepRunning, setPrepRunning] = useState(false);
  const [prepStage, setPrepStage] = useState("");
  // automated grading on submit
  const [auto, setAuto] = useState<Record<string, { outcome?: GradeOutcome; output?: string; error?: string }>>({});
  const [autoProgress, setAutoProgress] = useState("");
  const [scores, setScores] = useState<Record<string, string>>({});
  const [taskNotes, setTaskNotes] = useState<Record<string, string>>({});
  // grading inputs (set mode)
  const [minutes, setMinutes] = useState("");
  const [score, setScore] = useState("");
  const [notes, setNotes] = useState("");
  const [mistakes, setMistakes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [where, setWhere] = useState("homelab k3s");
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  const byId = new Map(p.tasks.map((q) => [q.id, q]));
  const current: Question | undefined =
    phase === "task" || phase === "confirm" ? byId.get(queue[0]) : phase === "grading" ? byId.get(gradeList[0]) : undefined;
  const taskElapsed = timer.elapsed - taskStart;
  const totalWeight = p.tasks.reduce((s, q) => s + q.weightPercent, 0);

  // The terminal pane follows the task on screen; cleared when the run ends.
  useEffect(() => {
    if (current) setLabTask({ id: current.id, context: current.context, namespace: current.namespace });
    else setLabTask(null);
  }, [current]);
  useEffect(() => () => setLabTask(null), []);

  /* ---------------- preparation ---------------- */

  const begin = () => {
    setResults({});
    setAutoMinutes({});
    setSkipped(new Set());
    setGradeList([]);
    setTaskStart(0);
    setAuto({});
    setScores({});
    setTaskNotes({});
    setSaved(false);
    timer.reset();
    if (termReady) {
      setPrep(Object.fromEntries(p.tasks.map((q) => [q.id, { status: "waiting" as PrepStatus, output: "" }])));
      setPhase("prepare");
    } else {
      startClock();
    }
  };

  const startClock = () => {
    setQueue(p.tasks.map((q) => q.id));
    setTaskStart(0);
    timer.start();
    setPhase("task");
  };

  const setupOne = async (q: Question) => {
    setPrep((s) => ({ ...s, [q.id]: { status: "running", output: "" } }));
    try {
      const out = await captureFromTerminal(`qb setup ${q.id}`, 300_000);
      const last = out.split("\n").map((l) => l.trim()).filter(Boolean).pop() ?? "";
      setPrep((s) => ({ ...s, [q.id]: { status: /ready/i.test(last) ? "ready" : "failed", output: out } }));
    } catch (e) {
      setPrep((s) => ({ ...s, [q.id]: { status: "failed", output: e instanceof Error ? e.message : String(e) } }));
    }
  };

  const prepareAll = async (only?: string[]) => {
    setPrepRunning(true);
    try {
      if (resetFirst && !only) {
        setPrepStage("Resetting the cluster and waiting for old namespaces to go");
        try {
          await captureFromTerminal(RESET_CMD, 180_000);
        } catch (e) {
          setPrepStage(`Reset did not finish: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
      const list = only ? p.tasks.filter((q) => only.includes(q.id)) : p.tasks;
      for (let i = 0; i < list.length; i++) {
        setPrepStage(`Setting up task ${p.tasks.indexOf(list[i]) + 1} of ${p.tasks.length}: ${list[i].id}`);
        await setupOne(list[i]);
      }
      setPrepStage("");
    } finally {
      setPrepRunning(false);
    }
  };

  const prepStatuses = Object.values(prep).map((x) => x.status);
  const prepDone = prepStatuses.length > 0 && prepStatuses.every((s) => s === "ready" || s === "failed") && !prepRunning;
  const prepFailed = Object.entries(prep).filter(([, v]) => v.status === "failed").map(([id]) => id);

  /* ---------------- tasks ---------------- */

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
      setAutoMinutes({ ...autoMinutes, [current.id]: mins });
      setQueue(rest);
      setTaskStart(timer.elapsed);
      if (rest.length === 0) submit({ ...autoMinutes, [current.id]: mins });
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

  /* ---------------- submit + automated grading (mock) ---------------- */

  const submit = async (minutesSoFar: Record<string, number>) => {
    timer.pause();
    const mins = { ...minutesSoFar }; // confirmSubmit and done() already counted the open task's time
    setAutoMinutes(mins);
    setQueue([]);
    if (!termReady) {
      // No terminal: grade by hand, task by task, as before.
      const ids = p.tasks.map((q) => q.id);
      setGradeList(ids);
      setMinutes(fmtMinutes(mins[ids[0]] ?? 0));
      setScore("");
      setNotes("");
      setMistakes([]);
      setError(null);
      setPhase("grading");
      return;
    }
    setPhase("autograde");
    const got: typeof auto = {};
    const initialScores: Record<string, string> = {};
    for (let i = 0; i < p.tasks.length; i++) {
      const q = p.tasks[i];
      setAutoProgress(`Grading task ${i + 1} of ${p.tasks.length}: ${q.id}`);
      try {
        if (q.grading.length) {
          const o = await gradeInTerminal(q);
          got[q.id] = { outcome: o };
          initialScores[q.id] = String(o.score);
        } else {
          got[q.id] = { output: await captureFromTerminal(`qb check ${q.id}`, 180_000) };
        }
      } catch (e) {
        got[q.id] = { error: e instanceof Error ? e.message : String(e) };
      }
      setAuto({ ...got });
    }
    setScores(initialScores);
    setAutoProgress("");
    setPhase("grading");
  };

  const confirmSubmit = () => {
    const mins = { ...autoMinutes };
    if (current) mins[current.id] = Math.round((taskElapsed / 60) * 100) / 100;
    void submit(mins);
  };

  /* ---------------- grading ---------------- */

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

  /** Mock results page → one click records every task. */
  const recordExam = () => {
    const next: Record<string, SetResult> = {};
    for (const q of p.tasks) {
      const s = Number(scores[q.id] ?? "");
      if (!Number.isFinite(s) || s < 0 || s > q.weightPercent) {
        setError(`${q.id}: score must be between 0 and ${q.weightPercent}`);
        return;
      }
      const attempted = autoMinutes[q.id] !== undefined;
      next[q.id] = {
        minutes: autoMinutes[q.id] ?? 0,
        scorePercent: s,
        outOf: q.weightPercent,
        notes: (taskNotes[q.id] ?? "").trim() || (attempted ? "" : "not reached in the mock"),
        mistakes: [],
      };
    }
    setError(null);
    setResults(next);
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

  const examView = termReady; // with a shell beside the task, the page shows only what the exam shows
  const unfinished = queue.length;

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

      {(phase === "task" || phase === "confirm" || phase === "grading" || phase === "autograde") && (
        <Timer timer={timer} capMinutes={p.totalCap} label={p.deferGrading ? "Exam clock" : "Set timer"} />
      )}

      {phase === "idle" && (
        <section className="panel">
          <div className="panel-head">
            <h2>Tasks in order</h2>
            <button type="button" className="btn btn-primary" onClick={begin}>
              {termReady ? "Prepare the cluster" : "Start"}
            </button>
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
          <p className="muted tiny">
            {termReady
              ? `With the terminal connected, Prepare resets the cluster and runs every setup block before the clock starts, as the exam environment is provisioned before you sit down. ${p.deferGrading ? "Tasks show only their text; grading happens in one pass when you submit." : "Each task is graded as soon as you say Done."}`
              : p.intro}
          </p>
        </section>
      )}
      {phase === "idle" && <YourTraps />}

      {phase === "prepare" && (
        <section className="panel">
          <div className="panel-head">
            <h2>Preparing the cluster</h2>
            {!prepRunning && prepStatuses.every((s) => s === "waiting") && (
              <span className="inline">
                <label className="check">
                  <input type="checkbox" checked={resetFirst} onChange={(e) => setResetFirst(e.target.checked)} />
                  ckad-reset first
                </label>
                <button type="button" className="btn btn-primary" onClick={() => void prepareAll()}>
                  Set up {p.tasks.length} tasks
                </button>
              </span>
            )}
            {prepDone && (
              <span className="inline">
                {prepFailed.length > 0 && (
                  <button type="button" className="btn" onClick={() => void prepareAll(prepFailed)}>
                    Retry {prepFailed.length} failed
                  </button>
                )}
                <button type="button" className="btn btn-primary btn-lg" onClick={startClock}>
                  {prepFailed.length ? "Start anyway" : p.deferGrading ? "Start the exam" : "Start the set"}
                </button>
              </span>
            )}
          </div>
          {prepStage && <p className="muted tiny">{prepStage}…</p>}
          <ol className="prep-list">
            {p.tasks.map((q, i) => {
              const s = prep[q.id]?.status ?? "waiting";
              return (
                <li key={q.id} className={`prep-row ${s}`}>
                  <span className={`lab-dot ${s === "ready" ? "ok" : s === "failed" ? "bad" : s === "running" ? "warn" : ""}`} />
                  <span className="mono muted">{i + 1}</span>
                  <span className="mono">{q.id}</span>
                  <span className="muted">{q.namespace}</span>
                  <span className={`mono tiny prep-status ${s}`}>{s === "running" ? "setting up…" : s}</span>
                  {s === "failed" && (
                    <details className="prep-out">
                      <summary className="tiny">what it printed</summary>
                      <pre className="check-out"><code>{prep[q.id]?.output || "(no output)"}</code></pre>
                    </details>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="muted tiny">
            Untimed. Each setup block runs on the node in order; a failed one usually means its namespace was still terminating, so Retry after a few seconds. The clock starts only when you press Start.
          </p>
        </section>
      )}

      {(phase === "task" || phase === "confirm") && current && (
        <section className="panel exam-task">
          <div className="panel-head">
            <h2>
              Task {p.tasks.findIndex((q) => q.id === current.id) + 1} of {p.tasks.length}
              {skipped.has(current.id) && <span className="muted"> (returned after skip)</span>}
            </h2>
            <span className={`mono tone-${timerTone(taskElapsed, current.capMinutes)}`}>
              {remaining(taskElapsed, current.capMinutes).over > 0
                ? `this task over its cap by ${fmtClock(remaining(taskElapsed, current.capMinutes).over)}`
                : `this task ${fmtClock(remaining(taskElapsed, current.capMinutes).left)} left of ${current.capMinutes}:00`}
            </span>
          </div>
          <p className="mono muted tiny">
            {current.id} · {current.weightPercent}% · {current.domain}
            {p.showTaskLinks && !examView && <> · <a href={hrefFor({ name: "task", id: current.id })} target="_blank" rel="noreferrer">open full task</a></>}
          </p>

          {examView ? (
            <div className="exam-infobox">
              <p>
                Set configuration context: <Chip value={`kubectl config use-context ${current.context}`} kind="value" />
              </p>
              <p className="muted tiny">Namespace <Chip value={current.namespace} kind="resource" /> · the shell's real context and namespace are bottom-right of the terminal.</p>
            </div>
          ) : (
            <>
              <CodeBlock title="context" code={`kubectl config use-context ${current.context}\nkubectl config set-context --current --namespace=${current.namespace}`} />
              <h3>Setup (untimed)</h3>
              <CodeBlock title="setup" code={current.setup} />
            </>
          )}

          <h3>Situation</h3>
          <p className="situation"><RichText text={current.situation} names={namesFor(current)} /></p>
          <h3>Task</h3>
          <ol className="reqs exam-reqs">
            {current.requirements.map(reqParts).map((r, i) => (
              <li key={i}>
                {r.title && <strong>{r.title}. </strong>}
                <RichText text={r.text} names={namesFor(current)} />
                {r.warn && <> <span className="warn"><RichText text={r.warn} names={namesFor(current)} /></span></>}
              </li>
            ))}
          </ol>

          {phase === "confirm" ? (
            <div className="confirm-box">
              <p>
                <strong>Submit the exam now?</strong> {unfinished > 0 ? `${unfinished} task${unfinished === 1 ? "" : "s"} not reached will be graded as they stand.` : "Every task has been marked done."} Grading runs on cluster state; nothing is recorded until you confirm the results.
              </p>
              <div className="form-actions">
                <button type="button" className="btn btn-primary" onClick={confirmSubmit}>Yes, submit</button>
                <button type="button" className="btn" onClick={() => setPhase("task")}>Keep working</button>
              </div>
            </div>
          ) : (
            <div className="form-actions">
              <button type="button" className="btn btn-primary" onClick={done}>Done</button>
              <button type="button" className="btn" onClick={skip} disabled={queue.length < 2 || skipped.has(current.id)}>
                Skip
              </button>
              {p.deferGrading && (
                <button type="button" className="btn btn-submit" onClick={() => setPhase("confirm")}>
                  Submit exam
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {phase === "autograde" && (
        <section className="panel">
          <h2>Grading on cluster state</h2>
          <p className="muted tiny">{autoProgress || "Starting"}…</p>
          <ol className="prep-list">
            {p.tasks.map((q, i) => {
              const a = auto[q.id];
              const s = !a ? "waiting" : a.error ? "failed" : "ready";
              return (
                <li key={q.id} className={`prep-row ${s}`}>
                  <span className={`lab-dot ${s === "ready" ? "ok" : s === "failed" ? "bad" : ""}`} />
                  <span className="mono muted">{i + 1}</span>
                  <span className="mono">{q.id}</span>
                  <span className="mono tiny muted">
                    {a?.outcome ? `${a.outcome.score} of ${q.weightPercent}%` : a?.output !== undefined ? "output captured, mark by hand" : a?.error ?? ""}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {phase === "grading" && p.deferGrading && termReady && (
        <section className="panel">
          <div className="panel-head">
            <h2>Results · {p.tasks.filter((q) => auto[q.id]?.outcome).length} graded automatically, {p.tasks.filter((q) => !auto[q.id]?.outcome).length} to mark by hand</h2>
            <button type="button" className="btn btn-primary" onClick={recordExam}>Record the exam</button>
          </div>
          {error && <p className="error tiny">{error}</p>}
          <ol className="results-list">
            {p.tasks.map((q, i) => {
              const a = auto[q.id];
              const o = a?.outcome;
              const reqs = q.requirements.map(reqParts);
              return (
                <li key={q.id} className={`result-row ${o ? (o.passed === o.total ? "pass" : o.passed === 0 ? "fail" : "part") : "manual"}`}>
                  <div className="result-head">
                    <span className="mono muted">{i + 1}</span>
                    <strong>{q.topic}</strong>
                    <span className="mono tiny muted">{q.id} · {autoMinutes[q.id] !== undefined ? fmtMinutes(autoMinutes[q.id]) : "not reached"} · cap {q.capMinutes}m</span>
                    <label className="result-score">
                      <input
                        className="mono"
                        type="number"
                        min={0}
                        max={q.weightPercent}
                        step={0.5}
                        value={scores[q.id] ?? ""}
                        onChange={(e) => setScores({ ...scores, [q.id]: e.target.value })}
                        placeholder="0"
                      />
                      <span className="muted tiny">of {q.weightPercent}%</span>
                    </label>
                  </div>
                  {o && (
                    <ul className="grade-checks">
                      {reqs.map((r, j) => (
                        <li key={j} className={o.verdicts[j] === "pass" ? "ok" : o.verdicts[j] === "fail" ? "bad" : ""}>
                          <span className="grade-mark">{o.verdicts[j] === "pass" ? "✓" : o.verdicts[j] === "fail" ? "✗" : "·"}</span>
                          <span className="grade-label">{j + 1} · {r.title ?? `Part ${j + 1}`}</span>
                          {o.verdicts[j] === "fail" && (
                            <span className="mono tiny grade-actual">
                              {o.results.filter((x) => x.req === j + 1 && !x.pass).map((x) => `${x.label}: got ${x.actual || "(empty)"}`).join(" · ")}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                  {!o && (
                    <details className="prep-out" open>
                      <summary className="tiny">{a?.error ? `could not run the check: ${a.error}` : "check output and pass criteria · mark it from these"}</summary>
                      <div className="result-manual">
                        <pre className="check-out"><code>{a?.output || "(no output)"}</code></pre>
                        <ul className="criteria">
                          {q.passCriteria.map((c, k) => <li key={k}><code>{c}</code></li>)}
                        </ul>
                      </div>
                    </details>
                  )}
                  <input
                    className="result-notes"
                    placeholder="main mistake (optional)"
                    value={taskNotes[q.id] ?? ""}
                    onChange={(e) => setTaskNotes({ ...taskNotes, [q.id]: e.target.value })}
                  />
                </li>
              );
            })}
          </ol>
          <div className="form-actions">
            <button type="button" className="btn btn-primary" onClick={recordExam}>Record the exam</button>
            <span className="muted tiny">Nothing is saved until the summary's Save button; leaving now discards the run.</span>
          </div>
        </section>
      )}

      {phase === "grading" && !(p.deferGrading && termReady) && current && (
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
