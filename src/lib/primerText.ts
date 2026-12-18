// Pure parsing of a primer file, shared by the app loader and the validator.
//
// data/primers/<slug>.md            Kubernetes concept, referenced by questions' `concepts`
// data/primers/linux/<slug>.md      Linux/shell skill, attached to a task by what its solution types
//
//   # Title
//   One sentence that says the whole idea.
//
//   ## In plain words
//   ...
//   ## See it on your cluster
//   ```bash ... ```
//   ## Where it bites
//   ...

export type PrimerCategory = "kubernetes" | "linux";

export interface Primer {
  slug: string;
  category: PrimerCategory;
  title: string;
  /** The one-sentence version, shown before the body is opened. */
  oneLiner: string;
  /** Markdown-lite body: ## headings, - lists, paragraphs, fenced code. */
  body: string;
}

export function categoryFromPath(path: string): PrimerCategory {
  return /[\\/]linux[\\/][^\\/]+\.md$/.test(path) ? "linux" : "kubernetes";
}

export function slugFromPath(path: string): string {
  return path.replace(/\\/g, "/").split("/").pop()!.replace(/\.md$/, "");
}

export function parsePrimer(path: string, raw: string): Primer | { error: string } {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const titleIdx = lines.findIndex((l) => /^# /.test(l));
  if (titleIdx < 0) return { error: "missing '# Title' line" };
  const title = lines[titleIdx].replace(/^# /, "").trim();
  let i = titleIdx + 1;
  while (i < lines.length && !lines[i].trim()) i++;
  const oneLines: string[] = [];
  while (i < lines.length && lines[i].trim() && !/^#/.test(lines[i])) oneLines.push(lines[i++].trim());
  if (!oneLines.length) return { error: "missing one-line summary after the title" };
  const body = lines.slice(i).join("\n").trim();
  if (!body) return { error: "missing body" };
  return { slug: slugFromPath(path), category: categoryFromPath(path), title, oneLiner: oneLines.join(" "), body };
}

/** "networkpolicy-egress-needs-dns" → "Networkpolicy egress needs dns", for slugs with no primer yet. */
export const humanSlug = (slug: string): string => {
  const s = slug.replace(/-/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/**
 * Which Linux primers a task needs, decided by what its solution actually
 * types. A learner meets `$( )` or `awk` in the solution and the primer is
 * one click away, without anyone tagging questions by hand.
 */
export const LINUX_RULES: { slug: string; re: RegExp }[] = [
  { slug: "shell-quoting", re: /'\{|printf|awk|jsonpath=|export \w+=/ },
  { slug: "redirection-pipes-and-exit-codes", re: /[>|]|&&/ },
  { slug: "command-substitution", re: /\$\(/ },
  { slug: "awk-columns-and-no-headers", re: /\bawk\b|--no-headers/ },
  { slug: "writing-exact-files", re: /\bprintf\b|cat -A|>>/ },
  { slug: "vim-for-yaml", re: /\bvim\b|\bk edit\b|kubectl edit/ },
  { slug: "jsonpath-basics", re: /jsonpath/ },
  { slug: "variables-and-export", re: /\$do\b|\$now\b|\bexport / },
];

export function linuxSlugsForText(text: string): string[] {
  return LINUX_RULES.filter((r) => r.re.test(text)).map((r) => r.slug);
}
