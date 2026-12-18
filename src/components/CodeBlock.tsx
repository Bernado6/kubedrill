import { useEffect, useState } from "react";
import { copyText } from "../lib/export";
import { sendToTerminal, useBus, useLab } from "../lib/terminal";

interface Props {
  code: string;
  title?: string;
  /**
   * How the Run button behaves when the terminal pane is connected:
   *   "run"   type the block into the shell and press Enter (default)
   *   "paste" type it in and leave the cursor there, for you to edit or confirm
   *   "none"  no Run button (reference-only blocks)
   */
  run?: "run" | "paste" | "none";
}

/** Monospace block with Copy, and Run when the lab terminal is open. Content is never reformatted. */
export function CodeBlock({ code, title = "bash", run = "run" }: Props) {
  const [copied, setCopied] = useState(false);
  const [sent, setSent] = useState(false);
  const lab = useLab();
  const bus = useBus();
  const canRun = run !== "none" && lab.open && bus.state === "open";

  useEffect(() => {
    if (!copied && !sent) return;
    const t = window.setTimeout(() => {
      setCopied(false);
      setSent(false);
    }, 1500);
    return () => window.clearTimeout(t);
  }, [copied, sent]);

  return (
    <div className="code">
      <div className="code-bar">
        <span className="code-title">{title}</span>
        <span className="inline">
          {canRun && (
            <button
              type="button"
              className="btn btn-sm btn-run"
              title={run === "paste" ? "Type this into the terminal without running it" : "Run this in the terminal"}
              onClick={() => {
                if (sendToTerminal(code, { enter: run === "run" })) setSent(true);
              }}
            >
              {sent ? "Sent" : run === "paste" ? "Type ▸" : "Run ▸"}
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={async () => {
              if (await copyText(code)) setCopied(true);
            }}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </span>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}
