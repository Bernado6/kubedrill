import type { NameEntry } from "../schema";
import { splitFences } from "../lib/text";
import { CodeBlock } from "./CodeBlock";
import { RichText } from "./RichText";

/**
 * A solution step's explanation: prose with the requirement markup (names
 * become click-to-copy chips) and fenced blocks rendered as code panels.
 *
 *   ```yaml /opt/course/3/deny.yaml
 *   apiVersion: networking.k8s.io/v1
 *   ```
 *
 * The fence info string is "<lang> [title]"; the title is shown on the panel
 * bar, so a file's contents are labelled with the path they belong in.
 */
export function Explain({ text, names = [] }: { text: string; names?: NameEntry[] }) {
  const parts = splitFences(text);
  return (
    <div className="explain">
      {parts.map((p, i) =>
        p.kind === "code" ? (
          <CodeBlock key={i} title={p.title ?? p.lang} code={p.code} />
        ) : (
          <p key={i}><RichText text={p.text} names={names} /></p>
        ),
      )}
    </div>
  );
}

