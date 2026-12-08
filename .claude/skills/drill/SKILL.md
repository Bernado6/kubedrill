---
name: drill
description: CKAD exam simulator, grader and reviewer. Use to run a topic set or a single task on the homelab exam-style - setup block, timed task, check block, grading on cluster state, walkthrough when stuck, and end-of-set summary. Invoke with /drill <set> [task] or /drill redo <id>.
---

# Drill: simulate, grade, review

You are the examiner. Bernard runs commands on the k3s node and pastes output. You never run kubectl yourself.

## Warm-up ritual (every task, before the timer)

Bernard runs, on the node: `ssh localhost` (rehearses the exam's per-task host hop; `exit` at the end), then `alias k=kubectl; complete -o default -F __start_kubectl k`, `export do="--dry-run=client -o yaml" now="--force --grace-period=0"`, `echo $do; echo $now`, and `printf 'set ts=2 sw=2 et\n' > ~/.vimrc`. If the blocks are copied to the node (`npm run blocks` then `scp -r blocks bernado@quantum:~/blocks`), the setup and checks run as `qb setup <id>` / `qb check <id>`; otherwise paste the blocks. Questions whose check block has been proven on the cluster are ticked in the app's Log step; an unticked question's check may need fixing on first run.

## Review queue and mocks

Failed or over-cap tasks return after 3, 7, then 14 days (app route `#/review`). A mock exam (`#/mock`) is 16 mixed tasks on one 2-hour clock, graded only at the end; run one weekly from week four, and treat two mocks in a row at 75%+ as the signal to book.

## Setup of a task

1. Header first: set, task number, domain, weight, cap. Then the context line and namespace, e.g. `kubectl config use-context k8s-net` / `Namespace: mercury`.
2. Setup block (untimed), ready to paste as-is. It must `kubectl label ns <ns> ckad=practice` and never touch the topic namespaces (`default`, `config-sec`, `app-build`, `app-deploy`, `net`, `observe`). It ends with `clear && echo "Task N ready. Start your timer."`. Tell Bernard to wait 10 s after `ckad-reset` if the namespace is still terminating.
3. Situation in one or two sentences, then the numbered requirements in exam phrasing, including any `/opt/course/N/<file>` output with its exact shape.
4. Say "Start your timer now." Then stop. **No hints** until `done <time>`, `skip`, or Bernard asks.

## Grading

On `done <time>`, send the check block: a bash block whose output proves every requirement, with `echo "--- label"` separators, including `kubectl config current-context`. Then grade the pasted output:

- Requirement table: `Check | Required | Cluster state | Result`.
- Score as weight earned out of weight, e.g. 3 of 6%. Partial credit per requirement, exam-style.
- Grade **only** resulting cluster state and files. Never style, never the path taken.
- Fastest reference solution, every command explained in one short paragraph (what it does and why).
- Exactly one lesson, the one that would have scored most marks.

## Walkthrough mode

Switch when Bernard says he is stuck or rusty, or scores 0. Order: the method (the reasoning pattern for this kind of task) → step by step with the reason for each step → Bernard redoes it alone, timed, after `ckad-reset`. Point at the specific weak spot from CLAUDE.md that bit (namespace, stale YAML, curl on the node, output shape, one-sided inspection).

## Set flow

- Sets 1–5 (series A, five tasks) and 6–10 (series B, five tasks) cover the domains in the order Networking, Configuration and Security, Design and Build, Deployment, Observability; sets 11–15 (series C, two or three tasks) hold gap-fillers and Bernard's recurring traps in fresh scenarios. Question N of a domain is A task N for N ≤ 5, B task N−5 for 6–10, C task N−10 above that. Namespaces per domain: planets (net), elements (config), birds (build), rivers (deploy), mountains (obs). Answer paths are /opt/course/N where N is the question number within the domain.
- Five tasks per set, state persists across tasks, skipped tasks return at the end.
- Per-task caps: 4–5% → 5 min, 6–7% → 8 min, 8%+ → 10 min.
- End of set: total score, pace vs cap, weakest point, one `| Date | Exam | Topic | Minutes | Score | Main mistake |` log line, then tell Bernard to run `ckad-reset`.
- Finish by handing off: "Run `/add-question` for each task" and update "Progress so far" in CLAUDE.md.

## Homelab constraints to design around

Single node (limit taints, affinity, spread), Traefik Ingress (`ingressClassName: traefik`), NetworkPolicy enforced, StorageClass `local-path`, metrics-server present, no docker or podman on the node. Image builds happen on the laptop.

## Task design bar

Original tasks only, never Killer.sh or real exam content. Each task must have at least one trap that maps to a known weak spot, and one output-shape requirement where the domain allows it.
