#!/usr/bin/env node
// Validate every question and attempts file against the shared zod schema.
// Run with: npm run validate   (Node 22+ runs .ts directly, no build step)

import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { mistakeKeys } from "../src/lib/mistakes.ts";
import { parsePrimer } from "../src/lib/primerText.ts";
import { formatIssues, questionSchema, recordedAttemptSchema, type Question } from "../src/schema.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const QUESTIONS_DIR = join(ROOT, "data", "questions");
const ATTEMPTS_DIR = join(ROOT, "data", "attempts");
const PRIMERS_DIR = join(ROOT, "data", "primers");

// Folder name → exact domain name, so files cannot land in the wrong folder.
const DOMAIN_FOLDERS: Record<string, Record<string, string>> = {
  ckad: {
    networking: "Services and Networking",
    "config-security": "Configuration and Security",
    "design-build": "Design and Build",
    deployment: "Deployment",
    observability: "Observability and Maintenance",
  },
};

function walk(dir: string, ext = ".json"): string[] {
  let out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out = out.concat(walk(p, ext));
    else if (name.endsWith(ext)) out.push(p);
  }
  return out;
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

let failures = 0;
const ids = new Map<string, string>();
const byId = new Map<string, Question>();

const report = (path: string, problems: string[]) => {
  const rel = relative(ROOT, path);
  if (problems.length === 0) {
    console.log(`✓ ${rel}`);
  } else {
    failures++;
    console.log(`✗ ${rel}`);
    for (const p of problems) console.log(`    ${p}`);
  }
};

// Questions
for (const path of walk(QUESTIONS_DIR)) {
  const problems: string[] = [];
  let raw: unknown;
  try {
    raw = readJson(path);
  } catch (e) {
    report(path, [`not valid JSON: ${(e as Error).message}`]);
    continue;
  }
  const parsed = questionSchema.safeParse(raw);
  if (!parsed.success) {
    report(path, formatIssues(parsed.error));
    continue;
  }
  const q = parsed.data;
  const fileId = basename(path, ".json");
  if (q.id !== fileId) problems.push(`id "${q.id}" must equal file name "${fileId}"`);
  if (ids.has(q.id)) problems.push(`duplicate id, also in ${relative(ROOT, ids.get(q.id)!)}`);
  ids.set(q.id, path);
  byId.set(q.id, q);

  const domainFolder = basename(dirname(path));
  const examFolder = basename(dirname(dirname(path)));
  if (examFolder !== q.exam.toLowerCase()) {
    problems.push(`exam folder "${examFolder}" does not match exam "${q.exam}"`);
  }
  const expectedDomain = DOMAIN_FOLDERS[examFolder]?.[domainFolder];
  if (expectedDomain && expectedDomain !== q.domain) {
    problems.push(`folder "${domainFolder}" expects domain "${expectedDomain}", got "${q.domain}"`);
  } else if (DOMAIN_FOLDERS[examFolder] && !expectedDomain) {
    problems.push(`unknown domain folder "${domainFolder}" for ${examFolder}`);
  }
  if (q.attempts.length > 0) {
    problems.push(`has ${q.attempts.length} inline attempt(s); move them to data/attempts/<person>.json`);
  }
  report(path, problems);
}

// Attempts
let attemptFiles: string[] = [];
try {
  attemptFiles = walk(ATTEMPTS_DIR);
} catch {
  // no attempts dir is fine
}
for (const path of attemptFiles) {
  const problems: string[] = [];
  let raw: unknown;
  try {
    raw = readJson(path);
  } catch (e) {
    report(path, [`not valid JSON: ${(e as Error).message}`]);
    continue;
  }
  const parsed = z.array(recordedAttemptSchema).safeParse(raw);
  if (!parsed.success) {
    report(path, formatIssues(parsed.error));
    continue;
  }
  parsed.data.forEach((a, i) => {
    if (!ids.has(a.questionId)) problems.push(`[${i}] questionId "${a.questionId}" does not exist`);
    if (a.scorePercent > a.outOf) problems.push(`[${i}] scorePercent ${a.scorePercent} exceeds outOf ${a.outOf}`);
    const q = byId.get(a.questionId);
    if (q) {
      const keys = mistakeKeys(q);
      for (const k of a.mistakes) {
        if (!keys.has(k)) problems.push(`[${i}] mistake "${k}" is not a commonMistakes id in ${a.questionId}`);
      }
    }
  });
  report(path, problems);
}

// Primers: every file must parse; concepts without a primer are reported, not failed.
let primerFiles: string[] = [];
try {
  primerFiles = walk(PRIMERS_DIR, ".md");
} catch {
  // no primers dir is fine
}
const primerSlugs = new Set<string>();
for (const path of primerFiles) {
  const p = parsePrimer(path, readFileSync(path, "utf8"));
  if ("error" in p) {
    report(path, [p.error]);
    continue;
  }
  if (primerSlugs.has(p.slug)) report(path, [`duplicate primer slug "${p.slug}"`]);
  primerSlugs.add(p.slug);
  report(path, []);
}
const wanted = new Set([...byId.values()].flatMap((q) => q.concepts));
const missingPrimers = [...wanted].filter((s) => !primerSlugs.has(s));

console.log(
  failures === 0
    ? `\nAll good: ${ids.size} question(s), ${attemptFiles.length} attempts file(s), ${primerFiles.length} primer(s); ${missingPrimers.length} of ${wanted.size} concept(s) still without a primer.`
    : `\n${failures} file(s) failed.`,
);
process.exit(failures === 0 ? 0 : 1);
