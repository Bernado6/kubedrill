// CKAD sets of five tasks (series A and B) plus a short series C of 2–3 tasks:
// sets 1–5 are series A, 6–10 series B, 11–15 series C, each cycling the
// domains in the same order. Question N of a domain: N ≤ 5 → A task N,
// 6–10 → B task N−5, 11+ → C task N−10.

export const DOMAIN_ORDER = [
  "Services and Networking",
  "Configuration and Security",
  "Design and Build",
  "Deployment",
  "Observability and Maintenance",
] as const;

export const SET_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] as const;

export const SET_DOMAIN: Record<number, string> = Object.fromEntries(
  SET_NUMBERS.map((n) => [n, DOMAIN_ORDER[(n - 1) % 5]]),
);

export type Series = "A" | "B" | "C";

export const setSeries = (n: number): Series => (n <= 5 ? "A" : n <= 10 ? "B" : "C");

export const SERIES_HINT: Record<Series, string> = {
  A: "First pass. Five tasks per domain.",
  B: "Retake with different tasks. Five per domain.",
  C: "Gaps and your recurring traps in fresh scenarios. Two or three per domain.",
};

export const setTitle = (n: number): string => `Set ${n} · ${SET_DOMAIN[n] ?? "?"} ${setSeries(n)}`;
