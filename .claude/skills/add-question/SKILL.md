---
name: add-question
description: Turn a finished drill (setup block, task text, check block, grading, walkthrough, attempt) into one validated question JSON file in data/questions and, when needed, an attempt record in data/attempts. Invoke with /add-question after a drill task is graded.
---

# Add a question

Input: the drill transcript for one task, as it actually ran on the homelab. Output: one JSON file that passes `npm run validate`, plus an attempt record for Bernard.

## Steps

1. **Pick the id**: `<exam>-<domain-short>-NNN`. Domain shorts: `net` (Services and Networking), `config` (Configuration and Security), `build` (Design and Build), `deploy` (Deployment), `obs` (Observability and Maintenance). NNN is the next free number in that domain folder. Check with `ls data/questions/<exam>/<domain>/`.
2. **Folder** by exam and domain: `data/questions/ckad/{networking,config-security,design-build,deployment,observability}/`.
3. **Fill the schema** (see `src/schema.ts` and `data/questions/ckad/networking/ckad-net-001.json` as the model):
   - `setup` and `checks` are copied **byte for byte** from what ran on the cluster. Never tidy them. The setup must label its namespace `ckad=practice`.
   - `requirements` keep exam phrasing, one entry per numbered requirement, in the titled form `{title, text, warn?}`: a 3–5 word `title` ("Fix the Service"), the exam sentence as `text`, and any "must not" constraint as `warn`. Mark exact values and commands with backticks and emphasis with `**bold**`. Plain strings are still valid for quick capture.
   - `names` lists every name the candidate must type exactly: context and namespace, each resource, images, and every `/opt/course` file, with `kind` `resource`, `path` or `value`. Chips in the text are matched against these values.
   - `passCriteria` has one line per requirement describing what a passing check output looks like.
   - `method` is the one-paragraph reasoning pattern, not the commands.
   - `solution` is the fastest reference solution, one `{cmd, explain}` per step, every step explained (CLAUDE.md rule).
   - `commonMistakes` must include the mistakes Bernard actually made in this drill, phrased generally.
   - `capMinutes` follows the weight rule: 4–5% → 5, 6–7% → 8, 8%+ → 10.
   - `requires` declares what the setup assumes about the cluster. Omit keys that do not matter. `concepts` lists primer slugs; leave `[]` if no primer exists yet.
   - Do **not** put attempts in the question file.
4. **Record the attempt** in `data/attempts/bernado.json`: append `{questionId, date, where, minutes, scorePercent, outOf, notes}`. `scorePercent` is the weight percentage earned, `outOf` the task weight. Dates are absolute ISO (`2026-12-06`).
5. **Validate**: run `npm run validate` and paste the real output. Fix until it passes.
6. **Report**: the file path, a one-line summary, and the drill-log line in the `| Date | Exam | Topic | Minutes | Score | Main mistake |` format for `~/k8s-prep/logs/drill-log.md`.

## Quality bar

- A stranger with a homelab must be able to run `setup`, do the task, run `checks`, and grade themselves from `passCriteria` alone.
- Original content only. Never reproduce Killer.sh or real exam tasks.
- Give the complete file, never a diff.
