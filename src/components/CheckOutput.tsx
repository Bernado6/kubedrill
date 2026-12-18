import { useEffect, useState } from "react";
import { copyText } from "../lib/export";
import { captureFromTerminal, useBus, useLab } from "../lib/terminal";

interface Props {
  questionId: string;
  /** Called with the captured text so the caller can keep it (notes, grading). */
  onOutput?: (text: string) => void;
}

/**
 * Runs `qb check <id>` in the lab terminal and shows what came back, so the
 * grading evidence sits next to the pass criteria instead of in another
 * window. Grading stays yours: the output is cluster state, you mark the parts.
 */
export function CheckOutput({ questionId, onOutput }: Props) {
  const lab = useLab();
  const bus = useBus();
  const [output, setOutput] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setOutput(null);
    setError(null);
  }, [questionId]);

  if (!lab.open) return null;
  const ready = bus.state === "open" && !bus.capturing;

  const run = async () => {
    setError(null);
    try {
      const text = await captureFromTerminal(`qb check ${questionId}`);
      setOutput(text);
      onOutput?.(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <section className="panel check-run">
      <div className="panel-head">
        <p className="eyebrow">Run the check from here</p>
        <span className="inline">
          {output !== null && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={async () => {
                if (await copyText(output)) {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1500);
                }
              }}
            >
              {copied ? "Copied" : "Copy output"}
            </button>
          )}
          <button type="button" className="btn btn-primary btn-sm" disabled={!ready} onClick={() => void run()}>
            {bus.capturing ? "Running…" : output === null ? `Run qb check ${questionId}` : "Run again"}
          </button>
        </span>
      </div>
      {bus.state !== "open" && <p className="muted tiny">The terminal is not connected. Connect it in the pane, or run the check block there by hand.</p>}
      {error && <p className="error tiny">{error}</p>}
      {output !== null && (
        <pre className="check-out">
          <code>{output || "(no output)"}</code>
        </pre>
      )}
      {output === null && bus.state === "open" && (
        <p className="muted tiny">Sends the command to the shell, waits for it to finish, and copies the result here. The shell must be at a prompt, not inside vim.</p>
      )}
    </section>
  );
}
