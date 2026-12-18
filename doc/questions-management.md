# Questions management

How a question gets from a JSON file in this repo to a drill on the homelab
node, and back again as a graded attempt. Two places are involved:

| Place | Holds | Commands |
|---|---|---|
| Laptop, `kubedrill/` repo | `data/questions/**.json` (the source of truth), the app, the exporter | `npm run validate`, `npm run blocks`, `scp` |
| Node `quantum` | `~/blocks/` (exported copies), `~/bin/qb`, `~/bin/ckad-reset` | `qb`, `ckad-reset` |

The node never reads JSON and never talks to the app. It only runs shell
blocks that were exported from the JSON. The app never talks to the cluster.
The link between the two is you: `qb check` output pasted into the chat, and
the attempt logged in the app.

```
data/questions/<exam>/<domain>/<id>.json
        │  npm run validate      (zod schema, naming and cap rules)
        │  npm run blocks        (scripts/export-blocks.ts)
        ▼
blocks/<id>/{setup.sh, checks.sh, task.txt}   +   blocks/qb
        │  scp -r blocks  →  node:~/blocks
        ▼
node:  qb task <id>  →  qb setup <id>  →  solve  →  qb check <id>  →  ckad-reset
        │  paste check output in chat, grade, log attempt in the app
        ▼
data/attempts/<person>.json  (exported from the app), question JSON fixed if a check misbehaved
```

## 1. The question file

One JSON file per question at `data/questions/<exam>/<domain>/<id>.json`,
for example `data/questions/ckad/networking/ckad-net-001.json`. The schema
is `src/schema.ts` and is shared by the app and the validator. The fields the
node-side tooling depends on:

| Field | Becomes on the node |
|---|---|
| `id` | The folder name `blocks/<id>/` and the argument to every `qb` command |
| `setup` | `setup.sh`: bash that builds the broken or empty starting state |
| `checks` | `checks.sh`: bash whose output alone decides pass or fail |
| `context`, `namespace`, `situation`, `requirements`, `names` | `task.txt`: the task sheet printed by `qb task` |

Rules the validator enforces (`npm run validate`):

- `id` equals the file name, and the domain folder matches `domain`.
- `capMinutes` follows the weight rule: 4–5% → 5, 6–7% → 8, 8%+ → 10.
- `setup` labels every namespace it creates `ckad=practice`. This is what
  lets `ckad-reset` find and delete drill state. Cluster-scoped objects a
  setup creates (CRDs, ClusterRoles, ClusterRoleBindings, PersistentVolumes)
  carry the same label for the same reason.
- `attempts` is empty. History lives in `data/attempts/<person>.json` and
  in the browser, never inside a question, so question files stay shareable.

## 2. Export: `npm run blocks`

`scripts/export-blocks.ts` deletes `blocks/`, then for every valid question
writes three files and finally the runner:

```
blocks/
  qb                      the runner, chmod 755
  ckad-net-001/
    setup.sh              "#!/usr/bin/env bash" + comment + the setup field
    checks.sh             "#!/usr/bin/env bash" + comment + the checks field
    task.txt              task sheet: id, topic, exam, domain, set and task,
                          weight, cap, use-context line, namespace, situation,
                          numbered requirements with "!" for must-not warnings,
                          names and paths
  ckad-net-002/
  ...
```

Markup in requirements (`**bold**`, `` `code` ``) is stripped so the sheet
reads cleanly in a terminal. Invalid files are skipped with a message, so run
`npm run validate` first and fix anything it reports.

`blocks/` is in `.gitignore`. It is generated output, not source: anyone can
rebuild it from the JSON with one command, and committing it would mean two
copies to keep in sync.

```bash
cd ~/Desktop/MyProjects/mle/ckad/kubedrill
export NODE_OPTIONS=--use-system-ca     # only on a TLS-intercepting network
npm run validate
npm run blocks
```

## 3. Install on the node

From the laptop. The first `scp` installs the reset script under its command
name. The second copies the whole `blocks/` tree. The `ssh` line makes both
executable and symlinks the runner into `~/bin`, which `~/.bashrc` puts on
PATH.

```bash
scp ~/Desktop/MyProjects/mle/ckad/kubedrill/scripts/ckad-reset.sh bernado@quantum:~/bin/ckad-reset
scp -r ~/Desktop/MyProjects/mle/ckad/kubedrill/blocks bernado@quantum:~/blocks
ssh bernado@quantum 'mkdir -p ~/bin; chmod +x ~/bin/ckad-reset ~/blocks/qb; ln -sf ~/blocks/qb ~/bin/qb'
```

Verify on the node:

```bash
which ckad-reset qb        # both under ~/bin
qb list net                # networking ids
qb task ckad-net-002       # a task sheet
```

If `which` prints nothing, add `export PATH="$HOME/bin:$PATH"` to
`~/.bashrc` and open a new shell.

Repeat the `scp -r blocks` line whenever questions change. `scp -r` into an
existing `~/blocks` copies the tree inside it as `~/blocks/blocks`, so when
re-copying either remove the old folder first or copy the contents:

```bash
ssh bernado@quantum 'rm -rf ~/blocks'
scp -r ~/Desktop/MyProjects/mle/ckad/kubedrill/blocks bernado@quantum:~/blocks
ssh bernado@quantum 'chmod +x ~/blocks/qb; ln -sf ~/blocks/qb ~/bin/qb'
```

The symlink is recreated because `rm -rf ~/blocks` removed its target.

## 4. The `qb` runner

`qb` resolves its own location with `readlink -f`, so it works through the
`~/bin/qb` symlink and finds the question folders next to the real file in
`~/blocks/`.

