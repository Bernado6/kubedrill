import type { ReactNode } from "react";
import type { NameEntry } from "../schema";
import { splitFences } from "../lib/text";
import { CodeBlock } from "./CodeBlock";
import { RichText } from "./RichText";

/**
 * The small markdown the primers use: ## headings, - bullet lists, paragraphs
 * and fenced code. Inline text gets the requirement markup, so **bold** and
 * `code` work and any `names` become click-to-copy chips.
 */
export function Markdown({ text, names = [] }: { text: string; names?: NameEntry[] }) {
  const parts = splitFences(text);
  return (
    <div className="md">
      {parts.map((p, i) =>
        p.kind === "code" ? <CodeBlock key={i} title={p.title ?? p.lang} code={p.code} /> : <Prose key={i} text={p.text} names={names} />,
      )}
    </div>
  );
}

function Prose({ text, names }: { text: string; names: NameEntry[] }) {
  const out: ReactNode[] = [];
  let para: string[] = [];
  let list: string[] = [];
  let k = 0;
  const flushPara = () => {
    if (para.length) out.push(<p key={k++}><RichText text={para.join(" ")} names={names} /></p>);
    para = [];
  };
  const flushList = () => {
    if (list.length) out.push(<ul key={k++}>{list.map((item, j) => <li key={j}><RichText text={item} names={names} /></li>)}</ul>);
    list = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    if (/^#\s/.test(line)) continue; // the title is rendered by the caller
    if (/^##\s/.test(line)) {
      flushPara(); flushList();
      out.push(<h3 key={k++}>{line.replace(/^##\s+/, "")}</h3>);
    } else if (/^-\s/.test(line)) {
      flushPara();
      list.push(line.replace(/^-\s+/, ""));
    } else if (!line.trim()) {
      flushPara(); flushList();
    } else {
      flushList();
      para.push(line.trim());
    }
  }
  flushPara(); flushList();
  return <>{out}</>;
}
