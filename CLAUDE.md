# CKAD prep and question bank

This repo holds two things:

1. **Context for my Kubernetes exam prep**: the exam, my homelab, the drill format, and my known weak spots.
2. **A React question bank**: every drill task I practise, with its setup, checks, solution and lessons, for reference and redo.

Exam order: **CKAD**, target **Wed 3 Feb 2027** (voucher valid to 5 Oct 2027). Then **CKA**, then **CKS**.

## How to work with me

- **Explain every command you give me**: what it does and why, one short paragraph per command or block. I am relearning and want the reasoning, not just the commands.
- When you change code, give the **complete updated file**, not snippets.
- Kubernetes commands run on my homelab. You cannot reach it: give me the commands, I run them and paste the output back.
- Grade drills on **resulting cluster state** (what the real exam grades), never on style.
- No hints mid-task unless I ask. If I am stuck or rusty, switch to walkthrough mode: explain the method, then step-by-step with reasons, then I redo it alone, timed.

## The real exam (Linux Foundation, checked Dec 2026)

Source: https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad

- Each task is done on a **designated host** reached with `ssh <host>`, named in an infobox at the start of the task. After the task, `exit` back to the base system (hostname `base`). **Nested ssh is not supported.**
- Hosts come with **`kubectl`, the `k` alias and bash completion** preset, plus `yq`, `curl`, `wget`, `man`. The base system has none of these.
- `sudo -i` gives root on a host when a task needs it.
- Custom aliases and exports are **not** preset and should be assumed lost between tasks. My per-task habit after each `ssh`:
  ```bash
  export do="--dry-run=client -o yaml" now="--force --grace-period=0"
  echo $do; echo $now
  ```
- 2 hours, about 15–20 tasks, pass line 66%. Registration includes 2 Killer.sh sessions and 1 free retake.
- CKAD domains and weights: Configuration and Security 25%, Design and Build 20%, Deployment 20%, Services and Networking 20%, Observability and Maintenance 15%.

## My homelab (set up 6 Dec 2026)

- Single-node **k3s**, node `quantum`, control-plane, **v1.36.5+k3s1**, **Ubuntu 26.04.1 LTS**, user `bernado`. Reached by `ssh` from my laptop (laptop also has a merged kubeconfig, but drills are done on the node, exam-style).
- On the node, matching an exam host: `alias k=kubectl` and kubectl completion in `~/.bashrc`; `bash-completion`, `curl`, `wget`, `tree`, `yq` (v4, mikefarah) installed.
- k3s specifics vs the exam: Ingress controller is **Traefik** (`ingressClassName: traefik`); NetworkPolicy is enforced; default StorageClass `local-path`; metrics-server bundled; **one node only**, so taints/affinity/spread drills are limited; no docker/podman on the node (build images on the laptop).
- `/opt/course/1` … `/opt/course/20`: exam-style answer paths, owned by `bernado`. Scratch space, wiped by reset.
- `~/k8s-prep/` permanent library:
  ```
  ckad/{01-design-build,02-deployment,03-observability,04-config-security,05-networking,drills}
  cka/{01-cluster-architecture,02-workloads-scheduling,03-services-networking,04-storage,05-troubleshooting,drills}
  cks/{01-cluster-setup,02-cluster-hardening,03-system-hardening,04-microservice-vulnerabilities,05-supply-chain-security,06-monitoring-logging-runtime,drills}
  shared/templates/
  logs/drill-log.md      # | Date | Exam | Topic | Minutes | Score | Main mistake |
  ```
- Contexts (all same cluster/user `default`, one namespace each):

  | Context | Topic | Default namespace |
  |---|---|---|
  | `k8s` | General / mixed | `default` |
  | `k8s-config` | Configuration and Security | `config-sec` |
  | `k8s-build` | Design and Build | `app-build` |
  | `k8s-deploy` | Deployment | `app-deploy` |
  | `k8s-net` | Services and Networking | `net` |
  | `k8s-obs` | Observability and Maintenance | `observe` |

