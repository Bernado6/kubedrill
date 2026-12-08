import { useEffect, useState } from "react";
import { copyText } from "../lib/export";

interface Props {
  code: string;
  title?: string;
}

/** Monospace block with a single Copy button. Content is never reformatted. */
export function CodeBlock({ code, title = "bash" }: Props) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(t);
  }, [copied]);

  return (
    <div className="code">
      <div className="code-bar">
        <span className="code-title">{title}</span>
        <button
          type="button"
          className="btn btn-sm"
          onClick={async () => {
            if (await copyText(code)) setCopied(true);
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}
