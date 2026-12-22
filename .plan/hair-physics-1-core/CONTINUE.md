# Continue: Hair physics core

Restart-safe prompt. Every run continues from recorded state; never start over.

## Start of session

1. `pwd` (repository root), `git status`, `git log --oneline -10`: keep existing work.
2. Read `.plan/hair-physics-1-core/HARNESS.md`. Do not repeat anything it lists.
3. Read `.plan/hair-physics-1-core/STATUS.md` and run `python3 .plan/hair-physics-1-core/tools/plan_tool.py next`.
4. Open only the active module's `SCOPE.md`, `DESIGN.md` and `TASKS.md`. Read MASTER_PLAN.md or
   DECISIONS.md only when the task needs them.

If the spec has an `execution` block, do not implement here: follow "Asynchronous" below.

## Project invariants

- Do not commit or push. The user asks when it is time; pushing `main` deploys the public site.
- `src/hair` imports only `three`, `three/addons/*` and its own files. Missing engine names go into `src/three.module.js`.
- `index.html` and `src/main.js` stay untouched. No new npm dependency. No code branches on a style name.
- `src/hair/solver.js` has no imports. Our own code allocates nothing per frame while the hair moves.
- With `physics=0` every style looks exactly as before: extra card rows and draping happen only with physics on.
- DESIGN.md says [new] = has not run yet: try it small first, and correct DESIGN.md if reality differs.
- Look at every filmstrip. A passing number is no proof that hair looks right.
- A limit of DESIGN.md section 11 that cannot be met is reported to the user with its measured value, never loosened silently.
- Read `.plan/hair-cards/HARNESS.md` too; do not open docs/papers, reference/PhysX or the module folders of `.plan/hair-cards`.

Every `verify` that says `shot` uses this function, from the repository root (a function, because zsh does not split a variable):

```sh
shot() { node .plan/hair-cards/tools/shot.mjs "$@" < /dev/null; }
```

Run independent shots at the same time, 3 to 4 at once. Run anything that measures time alone.

## Loop

One task at a time, in the order `next` gives:

1. Do the task inside the module's write set, following DESIGN.md.
2. Run the task's `verify` check. Fix until it passes.
3. Record a one-line status (no report, no log file):
   `python3 .plan/hair-physics-1-core/tools/plan_tool.py complete-task <task-id> --reason '<what changed; check result>'`
4. Do not commit. The user asks when it is time.

When every task of a stage is closed: `complete-stage <module> <stage> --reason '<one line>'`.

Something failed, errored, did not work, or turned out to be the wrong approach? Add it to HARNESS.md
before trying something else:
`python3 .plan/hair-physics-1-core/tools/plan_tool.py harness <id> --what '<what and the error>' --instead '<what works>'`.
Truly blocked: `block <module> --reason '<cause>' --unblock '<condition>'`, then continue with other
legal work.

**Keep going.** Goal set by the user: until all tasks in the plan are finished. After a module is DONE, take the next one.
This plan ends with 07a; plans 2 and 3 get their own sessions.

## Rules

- The master document wins over the plan; record a disagreement in DECISIONS.md and fix the spec.
- A task is done because its check passed, not because code exists.
- Never weaken an acceptance criterion to pass it; change it only with a DECISIONS entry.
- Spec edits: append tasks, never reorder or delete recorded ones; then `render` and `validate`.

## Asynchronous

When the spec has an `execution` block, this session is the orchestrator:

1. Read `.plan/hair-physics-1-core/ORCHESTRATION.md`; run `tmux list-sessions`.
2. `python3 .plan/hair-physics-1-core/tools/plan_tool.py validate`, then `python3 .plan/hair-physics-1-core/tools/orchestrate.py up`
   (reuse an existing supervisor; never start a second one).
3. Check now and then with `orchestrate.py status` and `plan_tool.py queue`. For a BLOCKED module, read
   HARNESS.md and the newest logs in `tools/_runs/`, fix the cause or ask the user, then `unblock`.
4. Stop with `orchestrate.py down`. Never touch tmux sessions
   this plan did not create.
