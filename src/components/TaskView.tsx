import { useEffect, useState } from "react";
import { useTimer } from "../hooks/useTimer";
import { useStoredAttempts } from "../lib/attempts";
import { docsFor } from "../lib/docs";
import { copyText, downloadText, questionToMarkdown } from "../lib/export";
import type { Verdict } from "../lib/grade";
import { setLastQuestion, setVerified, useVerified } from "../lib/prefs";
import { questionById } from "../lib/questions";
import { hrefFor } from "../lib/router";
import { contextCommand, sendToTerminal, setLabTask, useBus, useLab } from "../lib/terminal";
import { namesFor, reqParts } from "../lib/text";
import { trapsFor } from "../lib/traps";
import { AttemptForm } from "./AttemptForm";
import { AttemptHistory } from "./AttemptHistory";
import { CheckOutput } from "./CheckOutput";
import { CodeBlock } from "./CodeBlock";
import { Explain } from "./Explain";
import { Chip, RichText } from "./RichText";
import { NextTask, SetNav } from "./SetNav";
import { Timer } from "./Timer";
import { TimerCard } from "./TimerCard";
import { TrapGroups } from "./TrapList";
import { Tutor } from "./Tutor";
import { YourTraps } from "./YourTraps";

type Step = "prepare" | "solve" | "check" | "review" | "log";
const STEPS: { id: Step; label: string }[] = [
  { id: "prepare", label: "Prepare" },
  { id: "solve", label: "Solve" },
  { id: "check", label: "Check" },
  { id: "review", label: "Review" },
  { id: "log", label: "Log" },
];

/**
 * Layout of designs/Question workspace@1x.png: five steps, chips, checklist,
 * timer card, names. With the lab terminal open the pane is narrow, so the
 * side column folds away: the timer becomes a slim sticky bar and the names
 * a collapsible row.
 */
