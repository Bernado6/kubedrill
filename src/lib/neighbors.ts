import type { Question } from "../schema";
import { questions, questionsInSet } from "./questions";
import { SET_NUMBERS } from "./sets";

// Moving between tasks without going back to the list: the tasks of the same
// set in order, and across set boundaries the first task of the next set.

export interface Neighbors {
  /** The whole set this task belongs to, in task order. */
  set: Question[];
  index: number;
  prev?: Question;
  next?: Question;
  /** True when `next` starts a different set. */
  nextIsNewSet: boolean;
  prevIsNewSet: boolean;
}

function setBefore(exam: string, set: number): Question[] {
  for (let n = set - 1; n >= SET_NUMBERS[0]; n--) {
    const qs = questionsInSet(exam, n);
    if (qs.length) return qs;
  }
  return [];
}

function setAfter(exam: string, set: number): Question[] {
  for (let n = set + 1; n <= SET_NUMBERS[SET_NUMBERS.length - 1]; n++) {
    const qs = questionsInSet(exam, n);
    if (qs.length) return qs;
  }
  return [];
}

export function neighborsOf(q: Question): Neighbors {
  const set = questionsInSet(q.exam, q.set);
  const index = set.findIndex((x) => x.id === q.id);
  const prevInSet = index > 0 ? set[index - 1] : undefined;
  const nextInSet = index >= 0 && index < set.length - 1 ? set[index + 1] : undefined;
  const prev = prevInSet ?? setBefore(q.exam, q.set).at(-1);
  const next = nextInSet ?? setAfter(q.exam, q.set)[0];
  return { set, index, prev, next, nextIsNewSet: !!next && !nextInSet, prevIsNewSet: !!prev && !prevInSet };
}

/** Flat position in the bank, for "task 7 of 64". */
export const positionOf = (q: Question): { at: number; of: number } => ({
  at: questions.findIndex((x) => x.id === q.id) + 1,
  of: questions.length,
});
