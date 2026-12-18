import type { Expect, GradeCheck, Question } from "../schema";
// Explicit extension so Node can run this file directly (scripts/grade-selftest.ts).
import { captureFromTerminal } from "./terminal.ts";

// Automated grading: every `grading` check of a question is run on the node in
// one shot, the output is split per check, and each requirement is marked from
// the checks that point at it. The comparison is always on what the cluster
// (or the file on disk) says, never on how it was done.

export type Verdict = "pass" | "fail" | undefined;

export interface CheckResult extends GradeCheck {
  pass: boolean;
  /** Trimmed output of the command. */
  actual: string;
}

export interface GradeOutcome {
  results: CheckResult[];
  /** One entry per requirement; undefined where no check points at it. */
  verdicts: Verdict[];
  passed: number;
  graded: number;
  total: number;
  /** Exam-style partial credit: weight split evenly over all requirements, rounded to 0.5. */
  score: number;
  /** Everything the shell printed, for the evidence panel. */
  raw: string;
}

const MARK = (i: number | string) => `@@G[${i}]@@`;

/** The bash sent to the shell: each command fenced by a marker that cannot appear in its echo. */
export function buildGradeScript(q: Question): string {
  const parts = q.grading.map((g, i) => `printf '\\n@@G[%s]@@\\n' ${i}; ( ${g.cmd.trim()} ) 2>&1 | head -c 6000`);
  parts.push(`printf '\\n@@G[%s]@@\\n' END`);
  return parts.join("\n");
}

const normLines = (s: string): string[] => {
  const lines = s.replace(/\r/g, "").split("\n").map((l) => l.replace(/\s+$/, ""));
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  while (lines.length && lines[0] === "") lines.shift();
  return lines;
};

/**
 * Does `actual` satisfy `expect`? All given conditions must hold.
 * Lines are right-trimmed first. A value longer than the pane is wide may
 * arrive soft-wrapped onto two lines, so single-line conditions also pass
 * against the output with its line breaks removed.
 */
export function satisfies(expect: Expect, actual: string): boolean {
  const lines = normLines(actual);
  const out = lines.join("\n");
  const unwrapped = lines.join("");
  const either = (test: (s: string) => boolean) => test(out) || test(unwrapped);
  if (expect.equals !== undefined) {
    const want = expect.equals.trim();
    if (!either((s) => s === want)) return false;
  }
  if (expect.matches !== undefined) {
    const re = new RegExp(expect.matches);
    if (!either((s) => re.test(s))) return false;
  }
  if (expect.contains !== undefined) {
    const want = expect.contains;
    if (!either((s) => s.includes(want))) return false;
  }
  if (expect.lines !== undefined) {
    const want = expect.lines.map((l) => l.replace(/\s+$/, ""));
    if (lines.length !== want.length || lines.some((l, i) => l !== want[i])) return false;
  }
  return true;
}

/** Human form of an expectation for the results table. */
export function describeExpect(e: Expect): string {
  const bits: string[] = [];
  if (e.equals !== undefined) bits.push(`= ${e.equals}`);
  if (e.matches !== undefined) bits.push(`~ /${e.matches}/`);
  if (e.contains !== undefined) bits.push(`contains "${e.contains}"`);
  if (e.lines !== undefined) bits.push(e.lines.length === 1 ? `= ${e.lines[0]}` : `lines: ${e.lines.join(" ⏎ ")}`);
  return bits.join(" and ");
}

/**
 * Blank lines in a capture are never the command's: tmux emits its own line
 * feed when it scrolls the screen, and the pty wraps long lines. Drop them so
 * `lines` and multi-line `matches` compare the real output only.
 */
export function dropBlankLines(s: string): string {
  return s
    .split("\n")
    .filter((l) => l.trim() !== "")
    .join("\n");
}

/** Split the captured output on the markers into one chunk per check. */
export function splitGradeOutput(raw: string, count: number): string[] {
  const chunks: string[] = new Array<string>(count).fill("");
  for (let i = 0; i < count; i++) {
    const start = raw.indexOf(MARK(i));
    if (start < 0) continue;
    const from = start + MARK(i).length;
    const nextMark = i + 1 < count ? MARK(i + 1) : MARK("END");
    const end = raw.indexOf(nextMark, from);
    chunks[i] = dropBlankLines((end < 0 ? raw.slice(from) : raw.slice(from, end)).trim());
  }
  return chunks;
}

export function scoreFor(q: Question, verdicts: Verdict[]): { passed: number; graded: number; score: number } {
  const passed = verdicts.filter((v) => v === "pass").length;
  const graded = verdicts.filter(Boolean).length;
  const score = graded ? Math.round(((q.weightPercent * passed) / q.requirements.length) * 2) / 2 : 0;
  return { passed, graded, score };
}

export function outcomeFrom(q: Question, raw: string): GradeOutcome {
  const chunks = splitGradeOutput(raw, q.grading.length);
  const results: CheckResult[] = q.grading.map((g, i) => ({ ...g, actual: chunks[i], pass: satisfies(g.expect, chunks[i]) }));
  const verdicts: Verdict[] = q.requirements.map((_, idx) => {
    const mine = results.filter((r) => r.req === idx + 1);
    if (!mine.length) return undefined;
    return mine.every((r) => r.pass) ? "pass" : "fail";
  });
  const { passed, graded, score } = scoreFor(q, verdicts);
  return { results, verdicts, passed, graded, total: q.requirements.length, score, raw };
}

/** Run the question's grading in the lab terminal and mark it. Rejects when the terminal is not connected or times out. */
export async function gradeInTerminal(q: Question): Promise<GradeOutcome> {
  const raw = await captureFromTerminal(buildGradeScript(q), 180_000);
  return outcomeFrom(q, raw);
}