export function TaskView({ id }: { id: string }) {
  const q = questionById.get(id);
  const stored = useStoredAttempts();
  const verified = useVerified();
  const timer = useTimer();
  const [step, setStep] = useState<Step>("prepare");
  const [ticked, setTicked] = useState<boolean[]>([]);
  const [verdicts, setVerdicts] = useState<Verdict[]>([]);
  const [copied, setCopied] = useState(false);
  const lab = useLab();
  const bus = useBus();
  const termReady = lab.open && bus.state === "open";
  const compact = lab.open;

  useEffect(() => {
    if (q) setLastQuestion(q.id);
  }, [q]);
  // The terminal pane shows the context and namespace this task expects, until you leave it.
  useEffect(() => {
    if (q) setLabTask({ id: q.id, context: q.context, namespace: q.namespace });
    return () => setLabTask(null);
  }, [q]);
  // A new task starts at Prepare with a fresh clock, even when reached from the previous task.
  useEffect(() => {
    setStep("prepare");
    setTicked([]);
    setVerdicts([]);
  }, [id]);

  if (!q) {
    return (
      <section className="panel">
        <h1>Not found</h1>
        <p>
          No question with id <code>{id}</code>. <a href={hrefFor({ name: "list" })}>Back to the list</a>.
        </p>
      </section>
    );
  }

  const names = namesFor(q);
  const reqs = q.requirements.map(reqParts);
  const traps = trapsFor(q, stored);
  const trapHits = traps.reduce((s, t) => s + t.hits.length, 0);
  const docs = docsFor(q);
  const doneCount = ticked.filter(Boolean).length;
  const passCount = verdicts.filter((v) => v === "pass").length;
  const graded = verdicts.filter(Boolean).length;
  // Exam-style partial credit: weight split evenly over the requirements.
  const suggestedScore = graded ? Math.round((q.weightPercent * passCount) / reqs.length * 2) / 2 : undefined;
  const md = () => questionToMarkdown(q);

  const startTask = () => {
    timer.start();
    setStep("solve");
  };
  const stopAndCheck = () => {
    timer.pause();
    setStep("check");
  };

  return (
    <article className="workspace">
      <p className="mono muted tiny">{q.id}</p>
      <h1 className="display">{q.topic}</h1>
      <div className="badges">
        <span className="badge-x on">{q.exam}</span>
        <span className="badge-x">{q.domain}</span>
        <span className="badge-x">Weight {q.weightPercent}%</span>
        <span className="badge-x">Cap {q.capMinutes} min</span>
        <span className="badge-x">{q.kind}</span>
      </div>

      <nav className="steps-nav" aria-label="Steps">
        {STEPS.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className={`step-tab ${step === s.id ? "on" : ""}`}
            onClick={() => setStep(s.id)}
          >
            <span className="step-i">{i + 1}</span> {s.label}
          </button>
        ))}
      </nav>

      {compact && <Timer timer={timer} capMinutes={q.capMinutes} />}

      <div className={`ws-grid ${compact ? "compact" : ""}`}>
        <div className="ws-main">
          {compact && (
            <details className="names-inline">
              <summary>
                <span className="eyebrow">Names and paths</span>
                <span className="muted tiny">{names.length} · tap a chip to copy it exactly</span>
              </summary>
              <div className="names-row">
                {names.map((n) => (
                  <span key={`${n.label}-${n.value}`} className="names-item">
                    <span className="muted tiny">{n.label}</span>
                    <Chip value={n.value} kind={n.kind} />
                  </span>
                ))}
              </div>
            </details>
          )}
          {step === "prepare" && (
            <>
              {termReady && (
                <section className="panel hi prep-actions">
                  <div className="panel-head">
                    <p className="eyebrow">Ready the cluster · one click, runs in the terminal</p>
                    <span className="mono tiny muted">{q.context} / {q.namespace}</span>
                  </div>
                  <div className="inline wrap">
                    <button
                      type="button"
                      className="btn btn-primary"
                      title="kubectl config use-context, set the namespace, then qb setup on the node"
                      onClick={() => sendToTerminal(`${contextCommand(q)} && qb setup ${q.id}`)}
                    >
                      Set up this task ▸
                    </button>
                    <button type="button" className="btn" title="Archive answers, delete practice namespaces, reset every context. Do this first if a previous drill left state." onClick={() => sendToTerminal("ckad-reset")}>
                      ckad-reset first
                    </button>
                    <button type="button" className="btn" title="Print the task sheet in the terminal" onClick={() => sendToTerminal(`qb task ${q.id}`)}>
                      qb task
                    </button>
                  </div>
                  <p className="muted tiny">
                    Set up switches the shell to the task's context and namespace and runs the setup block already on the node. If a reset just ran, wait for its namespaces to finish terminating before setting up.
                  </p>
                </section>
              )}
              <section className="panel">
                <p className="eyebrow">0 · Warm-up, every task, like the exam</p>
                <p>
                  The exam has you <code>ssh</code> to a host per task and <code>exit</code> after. Rehearse the hop on the homelab, then the four lines that cost you marks when skipped. The vim line stops YAML indentation slips when pasting.
                </p>
                <CodeBlock title="warm-up · type it, line by line" run="none" code={`ssh localhost          # exam: ssh <host> named in the task; exit when done\nalias k=kubectl; complete -o default -F __start_kubectl k   # preset on exam hosts; verify with: k get po<Tab>\nexport do="--dry-run=client -o yaml" now="--force --grace-period=0"\necho $do; echo $now\nprintf 'set ts=2 sw=2 et\\n' > ~/.vimrc   # in vim before pasting YAML: :set paste`} />
              </section>
              <YourTraps />
              <Tutor question={q} mode="prepare" />
              <section className="panel">
                <p className="eyebrow">1 · Reset and switch context</p>
                <p>
                  Run <code>ckad-reset</code> if a previous drill left state behind, then paste this on the node. Setting the namespace once is what stops commands landing in <code>default</code>.
                </p>
                <CodeBlock title="run first" code={`kubectl config use-context ${q.context}\nkubectl config set-context --current --namespace=${q.namespace}`} />
                <p className="muted tiny">On the node with the blocks copied: <code>qb task {q.id}</code>, <code>qb setup {q.id}</code>, <code>qb check {q.id}</code>.</p>
              </section>
              <section className="panel">
                <div className="panel-head">
                  <p className="eyebrow">2 · Build the starting state (untimed)</p>
                  {termReady && <span className="muted tiny">already done if you pressed Set up above</span>}
                </div>
                <CodeBlock title="setup" code={q.setup} />
                {Object.keys(q.requires).length > 0 && (
                  <p className="muted tiny">
                    Needs: {Object.entries(q.requires).map(([k, v]) => `${k}=${String(v)}`).join(", ")}
                  </p>
                )}
                <p className="muted tiny">If the namespace is still terminating from a reset, wait ten seconds and paste again.</p>
              </section>
              <div className="ws-actions">
                <button type="button" className="btn btn-primary btn-lg" onClick={startTask}>
                  Start the task and the clock
                </button>
              </div>
            </>
          )}

          {step === "solve" && (
            <>
              <section className="panel">
                <p className="eyebrow">Situation</p>
                <p className="situation"><RichText text={q.situation} names={names} /></p>
                <p className="muted tiny legend">
                  Click to copy: <span className="chipx resource">resource name</span> <span className="chipx path">file path</span> <span className="chipx value">exact value or command</span>
                </p>
              </section>
              <section className="panel">
                <div className="panel-head">
                  <p className="eyebrow">Task · tick each part as you finish it</p>
                  <span className="mono ok tiny">{doneCount} of {reqs.length} done</span>
                </div>
                <ol className="req-cards">
                  {reqs.map((r, i) => (
                    <li key={i} className={`req-card ${ticked[i] ? "done" : ""}`}>
                      <label className="req-check">
                        <input
                          type="checkbox"
                          checked={!!ticked[i]}
                          onChange={(e) => {
                            const next = [...ticked];
                            next[i] = e.target.checked;
                            setTicked(next);
                          }}
                        />
                      </label>
                      <div>
                        <h3>{i + 1} · {r.title ?? `Part ${i + 1}`}</h3>
                        <p><RichText text={r.text} names={names} /></p>
                        {r.warn && <p className="warn-box"><RichText text={r.warn} names={names} /></p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
              <div className="ws-actions">
                <button type="button" className="btn btn-primary btn-lg" onClick={stopAndCheck}>
                  Stop the clock and check my work
                </button>
              </div>
              <Tutor question={q} mode="solve" />
            </>
          )}

          {step === "check" && (
            <>
              <CheckOutput question={q} onVerdicts={(v) => setVerdicts(v)} />
              <details className="panel fold" open={!(lab.open && q.grading.length > 0)}>
                <summary>
                  <span className="eyebrow">Check block and pass criteria · for marking by hand</span>
                  <span className="muted tiny">{lab.open && q.grading.length > 0 ? "the grader above runs the same facts" : "run on the node, grade on cluster state"}</span>
                </summary>
                <CodeBlock title="checks" code={q.checks} />
                <p className="eyebrow fold-sub">What a passing output looks like</p>
                <ul className="criteria">
                  {q.passCriteria.map((c, i) => <li key={i}><code>{c}</code></li>)}
                </ul>
              </details>
              <section className="panel">
                <div className="panel-head">
                  <p className="eyebrow">Mark each part · pass or fail, cluster state only</p>
                  <span className="mono tiny">
                    {graded ? `${passCount} of ${reqs.length} passed · suggested ${suggestedScore} of ${q.weightPercent}%` : "nothing marked yet"}
                  </span>
                </div>
                <ol className="req-cards">
                  {reqs.map((r, i) => (
                    <li key={i} className={`req-card ${verdicts[i] === "pass" ? "done" : verdicts[i] === "fail" ? "failed" : ""}`}>
                      <div className="verdict">
                        {(["pass", "fail"] as const).map((v) => (
                          <button
                            key={v}
                            type="button"
                            className={`chip sm ${verdicts[i] === v ? (v === "pass" ? "on" : "on-bad") : ""}`}
                            onClick={() => {
                              const next = [...verdicts];
                              next[i] = next[i] === v ? undefined : v;
                              setVerdicts(next);
                            }}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                      <div>
                        <h3>{i + 1} · {r.title ?? `Part ${i + 1}`}</h3>
                        <p className="muted tiny"><RichText text={r.text} names={names} /></p>
                        {r.warn && <p className="muted tiny"><RichText text={r.warn} names={names} /></p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
              <div className="ws-actions">
                <button type="button" className="btn btn-primary btn-lg" onClick={() => setStep("review")}>
                  Review the solution
                </button>
                <button type="button" className="btn btn-lg" onClick={() => setStep("log")}>
                  Skip to log
                </button>
              </div>
            </>
          )}

          {step === "review" && (
            <>
              <section className="panel">
                <p className="eyebrow">Method</p>
                <p className="method"><RichText text={q.method} names={names} /></p>
              </section>
              <section className="panel">
                <div className="panel-head">
                  <p className="eyebrow">Fastest reference solution</p>
                  <span className="muted tiny">names are chips: click to copy</span>
                </div>
                <ol className="solution">
                  {q.solution.map((s, i) => (
                    <li key={i}>
                      <CodeBlock title={`step ${i + 1}`} code={s.cmd} run="paste" />
                      <Explain text={s.explain} names={names} />
                      {s.docs && s.docs.length > 0 && (
                        <p className="doc-links tiny">
                          <span className="muted">Docs</span>
                          {s.docs.map((d) => (
                            <a key={d.url} href={d.url} target="_blank" rel="noreferrer">{d.title}</a>
                          ))}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
              {docs.length > 0 && (
                <section className="panel">
                  <div className="panel-head">
                    <p className="eyebrow">Where it is in the docs</p>
                    <span className="muted tiny">kubernetes.io and helm.sh are open in the exam</span>
                  </div>
                  <ul className="doc-list">
                    {docs.map((d) => (
                      <li key={d.url}>
                        <a href={d.url} target="_blank" rel="noreferrer">{d.title}</a>
                        <span className="mono muted tiny">{d.url.replace(/^https:\/\/(www\.)?/, "")}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <section className="panel">
                <p className="eyebrow">Lessons</p>
                <ul>
                  {q.lessons.map((l, i) => <li key={i}>{l}</li>)}
                </ul>
              </section>
              <section className="panel">
                <div className="panel-head">
                  <p className="eyebrow">Common mistakes</p>
                  <span className="mono tiny">
                    {trapHits ? <span className="warn">you hit {trapHits} here before</span> : <span className="muted">none ticked yet</span>}
                    {" · "}<a href={hrefFor({ name: "mistakes" })}>all mistakes</a>
                  </span>
                </div>
                <TrapGroups traps={traps} />
              </section>
              <Tutor question={q} mode="review" />
              <div className="ws-actions">
                <button type="button" className="btn btn-primary btn-lg" onClick={() => setStep("log")}>
                  Log this attempt
                </button>
              </div>
            </>
          )}

          {step === "log" && (
            <>
              <section className={`panel ${verified.has(q.id) ? "hi" : ""}`}>
                <label className="check">
                  <input type="checkbox" checked={verified.has(q.id)} onChange={(e) => setVerified(q.id, e.target.checked)} />
                  The check block ran correctly on the cluster for this question
                </label>
                <p className="muted tiny">Untick if a check misbehaves; questions are written but not yet proven on the homelab.</p>
              </section>
              <AttemptForm question={q} elapsedSeconds={timer.elapsed} defaultScore={suggestedScore} />
              <AttemptHistory question={q} stored={stored} />
              <section className="panel">
                <p className="eyebrow">Export</p>
                <div className="inline wrap">
                  <button type="button" className="btn" onClick={() => downloadText(`${q.id}.md`, md(), "text/markdown")}>
                    Download markdown
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={async () => {
                      if (await copyText(md())) {
                        setCopied(true);
                        window.setTimeout(() => setCopied(false), 1500);
                      }
                    }}
                  >
                    {copied ? "Copied" : "Copy markdown"}
                  </button>
                  <a className="btn" href={hrefFor({ name: "list" })}>All questions</a>
                </div>
              </section>
              <div className="ws-actions">
                <NextTask q={q} />
              </div>
            </>
          )}
        </div>

        {!compact && (
          <aside className="ws-side">
            <TimerCard timer={timer} capMinutes={q.capMinutes} />
            <SetNav q={q} />
            <section className="panel names">
              <h2 className="h-md">Names and paths</h2>
              <p className="muted tiny">Tap a row to copy it exactly. No typos on exam day.</p>
              <ul>
                {names.map((n) => (
                  <li key={`${n.label}-${n.value}`}>
                    <span className="muted">{n.label}</span>
                    <Chip value={n.value} kind={n.kind} />
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        )}
      </div>
    </article>
  );
}
