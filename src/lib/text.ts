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
    for (const m of t.match(PATH_RE) ?? []) {
      if (!seen.has(m)) {
        seen.add(m);
        out.push({ label: `File ${seen.size}`, value: m, kind: "path" });
      }
    }
  }
  return out;
}