- `ckad-reset` (in `~/bin`, source in `scripts/ckad-reset.sh`): archives `/opt/course` answers to `~/k8s-prep/ckad/drills/<date_time>/`, deletes namespaces labelled `ckad=practice`, empties `/opt/course/*/`, resets every context's namespace, switches to `k8s`.
- **Every drill setup must label its namespaces `ckad=practice`** so `ckad-reset` cleans them, and must never touch the topic namespaces.

## Drill format: topic sets

A set is 5 exam-style tasks on one domain, about 35–45 min. Run on the homelab, graded on cluster state.

1. Task header names context and namespace, e.g. `kubectl config use-context k8s-net`, `Namespace: mercury`.
2. Setup block (untimed) creates the starting state.
3. Timer on. Only `k`, Tab completion, `$do`/`$now`, vim, and kubernetes.io docs.
4. I say `done <time>` → you give a check block → I paste output → you grade: requirement table (Check | Required | Cluster state | Result), score, fastest reference solution with explanations, one lesson.
5. `skip` moves on; skipped tasks come back at the end of the set.
6. State persists across tasks in a set. End of set: score, pace, weakest point, a log line for `drill-log.md`, then `ckad-reset`.

Per-task caps by weight: 4–5% → 5 min, 6–7% → 8 min, 8%+ → 10 min.

Questions 1–5 of a domain form the series A set below, 6–10 form series B (sets 6–10, same domain order) for the retake with different tasks, and 11–13 form series C (sets 11–15, two or three tasks each) covering curriculum gaps and my recurring traps in fresh scenarios. Answer paths are `/opt/course/N` with N the question number in its domain. The bank holds 64 CKAD questions (written 6 Dec 2026, not yet run on the homelab: expect small corrections to checks on first use).

| Set | Domain | Context | Tasks |
|---|---|---|---|
| 1 | Services and Networking | `k8s-net` | Service debug, NodePort, Ingress (Traefik), NetworkPolicy, headless Service + DNS |
| 2 | Configuration and Security | `k8s-config` | ConfigMap + Secret (env and volume), SecurityContext, ServiceAccount + RBAC + `auth can-i`, requests/limits + ResourceQuota, LimitRange |
| 3 | Design and Build | `k8s-build` | init + sidecar Pod, Job, CronJob, PVC, Dockerfile/image |
| 4 | Deployment | `k8s-deploy` | rolling update + rollback, strategy fields, canary via labels, Helm, Kustomize |
| 5 | Observability | `k8s-obs` | probes, CrashLoopBackOff debug, Pending debug, deprecated API fix, `k top` / `k debug` |

Progress so far: Set 1 Task 1 done with walkthrough (6 Dec 2026). Node fully prepared on 7 Dec (helm, new `ckad-reset`, `qb` runner with all blocks); Task 2's setup ran cleanly as a test. Next session: `ckad-reset`, `qb setup ckad-net-002`, timed attempt, `done <time>` with `qb check` output; then Tasks 3–5 of Set 1. The full workflow is in `../ckad/doc/setup/question-bank.md` (the CKAD-CKA-PREP notes repo, a sibling folder).

## My known weak spots (from runs on 22 Oct and 6 Dec 2026)

- Forgetting the namespace (`-n` / `set-context`), so commands hit `default`.
- Editing stale live YAML (`get -o yaml` then apply → `resourceVersion` Conflict), then delete/recreate loops.
- Shell/vim slips: `export do= '…'` (space breaks it), `wq!` without `:`, unclosed quotes (`> ` prompt), `jasonpath`, `grace-period=0` without `--`.
- Running in-cluster commands (curl to a Service name) on the node instead of `k exec` into a Pod.
- Not writing output in the exact requested shape.
- Inspecting one side of a mismatch (Service selector) but not comparing it with the other (Pod labels).

## The question bank app

### Purpose
A personal reference and redo tool. Each question is a drill task I actually practised, stored as one JSON file. I browse by exam/domain/tag, open a task, copy its setup block, run a timer, reveal the check block and the explained solution, and log my attempt.

