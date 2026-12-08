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

export const solutionStepSchema = z.strictObject({
  cmd: z.string().min(1),
  explain: z.string().min(1),
});
export type SolutionStep = z.infer<typeof solutionStepSchema>;

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD");

export const attemptSchema = z.strictObject({
  date: isoDate,
  where: z.string().min(1),
  minutes: z.number().nonnegative(),
  scorePercent: z.number().nonnegative(),
  outOf: z.number().positive(),
  notes: z.string().default(""),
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
    method: z.string().min(1),
    solution: z.array(solutionStepSchema).min(1),
    lessons: z.array(z.string().min(1)),
    commonMistakes: z.array(z.string().min(1)),
    // Optional, platform-shaped fields.
    requires: requiresSchema.default({}),
    concepts: z.array(z.string().min(1)).default([]),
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
  });

export type Question = z.infer<typeof questionSchema>;

/** Format a zod error as one line per issue, for the validator and the app. */
export function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((i) => `${i.path.map(String).join(".") || "(root)"}: ${i.message}`);
}
