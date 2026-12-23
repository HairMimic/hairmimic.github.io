# Continue: Hair that looks real close up

Restart-safe prompt. Every run continues from recorded state; never start over.

## Start of session

1. `pwd` (repository root), `git status`, `git log --oneline -10`: keep existing work.
2. Read `.plan/hair-physics-4-look/HARNESS.md`. Do not repeat anything it lists.
3. Read `.plan/hair-physics-4-look/STATUS.md` and run `python3 .plan/hair-physics-4-look/tools/plan_tool.py next`.
4. Open only the active module's `SCOPE.md`, `DESIGN.md` and `TASKS.md`. Read MASTER_PLAN.md or
   DECISIONS.md only when the task needs them.

If the spec has an `execution` block, do not implement here: follow "Asynchronous" below.

## Project invariants

- The user said: **do not commit or push**. Pushing `main` deploys the public site. Step 4 of the loop is void.
- The user said: keep going, **module after module**, in one session. The one stop is the gate, 05a: if strands take over 16 ms, show times and pictures
  and wait for the user before 05b.
- Every command starts from the repository root. `cd` into the plan folder moves the session there.
- The page **as it was** is a runnable copy: `$BEFORE`, by default `/private/tmp/claude-501/s/009098997269/scratchpad/before`. `tools/look.py` draws old
  and new with the same camera. If the copy is gone: `git archive 595465a | tar -x -C <folder>`, link `node_modules`, and set `BEFORE`.
- After every module: `checks.py`, `checks.py places`, and close-ups of all 18 styles, old beside new, **opened and looked at**. A passing number is no proof.
- `src/hair/solver.js` is not touched. `system.blocks` keep their places. No code asks for the name of a style. No new dependency.
- A limit of DESIGN 11 or 15.6 that cannot be met: tell the user the measured value. Do not loosen it silently.
- `[new]` in DESIGN 15 has not run yet: try it small, then correct DESIGN if it is different.
- Read only DESIGN 4, 6, 11, 13, 15, the source files a task touches and the HARNESS.md files of the four plans.
- Measure time alone on the machine, old and new in the same minute.

## Loop

One task at a time, in the order `next` gives:

1. Do the task inside the module's write set, following DESIGN.md.
2. Run the task's `verify` check. Fix until it passes.
3. Record a one-line status (no report, no log file):
   `python3 .plan/hair-physics-4-look/tools/plan_tool.py complete-task <task-id> --reason '<what changed; check result>'`
4. Commit by explicit path (never `git add -A`) with a short subject.

When every task of a stage is closed: `complete-stage <module> <stage> --reason '<one line>'`.

Something failed, errored, did not work, or turned out to be the wrong approach? Add it to HARNESS.md
before trying something else:
`python3 .plan/hair-physics-4-look/tools/plan_tool.py harness <id> --what '<what and the error>' --instead '<what works>'`.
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

1. Read `.plan/hair-physics-4-look/ORCHESTRATION.md`; run `tmux list-sessions`.
2. `python3 .plan/hair-physics-4-look/tools/plan_tool.py validate`, then `python3 .plan/hair-physics-4-look/tools/orchestrate.py up`
   (reuse an existing supervisor; never start a second one).
3. Check now and then with `orchestrate.py status` and `plan_tool.py queue`. For a BLOCKED module, read
   HARNESS.md and the newest logs in `tools/_runs/`, fix the cause or ask the user, then `unblock`.
4. Commit by explicit path at wave gates. Stop with `orchestrate.py down`. Never touch tmux sessions
   this plan did not create.
