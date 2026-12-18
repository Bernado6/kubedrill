import type { Question, RecordedAttempt } from "../schema";
import { docsFor } from "./docs";
import { fmtMinutes } from "./format";
import { KIND_INFO, mistakesOf } from "./mistakes";
import { reqParts } from "./text";

const fence = (code: string, lang = "bash"): string => `\`\`\`${lang}\n${code}\n\`\`\``;

/** One task as a self-contained markdown document, in drill order. */
export function questionToMarkdown(q: Question): string {
  const lines: string[] = [];
  lines.push(`# ${q.id}: ${q.topic}`);
  lines.push("");
  lines.push(`**${q.exam}** · ${q.domain} · Set ${q.set}, Task ${q.taskInSet} · ${q.weightPercent}% · cap ${q.capMinutes} min · kind: ${q.kind}`);
  lines.push("");
  lines.push(`\`kubectl config use-context ${q.context}\`  `);
  lines.push(`Namespace: \`${q.namespace}\``);
  lines.push("");
  lines.push("## Setup");
  lines.push("");
  lines.push(fence(q.setup));
  lines.push("");
  lines.push("## Situation");
  lines.push("");
  lines.push(q.situation);
  lines.push("");
  lines.push("## Task");
  lines.push("");
  q.requirements.forEach((r, i) => {
    const p = reqParts(r);
    const body = [p.text, p.warn].filter(Boolean).join(" ");
    lines.push(`${i + 1}. ${p.title ? `**${p.title}.** ` : ""}${body}`);
  });
  lines.push("");
  lines.push("## Checks");
  lines.push("");
  lines.push(fence(q.checks));
  lines.push("");
  lines.push("### Pass criteria");
  lines.push("");
  q.passCriteria.forEach((c) => lines.push(`- ${c}`));
  lines.push("");
  lines.push("## Method");
  lines.push("");
  lines.push(q.method);
  lines.push("");
  lines.push("## Solution");
  lines.push("");
  q.solution.forEach((s, i) => {
    lines.push(`${i + 1}. ${s.explain.replace(/\n```/g, "\n\n```").replace(/```\n/g, "```\n\n")}`);
    lines.push("");
    lines.push(fence(s.cmd));
    if (s.docs?.length) lines.push("", `   Docs: ${s.docs.map((d) => `[${d.title}](${d.url})`).join(", ")}`);
    lines.push("");
  });
  const docs = docsFor(q);
  if (docs.length) {
    lines.push("## Docs");
    lines.push("");
    docs.forEach((d) => lines.push(`- [${d.title}](${d.url})`));
    lines.push("");
  }
  lines.push("## Lessons");
  lines.push("");
  q.lessons.forEach((l) => lines.push(`- ${l}`));
  lines.push("");
  lines.push("## Common mistakes");
  lines.push("");
  mistakesOf(q).forEach((m) => {
    lines.push(`- **${KIND_INFO[m.kind].label}.** ${m.text}${m.fix ? ` Fix: ${m.fix}` : ""}`);
  });
  lines.push("");
  if (q.concepts.length) {
    lines.push("## Concepts");
    lines.push("");
    q.concepts.forEach((c) => lines.push(`- ${c}`));
    lines.push("");
  }
  return lines.join("\n");
}

/** A row for ~/k8s-prep/logs/drill-log.md: | Date | Exam | Topic | Minutes | Score | Main mistake | */
export function drillLogLine(opts: {
  date: string;
  exam: string;
  topic: string;
  minutes: number;
  scorePercent: number;
  outOf: number;
  mainMistake: string;
}): string {
  const score = `${opts.scorePercent}/${opts.outOf}%`;
  const mistake = opts.mainMistake.replace(/\|/g, "/").trim() || "-";
  return `| ${opts.date} | ${opts.exam} | ${opts.topic} | ${fmtMinutes(opts.minutes)} | ${score} | ${mistake} |`;
}

export function drillLogLineFor(q: Question, a: RecordedAttempt): string {
  return drillLogLine({
    date: a.date,
    exam: q.exam,
    topic: q.topic,
    minutes: a.minutes,
    scorePercent: a.scorePercent,
    outOf: a.outOf,
    mainMistake: a.notes,
  });
}

/** Trigger a browser download of a text file. */
export function downloadText(filename: string, text: string, mime = "text/plain"): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
