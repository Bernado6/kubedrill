# kubedrill

A drill bank for the Kubernetes certifications: CKAD first, then CKA and CKS. Every question is a JSON file with a setup block that breaks a cluster the right way, exam-style requirements, a check block that proves the result, and an explained solution. The app lists them, runs the timer, grades on the check output, and keeps your attempts. Static site: Vite + React + TypeScript + zod, no backend.

Homelab workflow and the study notes live in the companion repo [CKAD-CKA-PREP](https://github.com/Bernado6/CKAD-CKA-PREP) (`doc/setup/question-bank.md`, `doc/plan/question-bank-platform.md`).

## Run from source

```bash
export NODE_OPTIONS=--use-system-ca   # only on a TLS-intercepting network
npm install
npm run dev        # http://localhost:5173
npm run validate   # every data file against the schema
npm run blocks     # export setup/check blocks + the qb runner to blocks/ for the node
npm run build      # typecheck + production build
```

## Run the image

Every push to `main` builds and publishes `ghcr.io/bernado6/kubedrill` (amd64 and arm64) through `.github/workflows/build.yml`. The image is nginx serving `dist/`, runs as a non-root user and listens on 8080.

```bash
docker run --rm -p 8080:8080 ghcr.io/bernado6/kubedrill:latest
# http://localhost:8080
```

Tags: `latest` and `main` follow the main branch, `sha-<short>` pins a commit, and `v1.2.3` tags publish `1.2.3`. Build it locally with `docker build -t kubedrill .`

## Routes

| Route | Screen |
|---|---|
| `#/` | Landing: start a session, counts, plan summary |
| `#/questions` | List with filters: exam, domain, tag, never passed, due for review, unverified checks |
| `#/q/<id>` | Question workspace: Prepare, Solve, Check, Review, Log; timer card; names and paths |
| `#/review` | Due queue: misses come back after 3, 7, 14 days |
| `#/sets` | Readiness report, mock exam entry, sets 1–15 |
| `#/set/<n>` | Run one set, graded task by task |
| `#/mock` | 16 mixed tasks, one 2-hour clock, grading at the end |
| `#/plan` | Exam date, hours per week, derived plan |

## Layout

```
data/questions/<exam>/<domain>/<id>.json   one question per file (64 CKAD)
data/attempts/<person>.json                attempts recorded outside the app
designs/                                   the four screen designs (PNG)
src/schema.ts                              zod schema shared by app and validator
src/lib/                                   questions, attempts, queue, report, router, sets, text
src/components/                            screens and the shared Runner (sets and mocks)
scripts/validate.ts                        npm run validate
scripts/export-blocks.ts                   npm run blocks
scripts/ckad-reset.sh                      homelab reset (installed as ~/bin/ckad-reset)
doc/questions-management.md                JSON → blocks → node: qb runner and ckad-reset
Dockerfile, nginx.conf                     the published image
.github/workflows/build.yml                validate + build on PRs, image on push to main
.claude/skills/                            lead, architect, designer, add-question, drill
```

Domain folders for CKAD: `networking`, `config-security`, `design-build`, `deployment`, `observability`. Question N of a domain is series A (sets 1–5) for N ≤ 5, series B (sets 6–10) for 6–10, series C (sets 11–15) above.

## Question format

See `data/questions/ckad/networking/ckad-net-001.json`. Requirements are titled objects with text, an optional `warn`, light markup (`**bold**`, `` `code` ``), bare file paths and resource names that become click-to-copy chips through `names`. `requires` declares cluster needs (ingress controller, nodes, storage class, metrics-server, tools such as helm). `attempts` must be empty; history lives in `data/attempts/` and the browser.

The validator enforces: id equals file name, folder matches domain, `capMinutes` follows the weight rule (4–5% → 5, 6–7% → 8, 8%+ → 10), setup labels its namespace `ckad=practice`, no inline attempts.

## Adding a question

After a drill, `/add-question` with the transcript, or copy a sibling file and edit. Then `npm run validate` and `npm run blocks`, and re-copy `blocks/` to the node. Original content only; never reproduce Killer.sh or real exam tasks.

How questions flow from JSON to the node and back (`npm run blocks`, the `qb` runner, `ckad-reset`): [doc/questions-management.md](doc/questions-management.md).

## Attempts

Logged attempts live in `localStorage` (`ckad-qb.attempts.v1`). Export from the Questions page and commit under `data/attempts/` to keep them. Import merges by id or replaces everything.

## Roles (Claude Code skills)

| Skill | Use |
|---|---|
| `/lead` | Plan a session, protect the exam date, route work |
| `/architect` | Schema, file layout, data flow, validator |
| `/designer` | Components, layout, interaction; designs/ is the reference |
| `/add-question` | Turn a finished drill into a validated JSON file |
| `/drill` | Exam simulation on the homelab: setup, timing, grading, walkthrough |
