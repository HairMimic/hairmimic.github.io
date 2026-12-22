# DECISIONS

Superseded and open items are kept, never deleted.

## Decisions

| id | decision | reason |
|---|---|---|
| D-01 | Sequential plan with the seven modules the master suggests; no stage A. | One chain of work, and docs/hair-physics/DESIGN.md already is the design. |
| D-02 | The outward direction below the jaw (DESIGN 6) is corrected on finished blocks right before `occlude()`, only for `fall` layers longer than 18 cm. | Inside `fall()` it would also change growth and waves; without the length limit the bob and the ponytail's wisps would change, which the constraints forbid. |
| D-03 | Extra card rows and draping only with physics on. | "Styles without physics must look exactly as before." |
| D-04 | The flat `stiffness` is not in `PARAMETERS`; layers keep their own `stiffness` (cm, growth). The physics layer fields get other names. | The name is taken in `LAYER_DEFAULTS`; `PARAMETERS` multiplies fields of the same name and must change the guides. |
| D-05 | Head motion, wind and gestures are functions of simulated time. | Page, checks and filmstrips then show the same motion. |
| D-06 | `bind` is computed once per guide sample from the line before `bend()`. | All detail levels, guide lines and draping share it. |

## Open questions

| id | question | blocks | default taken |
|---|---|---|---|
| Q-01 | P-04 asks for one flat factor (`stiffness`), P-15 for a control `hold` as well. | nothing | `hold` becomes a second flat physics factor beside `stiffness` |
| Q-02 | Which key turns pointer dragging into head dragging? | nothing | Shift; OrbitControls only uses it for panning |

## Risks

| id | risk | mitigation (module task) |
|---|---|---|
| K-01 | long-waves does not look like a real hairstyle (face, chin, dark lower hair) | parting line and spike bench before the solver exists (02a.B.P2) |
| K-02 | The ponytail is at 58,938 of 60,000 triangles before extra rows | measure first, save rows where they do not show (04a.B.P1.T2) |
| K-03 | Parts marked [new] behave differently than designed | each one alone, small, after the port matches the spike (03a.B.P1.T1) |
| K-04 | Numbers pass, motion looks wrong | filmstrips opened and named fault by fault (06a.C.P1.T1) |

## During implementation

Append B-01, B-02, ... with module, date and the spec change caused. Failures and dead ends go to
HARNESS.md, not here.

- B-01 (01a, 2026-12-22): the check "within 0.15 cm at 500 points nearer than 5 cm" was ours and too simple. The field jumps
  between inside and outside across the bust's open bottom, where there is no surface, and is coarse on the neck's axis, 2.6 cm
  deep. Checked instead where hair touches: outside the skin up to 2 cm, 99% within 0.13 cm, worst 0.32 cm (crease behind the
  ear); inside or outside is right at every point above y = -8.
- B-02 (02a, 2026-12-22): layers gained `parting` (degrees from the crown towards the forehead) and `hang` (height below which hair
  just hangs), both off by default. A centre parting and hair that falls beside the neck cannot be described without them.
- B-03 (02a, 2026-12-22): `createHeadField()` offers `distance`, the mesh field baked on first use. Hanging layers use it while
  growing, so long hair lies on the shoulders with `physics=0` too; the solver shares the same field (P-01: once per head).
- B-06 (06a, 2026-12-22): the combing hand is held as a person would (palm to the head, little finger in front, fingers slanting
  back), not as in the spike; the stroking hand drifts forward below the jaw. `motion.js` and `hand.js` are new demo files.
- B-07 (07a, 2026-12-22): a second body is declared once, at `createHeadField(head, { torso })`; memory (P-18) is on by default on
  the page and off in the checks; the timing rows are a check part of their own, `check("speed")`, run on request because they
  depend on the machine; no preset uses `spring`, because the stretch limit of DESIGN 11 leaves no room for it.
- B-05 (04a, 2026-12-22): `bind` is a vec2 (particle, how far the hand may push) instead of a vec3 with a second strand, and
  `shade` lost its fourth number. Guide lines and shadows then need no `shade`, and one chunk serves all four materials.
- B-04 (02a, 2026-12-22): long loose layers keep an openness of at least 0.12. Their inside is visible beside the neck and was
  pitch black.
