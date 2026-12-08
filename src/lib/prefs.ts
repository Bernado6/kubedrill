import { useSyncExternalStore } from "react";
import { z } from "zod";

// Small localStorage-backed preferences: last opened question and the study plan.

const LAST_KEY = "ckad-qb.last-question.v1";
const PLAN_KEY = "ckad-qb.plan.v1";

export function getLastQuestion(): string | null {
  try {
    return localStorage.getItem(LAST_KEY);
  } catch {
    return null;
  }
}

export function setLastQuestion(id: string): void {
  try {
    localStorage.setItem(LAST_KEY, id);
  } catch {
    // ignore
  }
}

// Questions whose check block has been run on the cluster and found correct.
const VERIFIED_KEY = "ckad-qb.verified.v1";
let verifiedCache: Set<string> | null = null;
const verifiedListeners = new Set<() => void>();
let verifiedSnapshot: string[] = [];

function readVerified(): string[] {
  if (!verifiedCache) {
    try {
      const raw = localStorage.getItem(VERIFIED_KEY);
      const arr = raw ? (JSON.parse(raw) as unknown) : [];
      verifiedCache = new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string") : []);
    } catch {
      verifiedCache = new Set();
    }
    verifiedSnapshot = [...verifiedCache];
  }
  return verifiedSnapshot;
}

export function setVerified(id: string, on: boolean): void {
  readVerified();
  if (on) verifiedCache!.add(id);
  else verifiedCache!.delete(id);
  verifiedSnapshot = [...verifiedCache!];
  localStorage.setItem(VERIFIED_KEY, JSON.stringify(verifiedSnapshot));
  verifiedListeners.forEach((l) => l());
}

export function useVerified(): ReadonlySet<string> {
  const list = useSyncExternalStore(
    (l) => {
      verifiedListeners.add(l);
      return () => verifiedListeners.delete(l);
    },
    readVerified,
    () => [] as string[],
  );
  return new Set(list);
}

export const planSchema = z.object({
  exam: z.enum(["CKA", "CKAD", "CKS"]),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hoursPerWeek: z.number().min(1).max(40),
  experience: z.enum(["new", "little", "work"]),
});
export type Plan = z.infer<typeof planSchema>;

export const DEFAULT_PLAN: Plan = {
  exam: "CKAD",
  examDate: "2027-02-03",
  hoursPerWeek: 5,
  experience: "little",
};

let planCache: Plan | null = null;
const listeners = new Set<() => void>();

function readPlan(): Plan {
  if (planCache) return planCache;
  try {
    const raw = localStorage.getItem(PLAN_KEY);
    const parsed = planSchema.safeParse(raw ? JSON.parse(raw) : null);
    planCache = parsed.success ? parsed.data : DEFAULT_PLAN;
  } catch {
    planCache = DEFAULT_PLAN;
  }
  return planCache;
}

export function savePlan(plan: Plan): void {
  planCache = plan;
  localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
  listeners.forEach((l) => l());
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function usePlan(): Plan {
  return useSyncExternalStore(subscribe, readPlan, () => DEFAULT_PLAN);
}

/** Numbers the plan page and landing derive from the plan. */
export function derivePlan(plan: Plan, today = new Date()) {
  const exam = new Date(`${plan.examDate}T00:00:00`);
  const days = Math.ceil((exam.getTime() - today.getTime()) / 86_400_000);
  const weeks = Math.max(1, Math.ceil(days / 7));
  const sessionsPerWeek = Math.max(1, Math.round((plan.hoursPerWeek * 60) / 25));
  const mocks = weeks >= 8 ? 3 : weeks >= 4 ? 2 : 1;
  return { days, weeks, sessionsPerWeek, mocks };
}
