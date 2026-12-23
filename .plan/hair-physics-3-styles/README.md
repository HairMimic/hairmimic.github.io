# The full set of women's and men's styles

The hair generator has five styles; this plan brings it to sixteen, eight women's and eight men's, that look like real hairstyles, move
like them and have a fitting hand gesture. A style stays data: the generator only learns a parting at an angle, combing, root lift, a
fade, springy curls and a bun.

Plan version 2026-12-23.1, from `docs/hair-physics/PLAN-3-STYLES.md`. 6 modules, 26
requirements, 44 tasks, 6 waves. Stages per module: A Design, B Build, C Integrate.

## Files

| file | kind | read when |
|---|---|---|
| [CONTINUE.md](CONTINUE.md) | authored | start of every session |
| [HARNESS.md](HARNESS.md) | append-only | before every task |
| [STATUS.md](STATUS.md) | generated | start of every session |
| [MASTER_PLAN.md](MASTER_PLAN.md) | authored | first session, or when scope is unclear |
| [DECISIONS.md](DECISIONS.md) | authored | before changing scope or design |
| [REQUIREMENTS.md](REQUIREMENTS.md), [EXECUTION_GRAPH.md](EXECUTION_GRAPH.md) | generated | planning reviews only |
| `<id>-<slug>/SCOPE.md`, `DESIGN.md` | authored | working on that module |
| `<id>-<slug>/TASKS.md` | generated | working on that module |

Asynchronous plans (spec has an `execution` block) also have `ORCHESTRATION.md`, `WORKER_PROMPT.md`
and `QUEUE.md`.

## Tool

```sh
python3 .plan/hair-physics-3-styles/tools/plan_tool.py next                      # what to do now
python3 .plan/hair-physics-3-styles/tools/plan_tool.py complete-task <id> --reason '<one-line status>'
python3 .plan/hair-physics-3-styles/tools/plan_tool.py complete-stage <module> <stage> --reason '<one-line status>'
python3 .plan/hair-physics-3-styles/tools/plan_tool.py block <module> --reason '<cause>' --unblock '<condition>'
python3 .plan/hair-physics-3-styles/tools/plan_tool.py harness <id> --what '<what failed>' --instead '<what works>'
python3 .plan/hair-physics-3-styles/tools/plan_tool.py render | validate
```

`tools/plan-spec.json` is the structure (edit it, then `render`); `tools/plan-state.json` is progress
(change it only through the tool). Generated files are never edited by hand.
