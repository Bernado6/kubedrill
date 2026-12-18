import { useEffect, useState } from "react";
import type { Question } from "../schema";
import { copyText } from "../lib/export";
import { describeExpect, gradeInTerminal, type GradeOutcome, type Verdict } from "../lib/grade";
import { captureFromTerminal, useBus, useLab } from "../lib/terminal";
import { reqParts } from "../lib/text";

interface Props {
  question: Question;
  /** Fired with one verdict per requirement when automated grading ran. */
  onVerdicts?: (verdicts: Verdict[], outcome: GradeOutcome) => void;
}

/**
 * The Check step's button. With `grading` on the question it runs every
 * assertion on the node, marks each requirement and shows the weighted score.
 * Without it, it runs `qb check <id>` and shows the output for hand marking.
 * Either way the evidence is cluster state pulled into the page.
 */
export function CheckOutput({ question: q, onVerdicts }: Props) {
  const lab = useLab();
  const bus = useBus();
  const [outcome, setOutcome] = useState<GradeOutcome | null>(null);
  const [output, setOutput] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  useEffect(() => {
    setOutcome(null);
    setOutput(null);
    setError(null);
    setShowRaw(false);
  }, [q.id]);

  if (!lab.open) return null;
  const automated = q.grading.length > 0;
  const ready = bus.state === "open" && !bus.capturing;
  const reqs = q.requirements.map(reqParts);

  const run = async () => {
    setError(null);
    try {
      if (automated) {
        const o = await gradeInTerminal(q);
        setOutcome(o);
        onVerdicts?.(o.verdicts, o);
      } else {
        setOutput(await captureFromTerminal(`qb check ${q.id}`));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const evidence = outcome?.raw ?? output;
  const copy = async (text: string) => {
    if (await copyText(text)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <section className={`panel check-run ${outcome ? (outcome.passed === outcome.total ? "hi" : "") : ""}`}>
      <div className="panel-head">
        <p className="eyebrow">{automated ? "Grade my work · on cluster state" : "Run the check from here"}</p>
        <span className="inline">
          {evidence !== null && evidence !== undefined && (
            <button type="button" className="btn btn-sm" onClick={() => void copy(evidence)}>
              {copied ? "Copied" : "Copy output"}
            </button>
          )}
          <button type="button" className="btn btn-primary" disabled={!ready} onClick={() => void run()}>
            {bus.capturing ? "Grading…" : outcome || output !== null ? "Grade again" : automated ? "Grade my work" : `Run qb check ${q.id}`}
          </button>
        </span>
      </div>

      {bus.state !== "open" && <p className="muted tiny">The terminal is not connected. Connect it in the pane, or run the check block there by hand.</p>}
      {error && (
        <p className="error tiny">
          {error}
          {/timed out/.test(error) && " · The shell must be at a prompt: not inside vim, not scrolled (orange [n/m] top right, press q), not mid-command."}
        </p>
      )}

      {outcome && (
        <>
          <div className="grade-score">
            <span className={`grade-big ${outcome.passed === outcome.total ? "ok" : outcome.passed === 0 ? "bad" : "warn"}`}>
              {outcome.score} <small>of {q.weightPercent}%</small>
            </span>
            <span className="muted tiny">
              {outcome.passed} of {outcome.total} parts pass
              {outcome.graded < outcome.total && ` · ${outcome.total - outcome.graded} hand-marked below`}
            </span>
          </div>
          <ol className="grade-list">
            {reqs.map((r, i) => {
              const v = outcome.verdicts[i];
              const mine = outcome.results.filter((x) => x.req === i + 1);
              return (
                <li key={i} className={`grade-req ${v ?? "manual"}`}>
                  <div className="grade-req-head">
                    <span className={`grade-pill ${v ?? "manual"}`}>{v ?? "mark it"}</span>
                    <strong>{i + 1} · {r.title ?? `Part ${i + 1}`}</strong>
                  </div>
                  {mine.length > 0 && (
                    <ul className="grade-checks">
                      {mine.map((c, j) => (
                        <li key={j} className={c.pass ? "ok" : "bad"}>
                          <span className="grade-mark">{c.pass ? "✓" : "✗"}</span>
                          <span className="grade-label">{c.label}</span>
                          <span className="mono tiny grade-actual" title={`expected ${describeExpect(c.expect)}`}>
                            {c.pass ? c.actual || "(empty)" : <>got <b>{c.actual || "(empty)"}</b> · want {describeExpect(c.expect)}</>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      )}

      {output !== null && (
        <pre className="check-out">
          <code>{output || "(no output)"}</code>
        </pre>
      )}

      {outcome && (
        <p className="tiny">
          <button type="button" className="linkish" onClick={() => setShowRaw((s) => !s)}>
            {showRaw ? "Hide" : "Show"} what the shell printed
          </button>
        </p>
      )}
      {outcome && showRaw && (
        <pre className="check-out">
          <code>{outcome.raw || "(no output)"}</code>
        </pre>
      )}

      {!outcome && output === null && bus.state === "open" && (
        <p className="muted tiny">
          {automated
            ? `Runs ${q.grading.length} checks on the node in one go and marks each part from what the cluster says. The shell must be at a prompt, not inside vim.`
            : "Sends the command to the shell, waits for it to finish, and copies the result here. The shell must be at a prompt, not inside vim."}
        </p>
      )}
    </section>
  );
}
