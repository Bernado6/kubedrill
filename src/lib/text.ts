import type { NameEntry, Question, Requirement } from "../schema";

export interface ReqParts {
  title?: string;
  text: string;
  warn?: string;
}

/** Normalise a requirement (string or titled object) to its parts. */
export const reqParts = (r: Requirement): ReqParts => (typeof r === "string" ? { text: r } : r);

/** Requirement as one plain line, for search, markdown and set mode. */
export function reqPlain(r: Requirement): string {
  const p = reqParts(r);
  const body = [p.text, p.warn].filter(Boolean).join(" ");
  return stripMarkup(p.title ? `${p.title}: ${body}` : body);
}

/** Remove the light inline markup (**bold**, `code`). */
export const stripMarkup = (s: string): string => s.replace(/\*\*(.+?)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1");

export type ExplainPart =
  | { kind: "prose"; text: string }
  | { kind: "code"; lang: string; title?: string; code: string };

// ```lang [title]\n...\n```  — the title is usually the file path the block belongs in.
const FENCE_RE = /^```([\w+-]*)(?:[ \t]+(.+?))?[ \t]*\n([\s\S]*?)\n```[ \t]*$/gm;

/** Split a solution explanation into prose and fenced code parts, in order. */
export function splitFences(text: string): ExplainPart[] {
  const out: ExplainPart[] = [];
  let last = 0;
  for (const m of text.matchAll(FENCE_RE)) {
    const idx = m.index ?? 0;
    const before = text.slice(last, idx).trim();
    if (before) out.push({ kind: "prose", text: before });
    out.push({ kind: "code", lang: m[1] || "text", title: m[2]?.trim() || undefined, code: m[3] });
    last = idx + m[0].length;
  }
  const rest = text.slice(last).trim();
  if (rest) out.push({ kind: "prose", text: rest });
  return out;
}

/** Explanation as plain text: markup stripped, fences reduced to their code. */
export const explainPlain = (text: string): string =>
  splitFences(text)
    .map((p) => (p.kind === "code" ? p.code : stripMarkup(p.text)))
    .join("\n");

const PATH_RE = /\/opt\/course\/\d+\/[\w.-]+/g;

/**
 * The "Names and paths" table: the question's own `names`, or when empty a
 * derivation from context, namespace and any /opt/course paths in the text.
 */
export function namesFor(q: Question): NameEntry[] {
  if (q.names.length) return q.names;
  const out: NameEntry[] = [
    { label: "Context", value: q.context, kind: "value" },
    { label: "Namespace", value: q.namespace, kind: "resource" },
  ];
  const seen = new Set<string>();
  const texts = [q.situation, ...q.requirements.map(reqPlain)];
  for (const t of texts) {
    for (const raw of t.match(PATH_RE) ?? []) {
      // The pattern can drag a sentence's full stop along ("...response.html.").
      const m = raw.replace(/[.,;:]+$/, "");
      if (!seen.has(m)) {
        seen.add(m);
        out.push({ label: `File ${seen.size}`, value: m, kind: "path" });
      }
    }
  }
  return out;
}
