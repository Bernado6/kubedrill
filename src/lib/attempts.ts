import { useSyncExternalStore } from "react";
import { z } from "zod";
import { recordedAttemptSchema, type RecordedAttempt } from "../schema";
import { seededAttempts } from "./questions";

// Attempts logged in the app live in localStorage under one versioned key.
// Seeded attempts (from data/) are read-only; stored ones can be deleted.

const KEY = "ckad-qb.attempts.v1";

export type StoredAttempt = RecordedAttempt & { id: string };
export type AnyAttempt = RecordedAttempt & { id?: string; source: "seed" | "app" };

const storedSchema = z.array(recordedAttemptSchema.extend({ id: z.string().min(1) }));

let cache: StoredAttempt[] | null = null;
const listeners = new Set<() => void>();

function read(): StoredAttempt[] {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = storedSchema.safeParse(raw ? JSON.parse(raw) : []);
    cache = parsed.success ? parsed.data : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(next: StoredAttempt[]): void {
  cache = next;
  localStorage.setItem(KEY, JSON.stringify(next, null, 2));
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const newId = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export function addAttempt(a: RecordedAttempt): StoredAttempt {
  const entry: StoredAttempt = { ...a, id: newId() };
  write([...read(), entry]);
  return entry;
}

export function deleteAttempt(id: string): void {
  write(read().filter((a) => a.id !== id));
}

export function exportAttemptsJson(): string {
  return JSON.stringify(read(), null, 2);
}

/**
 * Import a previously exported file. "merge" skips entries whose id already
 * exists; "replace" discards the current list first.
 */
export function importAttemptsJson(
  text: string,
  mode: "merge" | "replace",
): { imported: number; skipped: number } {
  const parsed = storedSchema.safeParse(JSON.parse(text));
  if (!parsed.success) throw new Error("File is not an attempts export");
  const current = mode === "replace" ? [] : read();
  const ids = new Set(current.map((a) => a.id));
  const fresh = parsed.data.filter((a) => !ids.has(a.id));
  write([...current, ...fresh]);
  return { imported: fresh.length, skipped: parsed.data.length - fresh.length };
}

/** React hook: all app-recorded attempts, re-rendering on change. */
export function useStoredAttempts(): StoredAttempt[] {
  return useSyncExternalStore(subscribe, read, () => []);
}

/** Seeded + stored attempts for one question, oldest first. */
export function attemptsFor(questionId: string, stored: StoredAttempt[]): AnyAttempt[] {
  const seed: AnyAttempt[] = seededAttempts
    .filter((a) => a.questionId === questionId)
    .map((a) => ({ ...a, source: "seed" as const }));
  const app: AnyAttempt[] = stored
    .filter((a) => a.questionId === questionId)
    .map((a) => ({ ...a, source: "app" as const }));
  return [...seed, ...app].sort((a, b) => a.date.localeCompare(b.date));
}

export const isFullMarks = (a: RecordedAttempt): boolean => a.scorePercent >= a.outOf;

export interface QuestionStats {
  count: number;
  passed: boolean;
  /** Fastest full-marks attempt, in minutes; undefined if never passed. */
  bestMinutes?: number;
  last?: AnyAttempt;
}

export function statsFor(questionId: string, stored: StoredAttempt[]): QuestionStats {
  const list = attemptsFor(questionId, stored);
  const passes = list.filter(isFullMarks);
  return {
    count: list.length,
    passed: passes.length > 0,
    bestMinutes: passes.length ? Math.min(...passes.map((a) => a.minutes)) : undefined,
    last: list.at(-1),
  };
}
