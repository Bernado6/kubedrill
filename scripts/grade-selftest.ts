#!/usr/bin/env node
// Self-test for the grading parser and matchers (no cluster needed).
// Run with: node scripts/grade-selftest.ts
import { satisfies, splitGradeOutput } from "../src/lib/grade.ts";

let failed = 0;
const check = (name: string, ok: boolean) => {
  console.log(`${ok ? "✓" : "✗"} ${name}`);
  if (!ok) failed++;
};

// What the shell prints: the echoed command (with %s markers), then real markers around each output, then the prompt.
const raw = "printf '\\n@@G[%s]@@\\n' 0; ( kubectl ... )\n@@G[0]@@\nNodePort 8080 80 30080 api\n@@G[1]@@\n30080\n\n@@G[2]@@\n<!DOCTYPE html>\n\nWELCOME\n@@G[END]@@\nbernado@quantum:~$ ";
const chunks = splitGradeOutput(raw, 3);
check("split: three chunks", chunks.length === 3);
check("split: first chunk", chunks[0] === "NodePort 8080 80 30080 api");
check("split: blank line trimmed", chunks[1] === "30080");
check("split: tmux's scroll blank line dropped", chunks[2] === "<!DOCTYPE html>\nWELCOME");
check("lines pass despite the blank line", satisfies({ lines: ["<!DOCTYPE html>", "WELCOME"] }, chunks[2]));

check("equals ignores trailing newline", satisfies({ equals: "r f p 2" }, "r f p 2\n"));
check("lines single", satisfies({ lines: ["30080"] }, "30080\n"));
check("lines two", satisfies({ lines: ["<!DOCTYPE html>", "1"] }, "<!DOCTYPE html>\n1\n"));
check("lines rejects extra line", !satisfies({ lines: ["4"] }, "4\nextra"));
check("matches wc output", satisfies({ matches: "^\\s*([4-9]|[1-9][0-9]+)$" }, "4\n"));
check("matches rejects 3", !satisfies({ matches: "^\\s*([4-9]|[1-9][0-9]+)$" }, "3"));
check(
  "matches two-line fix.txt",
  satisfies(
    { matches: "^deleted: db-allow-all\\n\\.spec\\.ingress\\[0\\]\\.ports\\[0\\]\\.port: postgres -> (pg|8080)$" },
    "deleted: db-allow-all\n.spec.ingress[0].ports[0].port: postgres -> pg\n",
  ),
);
check("matches policy line", satisfies({ matches: "^db \\[\"Ingress\"\\] r backend (pg|8080) TCP$" }, 'db ["Ingress"] r backend pg TCP'));
check("contains", satisfies({ contains: "Welcome" }, "<h1>Welcome to nginx!</h1>"));
check("all conditions must hold", !satisfies({ equals: "a", contains: "b" }, "a"));
check("equals survives a soft wrap", satisfies({ equals: 'busybox:1.36 ["sh","-c","echo processing on $(hostname); sleep 3"]' }, 'busybox:1.36 ["sh","-c","echo proce\nssing on $(hostname); sleep 3"]'));
check("matches ignores trailing spaces inside lines", satisfies({ matches: "^deleted: db-allow-all\\n\\.spec\\.ingress\\[0\\]\\.ports\\[0\\]\\.port: postgres -> (pg|8080)$" }, "deleted: db-allow-all   \n.spec.ingress[0].ports[0].port: postgres -> pg  \n"));
check("deny policy accepts ingress=[]", satisfies({ matches: "^catalog \\[\"Ingress\"\\] ingress=(\\[\\])?$" }, 'catalog ["Ingress"] ingress=[]'));
check("deny policy rejects an allow rule", !satisfies({ matches: "^catalog \\[\"Ingress\"\\] ingress=(\\[\\])?$" }, 'catalog ["Ingress"] ingress=[{"from":[{"podSelector":{}}]}]'));

console.log(failed ? `\n${failed} check(s) failed.` : "\nAll grading self-tests pass.");
process.exit(failed ? 1 : 0);
