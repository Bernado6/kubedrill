import { useState, type ReactNode } from "react";
import type { NameEntry } from "../schema";
import { copyText } from "../lib/export";

type ChipKind = "resource" | "path" | "value";

/** Click-to-copy chip. Green = resource name, blue = file path, grey = exact value or command. */
export function Chip({ value, kind, children }: { value: string; kind: ChipKind; children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={`chipx ${kind} ${copied ? "copied" : ""}`}
      title={copied ? "Copied" : "Click to copy"}
      onClick={async () => {
        if (await copyText(value)) {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1200);
        }
      }}
    >
      {children ?? value}
    </button>
  );
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Order matters: bold and code first, then paths; names are applied to the
// plain text that remains, so a name inside `code` is not double-wrapped.
const TOKEN_RE = /\*\*(.+?)\*\*|`([^`]+)`|((?:\/[\w.-]+){2,})/g;

function withNames(text: string, names: NameEntry[], keyBase: string): ReactNode[] {
  if (!names.length) return [text];
  const sorted = [...names].sort((a, b) => b.value.length - a.value.length);
  // Word boundaries that allow a following full stop or comma ("Namespace mercury.").
  const re = new RegExp(`(?<![\\w-])(${sorted.map((n) => escapeRe(n.value)).join("|")})(?![\\w-])`, "g");
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(re)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(text.slice(last, idx));
    const entry = sorted.find((n) => n.value === m[1])!;
    out.push(<Chip key={`${keyBase}-n${i++}`} value={entry.value} kind={entry.kind} />);
    last = idx + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/**
 * Renders requirement/situation text with the light markup:
 * **bold**, `code` (grey chip), /opt/course/... paths (blue chip) and any
 * value from `names` (chip in its own kind). Every chip copies on click.
 */
export function RichText({ text, names = [] }: { text: string; names?: NameEntry[] }) {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(TOKEN_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(...withNames(text.slice(last, idx), names, `t${i}`));
    if (m[1] !== undefined) {
      out.push(<strong key={`b${i}`}>{withNames(m[1], names, `b${i}`)}</strong>);
    } else if (m[2] !== undefined) {
      out.push(<Chip key={`c${i}`} value={m[2]} kind="value" />);
    } else if (m[3] !== undefined) {
      // A path may drag a trailing full stop or comma with it; give it back.
      const raw = m[3];
      const trimmed = raw.replace(/[.,;:]+$/, "");
      out.push(<Chip key={`p${i}`} value={trimmed} kind="path" />);
      if (trimmed.length < raw.length) out.push(raw.slice(trimmed.length));
    }
    last = idx + m[0].length;
    i++;
  }
  if (last < text.length) out.push(...withNames(text.slice(last), names, `t${i}`));
  return <>{out}</>;
}
