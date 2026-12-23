# Prompts

One fresh session per plan, started in the repository root. Paste a block as it is. Order: 1, 2, 3, 4.

## Plan 1: hair physics core

```text
Use the create-plan skill on docs/hair-physics/PLAN-1-CORE.md with --out .plan/hair-physics-1-core

Create the lean, sequential plan from that master, using the modules it suggests. Then carry it out: follow
.plan/hair-physics-1-core/CONTINUE.md and keep going, module after module, until STATUS.md shows every task done.
Goal set: until all tasks in the plan are finished. Do not stop after planning.

To save tokens, read only:
- docs/hair-physics/PLAN-1-CORE.md and the sections of docs/hair-physics/DESIGN.md it names
- .plan/hair-cards/HARNESS.md (known traps, they all still apply)
- the files in src/hair that a task touches
- docs/hair-physics/spike/*.js when you port that part. It is tested: port it, do not derive it again.
Do not open docs/papers, reference/PhysX or the module folders of .plan/hair-cards. DESIGN.md holds what matters from them.

Rules:
- Do not commit or push unless I ask. Pushing main deploys the public site.
- Where DESIGN.md says [new], it has not run yet: try it small first, and correct DESIGN.md if reality differs.
- Look at every filmstrip you render. A passing number is not proof that hair looks right.
- If a limit in DESIGN.md section 11 cannot be met, tell me the measured value. Do not loosen the limit silently.
```

## Plan 2: the character strokes its hair

```text
Use the create-plan skill on docs/hair-physics/PLAN-2-CHARACTER.md with --out .plan/hair-physics-2-character

Create the lean, sequential plan from that master, using the modules it suggests. Then carry it out: follow
.plan/hair-physics-2-character/CONTINUE.md and keep going, module after module, until STATUS.md shows every task done.
Goal set: until all tasks in the plan are finished. Do not stop after planning.

To save tokens, read only:
- docs/hair-physics/PLAN-2-CHARACTER.md and the sections of docs/hair-physics/DESIGN.md it names
- .plan/hair-cards/HARNESS.md and .plan/hair-physics-1-core/HARNESS.md
- the files in src/hair that a task touches
- docs/hair-physics/spike/make_human.py for the bodies, spike/drive.js for the two hand gestures
Do not open docs/papers, reference/PhysX or the module folders of earlier plans.

The hand on the hair is the most important result of the whole project. Finish one gesture on one body until it looks like
a person doing it, then build the others.

Rules:
- Do not commit or push unless I ask. Pushing main deploys the public site.
- The figures are clothed in every picture and at every moment.
- Look at every filmstrip and answer the four questions in the master for each. Name what is wrong before you fix it.
- If a limit in DESIGN.md section 11 cannot be met, tell me the measured value. Do not loosen the limit silently.
```

## Plan 3: all women's and men's styles

```text
Use the create-plan skill on docs/hair-physics/PLAN-3-STYLES.md with --out .plan/hair-physics-3-styles

Create the lean, sequential plan from that master, using the modules it suggests, one task per style. Then carry it out:
follow .plan/hair-physics-3-styles/CONTINUE.md and keep going, module after module, until STATUS.md shows every task done.
Goal set: until all tasks in the plan are finished. Do not stop after planning.

To save tokens, read only:
- docs/hair-physics/PLAN-3-STYLES.md and the sections of docs/hair-physics/DESIGN.md it names
- src/hair/README.md, src/hair/styles.js, src/hair/guides.js
- the HARNESS.md files of .plan/hair-cards, .plan/hair-physics-1-core and .plan/hair-physics-2-character
Do not open docs/papers, reference/PhysX or the module folders of earlier plans.

Rules:
- Do not commit or push unless I ask. Pushing main deploys the public site.
- Do not copy reference photos into the repository.
- Look at every sheet and filmstrip. If a style does not read as its name at first sight, it is not done.
```

## Plan 4: hair that looks real close up

```text
Use the create-plan skill on docs/hair-physics/PLAN-4-LOOK.md with --out .plan/hair-physics-4-look

Create the lean, sequential plan from that master, using the modules it suggests. Then carry it out: follow
.plan/hair-physics-4-look/CONTINUE.md and keep going, module after module, until STATUS.md shows every task done.
Goal set: until all tasks in the plan are finished. Do not stop after planning. The one exception is the gate in module 5:
if strands stay too slow, stop there, show me the measured times and pictures, and let me decide.

To save tokens, read only:
- docs/hair-physics/PLAN-4-LOOK.md and the sections of docs/hair-physics/DESIGN.md it names, section 15 above all
- docs/hair-physics/spike/look.js when you port that part. It is tested: port it, do not derive it again.
- the files in src/hair that a task touches
- the HARNESS.md files of .plan/hair-cards and .plan/hair-physics-1-core, -2-character and -3-styles
Do not open docs/papers, reference/PhysX, the research reports in the repository root or the module folders of earlier plans.

Rules:
- Do not commit or push unless I ask. Pushing main deploys the public site.
- Keep a copy of src/hair and pictures of all 18 styles from before in the scratchpad, and compare with them after every module.
- Where DESIGN.md says [new], it has not run yet: try it small first, and correct DESIGN.md if reality differs.
- Look at every picture. A passing number is not proof that hair looks right.
- If a limit in DESIGN.md section 11 or 15.6 cannot be met, tell me the measured value. Do not loosen the limit silently.
```

## If a session stops or runs out of context

```text
Read .plan/<plan folder>/CONTINUE.md and carry on from the recorded state until STATUS.md shows every task done. Same rules
as before: docs/hair-physics/PROMPTS.md.
```
