# Continue: Procedural hair cards in Three.js

Restart-safe prompt. Every run continues from recorded state; never start over.

## Start of session

1. `pwd` (repository root), `git status`, `git log --oneline -10`: keep existing work.
2. Read `.plan/hair-cards/HARNESS.md`. Do not repeat anything it lists.
3. Read `.plan/hair-cards/STATUS.md` and run `python3 .plan/hair-cards/tools/plan_tool.py next`.
4. Open only the active module's `SCOPE.md`, `DESIGN.md` and `TASKS.md`. Read MASTER_PLAN.md or
   DECISIONS.md only when the task needs them.

If the spec has an `execution` block, do not implement here: follow "Asynchronous" below.

## Project invariants

- `src/hair` imports only from `three`, `three/addons/*` and its own files. Never from `@/`.
- `index.html` and `src/main.js` stay untouched. The hair page is `hair.html`.
- Styles are data: a preset is flat parameters plus a list of layers. No code branches on a style name.
- Same config and seed give the same hair. Changing one slider must not reshuffle the roots.
- No other style is tuned before the textured ponytail passes its gate (05a).
- Hair is drawn with alpha test and alphaToCoverage. Never `transparent: true`.
- Commit only when the user asks. Pushing `main` deploys the public site.
- Goal set by the user (2026-12-22): keep going until every task is finished. "One module per session" below is
  therefore a restart point, not a stop: after closing a module, take the next one.

Every `verify` that says `shot` uses this function (a function, because zsh does not split a variable):

```sh
shot() { node .plan/hair-cards/tools/shot.mjs "$@"; }; OUT=$(mktemp -d)
```

A verify that names §V features (V1a, ...) means: look at the PNG next to the video frame and check each named
feature in [BRIEF.md](BRIEF.md) by itself. "Looks similar" is not a pass.

## Loop

One task at a time, in the order `next` gives:

1. Do the task inside the module's write set, following DESIGN.md.
2. Run the task's `verify` check. Fix until it passes.
3. Record a one-line status (no report, no log file):
   `python3 .plan/hair-cards/tools/plan_tool.py complete-task <task-id> --reason '<what changed; check result>'`
4. Commit by explicit path (never `git add -A`) with a short subject.

When every task of a stage is closed: `complete-stage <module> <stage> --reason '<one line>'`.

Something failed, errored, did not work, or turned out to be the wrong approach? Add it to HARNESS.md
before trying something else:
`python3 .plan/hair-cards/tools/plan_tool.py harness <id> --what '<what and the error>' --instead '<what works>'`.
Truly blocked: `block <module> --reason '<cause>' --unblock '<condition>'`, then continue with other
legal work.

**One module per session.** When the module is DONE or BLOCKED, stop. The next session starts from
recorded state, not from memory.

## Rules

- The master document wins over the plan; record a disagreement in DECISIONS.md and fix the spec.
- A task is done because its check passed, not because code exists.
- Never weaken an acceptance criterion to pass it; change it only with a DECISIONS entry.
- Spec edits: append tasks, never reorder or delete recorded ones; then `render` and `validate`.

## Asynchronous

When the spec has an `execution` block, this session is the orchestrator:

1. Read `.plan/hair-cards/ORCHESTRATION.md`; run `tmux list-sessions`.
2. `python3 .plan/hair-cards/tools/plan_tool.py validate`, then `python3 .plan/hair-cards/tools/orchestrate.py up`
   (reuse an existing supervisor; never start a second one).
3. Check now and then with `orchestrate.py status` and `plan_tool.py queue`. For a BLOCKED module, read
   HARNESS.md and the newest logs in `tools/_runs/`, fix the cause or ask the user, then `unblock`.
4. Commit by explicit path at wave gates. Stop with `orchestrate.py down`. Never touch tmux sessions
   this plan did not create.
