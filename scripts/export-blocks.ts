#!/usr/bin/env node
// Export every question's setup and check blocks as shell files, plus a tiny
// runner, so they can be copied to the homelab node once and run by id:
//
//   npm run blocks
//   scp -r blocks bernado@quantum:~/blocks && ssh bernado@quantum 'ln -sf ~/blocks/qb ~/bin/qb'
//   qb list            qb task ckad-net-003
//   qb setup ckad-net-003      (untimed, builds the starting state)
//   qb check ckad-net-003      (paste the output back for grading)

import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { questionSchema, type Question, type Requirement } from "../src/schema.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SRC = join(ROOT, "data", "questions");
const OUT = join(ROOT, "blocks");

function walk(dir: string): string[] {
  let out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out = out.concat(walk(p));
    else if (name.endsWith(".json")) out.push(p);
  }
  return out;
}

const strip = (s: string) => s.replace(/\*\*(.+?)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1");
const reqLine = (r: Requirement, i: number) => {
  if (typeof r === "string") return `${i + 1}. ${strip(r)}`;
  const warn = r.warn ? `\n   ! ${strip(r.warn)}` : "";
  return `${i + 1}. ${r.title}: ${strip(r.text)}${warn}`;
};

function taskMd(q: Question): string {
  const names = q.names.length
    ? q.names.map((n) => `  ${n.label.padEnd(14)} ${n.value}`).join("\n")
    : `  Context        ${q.context}\n  Namespace      ${q.namespace}`;
  return [
    `${q.id} · ${q.topic}`,
    `${q.exam} · ${q.domain} · set ${q.set} task ${q.taskInSet} · ${q.weightPercent}% · cap ${q.capMinutes} min`,
    ``,
    `kubectl config use-context ${q.context}`,
    `Namespace: ${q.namespace}`,
    ``,
    `Situation: ${strip(q.situation)}`,
    ``,
    `Task:`,
    ...q.requirements.map(reqLine),
    ``,
    `Names and paths:`,
    names,
    ``,
  ].join("\n");
}

const RUNNER = `#!/usr/bin/env bash
# qb: run question bank blocks on the node by question id.
#   qb list [filter]   qb task <id>   qb setup <id>   qb check <id>   qb path <id>
dir="$(cd "$(dirname "$(readlink -f "\${BASH_SOURCE[0]}")")" && pwd)"
cmd="\${1:-}"; id="\${2:-}"
case "$cmd" in
  list)  ls "$dir" | grep '^ckad-' | grep -- "\${id:-.}" ;;
  task)  cat "$dir/$id/task.txt" ;;
  setup) bash "$dir/$id/setup.sh" ;;
  check) bash "$dir/$id/checks.sh" 2>&1 ;;
  path)  echo "$dir/$id" ;;
  *) echo "usage: qb list [filter] | task <id> | setup <id> | check <id> | path <id>"; exit 1 ;;
esac
`;

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
let n = 0;
for (const file of walk(SRC)) {
  const parsed = questionSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
  if (!parsed.success) {
    console.error(`skip ${file}: invalid`);
    continue;
  }
  const q = parsed.data;
  const dir = join(OUT, q.id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "setup.sh"), `#!/usr/bin/env bash\n# ${q.id} setup (untimed). Paste twice if the namespace is still terminating.\n${q.setup}\n`);
  writeFileSync(join(dir, "checks.sh"), `#!/usr/bin/env bash\n# ${q.id} checks. Grade on this output only.\n${q.checks}\n`);
  writeFileSync(join(dir, "task.txt"), taskMd(q));
  n++;
}
writeFileSync(join(OUT, "qb"), RUNNER);
chmodSync(join(OUT, "qb"), 0o755);
console.log(`Exported ${n} questions to ${OUT}. Copy with:\n  scp -r blocks bernado@quantum:~/blocks && ssh bernado@quantum 'ln -sf ~/blocks/qb ~/bin/qb'`);