| Command | Does | When |
|---|---|---|
| `qb list [filter]` | Lists ids under `~/blocks/`, filtered by substring: `qb list net`, `qb list 00` | Finding the next id |
| `qb task <id>` | Prints `task.txt` | Before the timer, to read the task exam-style |
| `qb setup <id>` | Runs `setup.sh` | Untimed. Safe to run twice; if a namespace is still terminating from a reset, wait and run again |
| `qb check <id>` | Runs `checks.sh` with stderr merged into stdout | After `done <time>`. Paste the whole output into the chat |
| `qb path <id>` | Prints `~/blocks/<id>` | To read or edit a block on the node while debugging it |

`qb` has no idea what passes. Grading is done on the pasted output against
the question's `passCriteria`, by the grader in the chat and by you in the
app's Check step.

## 5. `ckad-reset`

Installed as `~/bin/ckad-reset` from `scripts/ckad-reset.sh`. Run it before
a drill if the last one left state, and at the end of every set. It does, in
order:

1. **Archive answers.** If `/opt/course/*/` holds any file, copy the tree to
   `~/k8s-prep/ckad/drills/<YYYY-MM-DD_HHMM>/` and drop empty folders.
   Nothing you wrote during a drill is lost.
2. **Delete drill state.** `kubectl delete ns -l ckad=practice` and
   `kubectl delete crd,clusterrole,clusterrolebinding,pv -l ckad=practice`,
   both without waiting. Then empty every `/opt/course/N/` and remove
   `/tmp/ckad`.
3. **Reset contexts.** Put each of the six contexts back on its own
   namespace (`k8s` → `default`, `k8s-net` → `net`, and so on) and switch to
   `k8s`. This undoes any `set-context --namespace` done during a task.

Namespace deletion is asynchronous. A `qb setup` run straight after a reset
can fail with "namespace is being terminated"; wait a few seconds and run it
again. Objects made by hand without the `ckad=practice` label survive a
reset and must be deleted manually.

The topic namespaces (`config-sec`, `app-build`, `app-deploy`, `net`,
`observe`) are never labelled and never deleted. Setups create their own
namespaces (for example `mercury`) and must never touch the topic ones.

## 6. One drill, end to end

```bash
# node
ckad-reset
qb task ckad-net-002               # read it
qb setup ckad-net-002              # starting state, untimed
# app: start the timer. Solve with k, Tab, $do/$now, vim, kubernetes.io docs.
# say: done 6:40
qb check ckad-net-002              # paste the output into the chat
# chat grades on that output; app Check step: tick pass/fail per requirement
# app Log step: minutes, score, notes; tick "check block ran correctly" if it did
# node, if the drill is over:
ckad-reset
```

## 7. After a drill: keep the bank honest

- **A check misbehaved** (wrong field, flaky grep, missing `-n`): fix it in
  the question JSON, never by editing `~/blocks/<id>/checks.sh` on the node.
  Then `npm run validate`, `npm run blocks`, re-copy `blocks/` (section 3).
  Untick "verified on cluster" for that question in the app until the fixed
  check has run clean.
- **A new task drilled in the chat** becomes a question with
  `/add-question`, which writes the JSON from the transcript and runs the
  validator. Then export and re-copy.
- **Attempts**: export from the Questions page and commit the file under
  `data/attempts/<person>.json`. The drill-log line goes to
  `~/k8s-prep/logs/drill-log.md` on the node.
- **YAML in a solution step** goes in a fenced block inside `explain`, with
  the file path after the language so the app titles the panel with it:
  ` ```yaml /opt/course/3/deny.yaml ` … ` ``` `. Prose around it may use the
  requirement markup; names from `names` become click-to-copy chips. Add
  `docs: [{title, url}]` on the step with the exact kubernetes.io section
  the YAML was copied from.
- **A concept you had to be taught** becomes a primer, `data/primers/<slug>.md`
  for a Kubernetes idea (the slug listed in the question's `concepts`) or
  `data/primers/linux/<slug>.md` for a shell skill. Format: `# Title`, one
  summary sentence, then `## In plain words`, `## See it on your cluster`,
  `## Where it bites`. The validator parses every primer and reports which
  concept slugs still have none.
- **Mistakes you made**: add each one to the question's `commonMistakes` as
  `{ "id": "<slug>", "kind": "<kind>", "text": "...", "fix": "..." }` and
  list the ids under `mistakes` in the attempt. Kinds and their rules live in
  `src/lib/mistakes.ts`. The app's Mistakes tab groups every trap by kind,
  and the Log step's "traps you hit" checklist writes the ids for you when
  the attempt is logged in the browser. The validator rejects an attempt
  whose `mistakes` name an id the question does not have.
- **Original content only.** Nothing from Killer.sh or the real exam is
  reproduced.

## 8. Where things are

| Path | Machine | What |
|---|---|---|
| `data/questions/**.json` | laptop | Source of truth |
| `scripts/export-blocks.ts` | laptop | Generates `blocks/` and `qb` |
| `scripts/ckad-reset.sh` | laptop | Source of `ckad-reset` |
| `blocks/` | laptop, gitignored | Export output, copied to the node |
| `~/blocks/` | node | The copy `qb` runs from |
| `~/bin/qb` → `~/blocks/qb` | node | Runner on PATH |
| `~/bin/ckad-reset` | node | Reset script on PATH |
| `/opt/course/1` … `/opt/course/20` | node | Exam-style answer paths, emptied by reset |
| `~/k8s-prep/ckad/drills/<stamp>/` | node | Archived answers from each reset |
| `~/k8s-prep/logs/drill-log.md` | node | One line per attempt |
