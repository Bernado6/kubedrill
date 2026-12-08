import { z } from "zod";
import {
  formatIssues,
  questionSchema,
  recordedAttemptSchema,
  type Question,
  type RecordedAttempt,
} from "../schema";

// Vite turns every matching JSON file into a module at build time, so the app
// ships with the questions baked in and needs no backend.
const questionModules = import.meta.glob("../../data/questions/**/*.json", {
  eager: true,
  import: "default",
}) as Record<string, unknown>;

const attemptModules = import.meta.glob("../../data/attempts/*.json", {
  eager: true,
  import: "default",
}) as Record<string, unknown>;

function parseQuestions(): Question[] {
  const out: Question[] = [];
  for (const [path, raw] of Object.entries(questionModules)) {
    const parsed = questionSchema.safeParse(raw);
    if (!parsed.success) {
      // Fail loudly in dev: a broken file should never be silently skipped.
      throw new Error(`Invalid question ${path}:\n${formatIssues(parsed.error).join("\n")}`);
    }
    out.push(parsed.data);
  }
  out.sort(
    (a, b) =>
      a.exam.localeCompare(b.exam) ||
      a.set - b.set ||
      a.taskInSet - b.taskInSet ||
      a.id.localeCompare(b.id),
  );
  return out;
}

export const questions: Question[] = parseQuestions();
export const questionById: ReadonlyMap<string, Question> = new Map(
  questions.map((q) => [q.id, q]),
);

/**
 * Attempts recorded before the app existed: data/attempts/<person>.json plus any
 * legacy `attempts` arrays still inside question files.
 */
function parseSeededAttempts(): RecordedAttempt[] {
  const list: RecordedAttempt[] = [];
  for (const [path, raw] of Object.entries(attemptModules)) {
    const parsed = z.array(recordedAttemptSchema).safeParse(raw);
    if (!parsed.success) {
      throw new Error(`Invalid attempts file ${path}:\n${formatIssues(parsed.error).join("\n")}`);
    }
    list.push(...parsed.data);
  }
  for (const q of questions) {
    for (const a of q.attempts) list.push({ ...a, questionId: q.id });
  }
  return list;
}

export const seededAttempts: RecordedAttempt[] = parseSeededAttempts();

export const allDomains = (exam?: string): string[] =>
  [...new Set(questions.filter((q) => !exam || q.exam === exam).map((q) => q.domain))].sort();

export const allTags = (): string[] =>
  [...new Set(questions.flatMap((q) => q.tags))].sort();

export const questionsInSet = (exam: string, set: number): Question[] =>
  questions
    .filter((q) => q.exam === exam && q.set === set)
    .sort((a, b) => a.taskInSet - b.taskInSet);
