# Continue: A woman and a man who stroke their own hair

Restart-safe prompt. Every run continues from recorded state; never start over.

## Start of session

1. `pwd` (repository root), `git status`, `git log --oneline -10`: keep existing work.
2. Read `.plan/hair-physics-2-character/HARNESS.md`. Do not repeat anything it lists.
3. Read `.plan/hair-physics-2-character/STATUS.md` and run `python3 .plan/hair-physics-2-character/tools/plan_tool.py next`.
4. Open only the active module's `SCOPE.md`, `DESIGN.md` and `TASKS.md`. Read MASTER_PLAN.md or
   DECISIONS.md only when the task needs them.

If the spec has an `execution` block, do not implement here: follow "Asynchronous" below.

## Project invariants

- Do not commit or push. The user asks when it is time; pushing `main` deploys the public site.
- **The figures are clothed in every picture and at every moment.** Never render, export or debug the skin without its clothing.
- `src/hair` imports only `three`, `three/addons/*` and its own files. `solver.js` has no imports. No new npm dependency.
- `index.html` and `src/main.js` stay untouched. No code branches on a style name or on a body's name; both are data.
- Our own code allocates nothing per frame while the character moves. Skinning stays on the GPU; the solver sees bones.
- The bust page looks and runs as before, and never loads a body.
- Look at every filmstrip and answer the four questions for each. Name what is wrong before fixing it. A passing number is no proof.
  1. Would a person move like that? Elbow, wrist, speed, the head's reaction.
  2. Does the hand lie on the hair, with no gap and without sinking in?
  3. Does hair move with the hand, part around fingers when combing, and fall back?
  4. No hair through fingers, sleeve, neck or shoulder.
- One gesture on one body (stroke, left hand, long-waves, woman) until it is right; only then the others.
- A limit of DESIGN.md section 11 that cannot be met is reported to the user with its measured value, never loosened silently.
- Read `.plan/hair-cards/HARNESS.md` and `.plan/hair-physics-1-core/HARNESS.md` too. Do not open docs/papers, reference/PhysX or the
  module folders of earlier plans.

Every `verify` that says `shot` uses this function, from the repository root (a function, because zsh does not split a variable):

```sh
shot() { node .plan/hair-cards/tools/shot.mjs "$@" < /dev/null; }
```

Run independent shots at the same time, 3 to 4 at once. Run anything that measures time alone. Do not edit `src/` while a shot runs.

## Loop

One task at a time, in the order `next` gives:

1. Do the task inside the module's write set, following DESIGN.md.
2. Run the task's `verify` check. Fix until it passes.
3. Record a one-line status (no report, no log file):
   `python3 .plan/hair-physics-2-character/tools/plan_tool.py complete-task <task-id> --reason '<what changed; check result>'`
4. Do not commit. The user asks when it is time.

When every task of a stage is closed: `complete-stage <module> <stage> --reason '<one line>'`.

Something failed, errored, did not work, or turned out to be the wrong approach? Add it to HARNESS.md
before trying something else:
`python3 .plan/hair-physics-2-character/tools/plan_tool.py harness <id> --what '<what and the error>' --instead '<what works>'`.
Truly blocked: `block <module> --reason '<cause>' --unblock '<condition>'`, then continue with other
legal work.

**Keep going.** Goal set by the user: until all tasks in the plan are finished and the character strokes its hair. After a module is
DONE, take the next one. Plan 3 gets its own session.

## Rules

- The master document wins over the plan; record a disagreement in DECISIONS.md and fix the spec.
- A task is done because its check passed, not because code exists.
- Never weaken an acceptance criterion to pass it; change it only with a DECISIONS entry.
- Spec edits: append tasks, never reorder or delete recorded ones; then `render` and `validate`.

## Asynchronous

When the spec has an `execution` block, this session is the orchestrator:

1. Read `.plan/hair-physics-2-character/ORCHESTRATION.md`; run `tmux list-sessions`.
2. `python3 .plan/hair-physics-2-character/tools/plan_tool.py validate`, then `python3 .plan/hair-physics-2-character/tools/orchestrate.py up`
   (reuse an existing supervisor; never start a second one).
3. Check now and then with `orchestrate.py status` and `plan_tool.py queue`. For a BLOCKED module, read
   HARNESS.md and the newest logs in `tools/_runs/`, fix the cause or ask the user, then `unblock`.
4. Stop with `orchestrate.py down`. Never touch tmux sessions
   this plan did not create.
