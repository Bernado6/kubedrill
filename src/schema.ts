import { z } from "zod";

// Single source of truth for the question file format. The app (via
// import.meta.glob) and scripts/validate.ts both parse with this schema, so a
// file that passes `npm run validate` is guaranteed to load in the app.

export const EXAMS = ["CKAD", "CKA", "CKS"] as const;
export type Exam = (typeof EXAMS)[number];

export const CKAD_DOMAINS = [
  "Configuration and Security",
  "Design and Build",
  "Deployment",
  "Services and Networking",
  "Observability and Maintenance",
] as const;

/** Per-task time cap from the exam weight (CLAUDE.md rule). */
export function capForWeight(weightPercent: number): number {
  if (weightPercent >= 8) return 10;
  if (weightPercent >= 6) return 8;
  return 5;
}

export const requiresSchema = z.strictObject({
  ingressController: z.enum(["any", "traefik", "nginx"]).optional(),
  minNodes: z.number().int().positive().optional(),
  storageClass: z.enum(["default", "none"]).optional(),
  metricsServer: z.boolean().optional(),
  /** CLI tools the task needs on the host beyond kubectl, e.g. ["helm"]. */
  tools: z.array(z.string().min(1)).optional(),
});
export type Requires = z.infer<typeof requiresSchema>;

/** A pointer into the docs allowed in the exam (kubernetes.io, helm.sh), ideally to a section anchor. */
export const docLinkSchema = z.strictObject({
  title: z.string().min(1),
  url: z.string().url(),
});
export type DocLink = z.infer<typeof docLinkSchema>;

/**
 * `explain` is prose with the light markup of requirements (**bold**, `code`,
 * names become chips) plus fenced blocks for file contents:
 *   ```yaml /opt/course/3/deny.yaml
 *   ...
 *   ```
 * The word after the language is the panel title, usually the file path.
 */
export const solutionStepSchema = z.strictObject({
  cmd: z.string().min(1),
  explain: z.string().min(1),
  docs: z.array(docLinkSchema).optional(),
});
export type SolutionStep = z.infer<typeof solutionStepSchema>;

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD");

/**
 * The ways a task goes wrong, independent of the task. Every common mistake
 * belongs to one kind, so the same slip can be counted across the whole bank
 * and the learner sees the pattern, not just the instance.
 */
export const MISTAKE_KINDS = [
  "namespace",
  "flags",
  "shell",
  "stale-yaml",
  "one-side",
  "wrong-place",
  "output-shape",
  "cleanup",
  "concept",
  "pace",
] as const;
export type MistakeKind = (typeof MISTAKE_KINDS)[number];

/**
 * A common mistake is a plain string (legacy, kind guessed from the text) or
 * an object with an explicit kind, an optional stable id (so attempts can
 * point at it) and an optional one-line fix.
 */
export const mistakeSchema = z.union([
  z.string().min(1),
  z.strictObject({
    id: z.string().regex(/^[a-z0-9-]+$/, "mistake id must be a kebab-case slug").optional(),
    kind: z.enum(MISTAKE_KINDS),
    text: z.string().min(1),
    fix: z.string().min(1).optional(),
  }),
]);
export type Mistake = z.infer<typeof mistakeSchema>;

export const attemptSchema = z.strictObject({
  date: isoDate,
  where: z.string().min(1),
  minutes: z.number().nonnegative(),
  scorePercent: z.number().nonnegative(),
  outOf: z.number().positive(),
  notes: z.string().default(""),
  /** Keys of the question's common mistakes hit in this attempt (id, or m<index> for plain strings). */
  mistakes: z.array(z.string().min(1)).default([]),
});
export type Attempt = z.infer<typeof attemptSchema>;

/** An attempt tied to a question, as stored in data/attempts/*.json. */
export const recordedAttemptSchema = attemptSchema.extend({
  questionId: z.string().min(1),
});
export type RecordedAttempt = z.infer<typeof recordedAttemptSchema>;

/**
 * A requirement is a plain string, or a titled part with an optional amber
 * "must not" warning. Text may use **bold**, `code` chips; names from `names`
 * and /opt/course paths become click-to-copy chips automatically.
 */
export const requirementSchema = z.union([
  z.string().min(1),
  z.strictObject({
    title: z.string().min(1),
    text: z.string().min(1),
    warn: z.string().min(1).optional(),
  }),
]);
export type Requirement = z.infer<typeof requirementSchema>;

/** A row of the "Names and paths" table: tap to copy exactly. */
export const nameSchema = z.strictObject({
  label: z.string().min(1),
  value: z.string().min(1),
  kind: z.enum(["resource", "path", "value"]).default("resource"),
});
export type NameEntry = z.infer<typeof nameSchema>;

/**
 * What a grading command's output must look like. Output is trimmed first.
 *   equals    the whole output, exactly
 *   matches   a JS regular expression tested against the whole output (no flags; use \n for line breaks)
 *   contains  a substring
 *   lines     the exact lines, trailing whitespace and trailing blank lines ignored
 * At least one must be given; all given must hold.
 */