### Stack
- Vite + React + TypeScript, no backend.
- Questions are static JSON files in `data/questions/<exam>/<domain>/<id>.json`, loaded with `import.meta.glob`.
- My attempts in the app are kept in `localStorage`; attempts recorded before the app existed live in `data/attempts/<person>.json` (never inside question files, so questions stay shareable). Provide export/import of localStorage attempts as JSON so I can commit them.
- Dark terminal-friendly look; code blocks monospace with a copy button.
- Repo `github.com/Bernado6/kubedrill` (public). Every push to `main` runs `.github/workflows/build.yml`: validate, build, then publish the static site as `ghcr.io/bernado6/kubedrill:latest` (nginx, non-root, port 8080). `Dockerfile` and `nginx.conf` at the root.

### Question schema (see `data/questions/ckad/networking/ckad-net-001.json`)

| Field | Type | Notes |
|---|---|---|
| `id` | string | `<exam>-<domain-short>-NNN`, e.g. `ckad-net-001` |
| `exam` | `"CKAD" \| "CKA" \| "CKS"` | |
| `domain` | string | Exact exam domain name |
| `topic` | string | Short topic |
| `set`, `taskInSet` | number | Where it sits in the topic sets |
| `weightPercent`, `capMinutes` | number | Cap follows the weight rule above |
| `kind` | string | `build`, `fix-the-broken-thing`, `output-file` … |
| `context`, `namespace` | string | Task header values |
| `tags` | string[] | For filtering |
| `setup` | string | Bash block, pasted as-is; labels namespaces `ckad=practice` |
| `situation` | string | One or two sentences |
| `requirements` | (string \| `{title, text, warn?}`)[] | Numbered, exam phrasing. Titled form drives the workspace checklist; `warn` is the amber "must not" callout. Text may use `**bold**` and `` `code` ``; names and `/opt/course` paths become click-to-copy chips |
| `names` | `{label, value, kind}[]`, optional | "Names and paths" table; `kind` is `resource`, `path` or `value`. Derived from context, namespace and paths when empty |
| `checks` | string | Bash block whose output proves pass/fail |
| `passCriteria` | string[] | What a passing check output looks like |
| `method` | string | The reasoning pattern for this kind of task |
| `solution` | `{cmd, explain}[]` | Fastest reference solution, every step explained |
| `lessons` | string[] | Short takeaways |
| `commonMistakes` | string[] | Including ones I actually made |
| `requires` | object, optional | Cluster prerequisites: `ingressController`, `minNodes`, `storageClass`, `metricsServer` |
| `concepts` | string[], optional | Primer slugs for the basics under the task (future `doc/primers/`) |
| `attempts` | legacy, must be empty | History lives in `data/attempts/<person>.json` as `{questionId, date, where, minutes, scorePercent, outOf, notes}` |

### Features, in order
1. List view: filter by exam, domain, tag, and "never passed"; search on topic/requirements; shows best time and last score.
2. Task view: header (context, namespace, weight, cap), setup with copy button, requirements, start/pause timer with cap warning.
3. Reveal panels, hidden until clicked: checks + pass criteria, then method + solution with explanations, then lessons and common mistakes.
4. Log attempt form (minutes, score, notes) → localStorage; attempt history per task.
5. Set mode: run the 5 tasks of a set in order with one overall timer and a summary at the end.
6. Export: a task as markdown, and the drill-log line in the `drill-log.md` format.
7. Review queue (`#/review`): failed or over-cap tasks come back after 3, 7, 14 days until passed clean.
8. Mock exam (`#/mock`): 16 mixed tasks weighted 4/3/3/3/3, one 2-hour clock, grading only at the end, report by domain.
9. `npm run blocks` exports every setup/check block plus the `qb` runner to `blocks/` for copying to the node; a "verified on cluster" tick per question tracks which check blocks have been proven.

### Adding a question
After each drill, run `/add-question` with the transcript, or add one JSON file by hand following the schema; `npm run validate` (zod, `scripts/validate.ts`) must pass for every file. Keep `setup` and `checks` exactly as run on the homelab.

### Roles (skills in `.claude/skills/`)
`/lead` plans and protects the exam date, `/architect` owns schema and data flow, `/designer` owns the UI, `/add-question` turns a drill into a JSON file, `/drill` runs the exam simulation and grading.
