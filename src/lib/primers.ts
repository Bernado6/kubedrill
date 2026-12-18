import type { Question } from "../schema";
import { linuxSlugsForText, parsePrimer, type Primer, type PrimerCategory } from "./primerText";
import { questions } from "./questions";

// The tutor's shelf: every primer file, baked in at build time like the questions.
const modules = import.meta.glob("../../data/primers/**/*.md", {
  eager: true,
  query: "?raw",
  import: "default",
}) as Record<string, string>;

function load(): Primer[] {
  const out: Primer[] = [];
  for (const [path, raw] of Object.entries(modules)) {
    const p = parsePrimer(path, raw);
    if ("error" in p) throw new Error(`Invalid primer ${path}: ${p.error}`);
    out.push(p);
  }
  return out.sort((a, b) => a.title.localeCompare(b.title));
}

export const primers: Primer[] = load();
export const primerBySlug: ReadonlyMap<string, Primer> = new Map(primers.map((p) => [p.slug, p]));

export interface ConceptRef {
  slug: string;
  primer?: Primer;
}

/** The Kubernetes ideas under a task, in the question's order, with the primer when one is written. */
export const kubernetesPrimersFor = (q: Question): ConceptRef[] =>
  q.concepts.map((slug) => ({ slug, primer: primerBySlug.get(slug) }));

const solutionText = (q: Question): string => q.solution.map((s) => `${s.cmd}\n${s.explain}`).join("\n");

/** The Linux skills a task's solution exercises, derived from what it types. */
export const linuxPrimersFor = (q: Question): Primer[] =>
  linuxSlugsForText(solutionText(q))
    .map((slug) => primerBySlug.get(slug))
    .filter((p): p is Primer => !!p);

/** Every question that leads to this primer. */
export function questionsUsing(primer: Primer): Question[] {
  return primer.category === "kubernetes"
    ? questions.filter((q) => q.concepts.includes(primer.slug))
    : questions.filter((q) => linuxSlugsForText(solutionText(q)).includes(primer.slug));
}

/** Concept slugs referenced by questions that have no primer yet, with the questions that want them. */
export function missingPrimers(): { slug: string; questions: Question[] }[] {
  const m = new Map<string, Question[]>();
  for (const q of questions) for (const slug of q.concepts) if (!primerBySlug.has(slug)) m.set(slug, [...(m.get(slug) ?? []), q]);
  return [...m.entries()].map(([slug, qs]) => ({ slug, questions: qs })).sort((a, b) => b.questions.length - a.questions.length || a.slug.localeCompare(b.slug));
}

export const CATEGORY_LABEL: Record<PrimerCategory, string> = { kubernetes: "Kubernetes", linux: "Linux shell" };
