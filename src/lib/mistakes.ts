import type { Mistake, MistakeKind, Question } from "../schema";

// Pure helpers over a question's common mistakes. No app imports, so the
// validator can use them too.

export interface KindInfo {
  label: string;
  /** The habit that closes this kind of trap, in one line. Shown before a task and on the Mistakes page. */
  rule: string;
}

export const KIND_INFO: Record<MistakeKind, KindInfo> = {
  namespace: {
    label: "Namespace",
    rule: "Set it once, then prove it: k config set-context --current --namespace=<ns>, then k get deploy. An empty list means you are in the wrong place.",
  },
  flags: {
    label: "Flags and subcommands",
    rule: "use-context switches, set-context --current sets. -o takes one format: -o jsonpath='{…}'. Every option carries its own --.",
  },
  shell: {
    label: "Shell and vim",
    rule: "Quote anything with braces, dollars or spaces: awk '{print $6}'. export do=\"…\" with no space after the equals sign. :wq, never wq!.",
  },
  "stale-yaml": {
    label: "Stale YAML",
    rule: "Change a live object with k edit or k patch. Never apply get -o yaml output; generate fresh YAML with $do.",
  },
  "one-side": {
    label: "One side only",
    rule: "Compare both sides before editing: selector against --show-labels, targetPort against containerPort, policy label against the client's label.",
  },
  "wrong-place": {
    label: "Where it runs",
    rule: "Service names and ClusterIPs (10.43.x) answer only inside a Pod: k exec. Node IP plus node port answers from the node's shell. Decide before you curl.",
  },
  "output-shape": {
    label: "Output shape",
    rule: "'Number only' is jsonpath to the field. 'Exactly as shown' is --no-headers | awk on the column. cat -A the file before you say done.",
  },
  cleanup: {
    label: "Cleanup and must-nots",
    rule: "Re-read every amber must-not before done. Chain the delete to the last use: … > file && k delete pod tmp $now.",
  },
  concept: {
    label: "Concept",
    rule: "Know what the object points at: Service port, targetPort and containerPort are three different numbers; a policy port is the Pod port.",
  },
  pace: {
    label: "Pace",
    rule: "Write the file first, then look at the file. One command, not a preview and a re-run. Read every requirement once, then keep the hands moving.",
  },
};

export const KIND_ORDER: readonly MistakeKind[] = Object.keys(KIND_INFO) as MistakeKind[];

/**
 * Best-effort kind for a plain-string mistake, so legacy questions still
 * fall into the groups. Explicit kinds on object entries always win.
 */
export function guessKind(text: string): MistakeKind {
  const t = text.toLowerCase();
  if (/namespace|\bin default\b|\b-n\b/.test(t)) return "namespace";
  if (/resourceversion|get -o yaml|conflict|recreate/.test(t)) return "stale-yaml";
  if (/export do|quote|\bvim\b|typo|mistyp|without --|without the --|:wq|\bspace\b/.test(t)) return "shell";
  if (/on the node|from the node|inside a pod|in the pod(?! spec)|from the terminal/.test(t)) return "wrong-place";
  if (/leaving|left running|still running|not deleting|forgetting to delete|forgetting to remove|must not/.test(t)) return "cleanup";
  if (/jsonpath|--no-headers|one per line|whole kubectl|column|extra text|format|exactly|trailing|swapped|instead of the number/.test(t)) return "output-shape";
  if (/only the|never read|never compar|not compar|one side|other side|was never read|only inspected/.test(t)) return "one-side";
  if (/\bflag\b|subcommand|wrong option|--[a-z-]+ (and|vs|instead)/.test(t)) return "flags";
  if (/too long|slow|wast|re-run|rerun|twice|scroll/.test(t)) return "pace";
  return "concept";
}

export interface MistakeParts {
  /** Stable reference within the question: the id, or m<index> for a plain string. */
  key: string;
  kind: MistakeKind;
  /** True when the kind came from guessKind, not from the file. */
  guessed: boolean;
  text: string;
  fix?: string;
}

export function mistakeParts(m: Mistake, index: number): MistakeParts {
  if (typeof m === "string") {
    return { key: `m${index}`, kind: guessKind(m), guessed: true, text: m };
  }
  return { key: m.id ?? `m${index}`, kind: m.kind, guessed: false, text: m.text, fix: m.fix };
}

export const mistakesOf = (q: Pick<Question, "commonMistakes">): MistakeParts[] =>
  q.commonMistakes.map(mistakeParts);

export const mistakeKeys = (q: Pick<Question, "commonMistakes">): Set<string> =>
  new Set(mistakesOf(q).map((m) => m.key));

/** "9 Dec" style date for badges; keeps the year only when it is not the current one. */
export function shortDate(iso: string, now = new Date()): string {
  const d = new Date(`${iso}T00:00:00`);
  const day = d.getDate();
  const month = d.toLocaleString("en-GB", { month: "short" });
  return d.getFullYear() === now.getFullYear() ? `${day} ${month}` : `${day} ${month} ${d.getFullYear()}`;
}