export const expectSchema = z
  .strictObject({
    equals: z.string().optional(),
    matches: z.string().optional(),
    contains: z.string().min(1).optional(),
    lines: z.array(z.string()).optional(),
  })
  .refine((e) => e.equals !== undefined || e.matches !== undefined || e.contains !== undefined || e.lines !== undefined, {
    message: "expect needs at least one of equals, matches, contains, lines",
  })
  .refine(
    (e) => {
      if (e.matches === undefined) return true;
      try {
        new RegExp(e.matches);
        return true;
      } catch {
        return false;
      }
    },
    { message: "matches is not a valid regular expression" },
  );
export type Expect = z.infer<typeof expectSchema>;

/**
 * One machine-checkable assertion behind a requirement. The app runs `cmd` in
 * the lab terminal on the node and compares its output with `expect`. A
 * requirement passes when every check pointing at it passes; requirements
 * with no checks stay hand-marked. Grading is always on cluster state.
 */
export const gradeCheckSchema = z.strictObject({
  /** 1-based index into `requirements`. */
  req: z.number().int().positive(),
  /** What is being looked at, in a few words: "Service type, ports and selector". */
  label: z.string().min(1),
  /** Bash, run on the node with the task's kubeconfig; stdout and stderr are both read. */
  cmd: z.string().min(1),
  expect: expectSchema,
});
export type GradeCheck = z.infer<typeof gradeCheckSchema>;

export const ID_PATTERN = /^(ckad|cka|cks)-[a-z]+-\d{3}$/;

export const questionSchema = z
  .strictObject({
    id: z.string().regex(ID_PATTERN, "id must look like ckad-net-001"),
    exam: z.enum(EXAMS),
    domain: z.string().min(1),
    topic: z.string().min(1),
    set: z.number().int().positive(),
    taskInSet: z.number().int().positive(),
    weightPercent: z.number().positive(),
    capMinutes: z.number().positive(),
    kind: z.string().min(1),
    context: z.string().min(1),
    namespace: z.string().min(1),
    tags: z.array(z.string().min(1)),
    setup: z.string().min(1),
    situation: z.string().min(1),
    requirements: z.array(requirementSchema).min(1),
    names: z.array(nameSchema).default([]),
    checks: z.string().min(1),
    passCriteria: z.array(z.string().min(1)).min(1),
    /** Machine-checkable assertions for the Check step; empty means hand-marked. */
    grading: z.array(gradeCheckSchema).default([]),
    method: z.string().min(1),
    solution: z.array(solutionStepSchema).min(1),
    lessons: z.array(z.string().min(1)),
    commonMistakes: z.array(mistakeSchema),
    // Optional, platform-shaped fields.
    requires: requiresSchema.default({}),
    concepts: z.array(z.string().min(1)).default([]),
    /** Hand-picked docs for the whole task; tag-derived links are added by the app. */
    docs: z.array(docLinkSchema).default([]),
    // Legacy: attempts may still live inside a question file. New attempts go
    // to data/attempts/<person>.json or to localStorage.
    attempts: z.array(attemptSchema).default([]),
  })
  .superRefine((q, ctx) => {
    const expected = capForWeight(q.weightPercent);
    if (q.capMinutes !== expected) {
      ctx.addIssue({
        code: "custom",
        path: ["capMinutes"],
        message: `capMinutes must be ${expected} for weight ${q.weightPercent}% (4-5% → 5, 6-7% → 8, 8%+ → 10)`,
      });
    }
    if (!q.setup.includes("ckad=practice")) {
      ctx.addIssue({
        code: "custom",
        path: ["setup"],
        message: "setup must label its namespace ckad=practice so ckad-reset cleans it",
      });
    }
    if (q.exam === "CKAD" && !(CKAD_DOMAINS as readonly string[]).includes(q.domain)) {
      ctx.addIssue({
        code: "custom",
        path: ["domain"],
        message: `CKAD domain must be one of: ${CKAD_DOMAINS.join(", ")}`,
      });
    }
    q.grading.forEach((g, i) => {
      if (g.req > q.requirements.length) {
        ctx.addIssue({
          code: "custom",
          path: ["grading", i, "req"],
          message: `req ${g.req} but the task has ${q.requirements.length} requirement(s)`,
        });
      }
    });
    const seenIds = new Set<string>();
    q.commonMistakes.forEach((m, i) => {
      if (typeof m === "string" || !m.id) return;
      if (seenIds.has(m.id)) {
        ctx.addIssue({ code: "custom", path: ["commonMistakes", i, "id"], message: `duplicate mistake id "${m.id}"` });
      }
      seenIds.add(m.id);
    });
  });

export type Question = z.infer<typeof questionSchema>;

/** Format a zod error as one line per issue, for the validator and the app. */
export function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((i) => `${i.path.map(String).join(".") || "(root)"}: ${i.message}`);
}
