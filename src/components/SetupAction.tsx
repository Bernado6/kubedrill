import { useEffect, useState } from "react";
import type { Question } from "../schema";
import { captureFromTerminal, contextCommand, sendToTerminal, useBus } from "../lib/terminal";

interface Props {
  question: Question;
  /** Show the ckad-reset and qb task buttons too (task page); set mode keeps just Set up. */
  extras?: boolean;
  /** Called once the setup block has reported ready. */
  onReady?: () => void;
}

type Status = { kind: "idle" } | { kind: "running" } | { kind: "ready"; output: string } | { kind: "failed"; output: string };

/**
 * One click readies the cluster for a task: switch context and namespace,
 * run the setup block already on the node, and wait for it to finish. The
 * setup blocks end with "Task ready. Start your timer.", so that line is
 * the signal; anything else is shown so the problem can be read.
 */
export function SetupAction({ question: q, extras = false, onReady }: Props) {
  const bus = useBus();
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [showOut, setShowOut] = useState(false);

  useEffect(() => {
    setStatus({ kind: "idle" });
    setShowOut(false);
  }, [q.id]);

  const ready = bus.state === "open" && !bus.capturing;

  const run = async () => {
    setStatus({ kind: "running" });
    setShowOut(false);
    try {
      const out = await captureFromTerminal(`${contextCommand(q)} && qb setup ${q.id}`, 300_000);
      const last = out.split("\n").map((l) => l.trim()).filter(Boolean).pop() ?? "";
      if (/ready/i.test(last)) {
        setStatus({ kind: "ready", output: out });
        onReady?.();
      } else {
        setStatus({ kind: "failed", output: out });
      }
    } catch (e) {
      setStatus({ kind: "failed", output: e instanceof Error ? e.message : String(e) });
    }
  };

  const tone = status.kind === "ready" ? "hi" : status.kind === "failed" ? "bad-edge" : "";
  return (
    <section className={`panel prep-actions ${tone}`}>
      <div className="panel-head">
        <p className="eyebrow">Ready the cluster · one click, runs in the terminal</p>
        <span className="mono tiny muted">{q.context} / {q.namespace}</span>
      </div>
      <div className="inline wrap">
        <button type="button" className="btn btn-primary" disabled={!ready} title="kubectl config use-context, set the namespace, then qb setup on the node" onClick={() => void run()}>
          {status.kind === "running" ? "Setting up…" : status.kind === "ready" ? "Set up again ▸" : "Set up this task ▸"}
        </button>
        {extras && (
          <>
            <button type="button" className="btn" disabled={!ready} title="Archive answers, delete practice namespaces, reset every context. Do this first if a previous drill left state." onClick={() => sendToTerminal("ckad-reset")}>
              ckad-reset first
            </button>
            <button type="button" className="btn" disabled={!ready} title="Print the task sheet in the terminal" onClick={() => sendToTerminal(`qb task ${q.id}`)}>
              qb task
            </button>
          </>
        )}
      </div>

      {status.kind === "idle" && (
        <p className="muted tiny">
          Switches the shell to the task's context and namespace and runs the setup block already on the node. If a reset just ran, wait for its namespaces to finish terminating first.
        </p>
      )}
      {status.kind === "running" && <p className="muted tiny">Running the setup block on the node. Images may take a moment to pull the first time.</p>}
      {status.kind === "ready" && (
        <p className="prep-ready">
          <span className="prep-ready-mark">✓</span> Task ready. The shell is on <code>{q.context}</code> / <code>{q.namespace}</code>. Start the clock when you are.
        </p>
      )}
      {status.kind === "failed" && (
        <p className="prep-failed">
          <span className="prep-ready-mark">✗</span> Setup finished without reporting ready. Read the output below; a namespace still terminating from a reset is the usual cause, so wait and set up again.
        </p>
      )}
      {(status.kind === "ready" || status.kind === "failed") && (
        <>
          <p className="tiny">
            <button type="button" className="linkish" onClick={() => setShowOut((s) => !s)}>
              {showOut ? "Hide" : "Show"} what the setup printed
            </button>
          </p>
          {showOut && (
            <pre className="check-out">
              <code>{status.output || "(no output)"}</code>
            </pre>
          )}
        </>
      )}
    </section>
  );
}
