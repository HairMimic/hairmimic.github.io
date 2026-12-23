# DECISIONS

Superseded and open items are kept, never deleted.

## Decisions

| id | decision | reason |
|---|---|---|
| D-01 | Sequential, the master's six modules. Only 05a has a design stage. | The rest is designed in DESIGN.md and the modules' DESIGN.md; the way of the hand has to be measured on the real arm first. |
| D-02 | The touch surface becomes a distance field around the hair instead of heights seen from the side. | `rake` runs over the top of the head, and hair in front of the shoulder has to be touched from the front. |
| D-03 | The direction of fingers and palm changes along the way of a gesture. | A fixed hand bends the wrist by up to 108 degrees (MASTER_PLAN, facts). |
| D-04 | A body stands so that hair space at rest equals world space. | Cameras, lights, head motions and film tools of the bust keep working. |
| D-05 | Choosing another body reloads the page with `body=` in the URL. | Head field, scalp, roots and hair system all belong to one head; nothing of the other body stays in memory. |
| D-06 | The palm is a rigid plate and every finger joint has one angle. | That is how a hand works; joints laid one by one on the surface change the hand's shape. |
| D-07 | Approach and return are blended in joint angles from the hanging arm. | A hand moved along a straight line pulls the elbow through impossible places; angles give arcs. |

## Open questions

| id | question | blocks | default taken |
|---|---|---|---|
| Q-01 | Which body does the page open with? | nothing | the bust, "stays as the reference"; `body=woman` and `man` by URL and menu |
| Q-02 | `ponytail` needs a fitting gesture (C-11, must), but `tail` is optional (C-15). | nothing | build `tail` in 06a; if it fails, `ponytail` strokes the tied hair on the head |

## Risks

| id | risk | mitigation (module task) |
|---|---|---|
| K-01 | The arm looks like a machine | angles measured before anything is built (05a.A.P1.T1), one gesture first (05a.B.P1) |
| K-02 | Armpit or sleeve collapse when the arm rises | poses tested on the assets at once (01a.C.P1.T1) and with the reach (04a.C.P1.T1) |
| K-03 | Trunk field and capsules cost too much time | measured when the colliders are done, not at the end (03a.C.P1.T1) |
| K-04 | Numbers pass, the hand floats or sinks in | close-ups and the gap of every pad printed (05a.B.P1.T2) |
| K-05 | Hair caught between hand and shoulder is flung away | way ends or lifts there; measured (05a.C.P1.T1) |

## During implementation

Append B-01, B-02, ... with module, date and the spec change caused. Failures and dead ends go to
HARNESS.md, not here.

- B-01 (01a, 2026-12-22): the files carry 59 bones, not 163: face, tongue, breast and leg bones hand their weights to the bone above, the
  upper spine is one bone (chest = `spine02`), because nothing moves them separately and a vertex has only four places for bones. No UVs
  (no textures). Plain eyeballs from the same source are in: without them the sockets are hollow.
- B-02 (02a, 2026-12-22): `createCharacter(object, measures, bones)` takes any skinned figure; `BODIES` holds the measures of the two
  files, `BONES` the names of their bones by role. Loading (`loadCharacter`) is a thin layer above it.
- B-03 (03a, 2026-12-22): a hairstyle gets at most 5600 strand points (`MOST_POINTS`), 5% fewer on a figure (`FOR_TORSO`), because the
  larger head of the man grows more hair than the time allows. Friction on the shirt is its own setting (`muCloth` 0.06).
- B-04 (04a, 05a, 2026-12-22): `arm.js` and `touch.js` are files of their own: reach and touch surface have nothing to do with loading a
  figure, and the bust's hand uses parts of both.
- B-05 (05a, 06a, 2026-12-22): keys of a gesture also say which part of the hand touches (`by`), how far the heel stands off (`off`) and how
  much it looks for the lock in front of the shoulder (`lock`); gestures also have `into`, `whole`, `light`, `grip`, `come`, `home`.
- B-06 (06a, 2026-12-23): the drivers `side` and `flat` became `sides`, a direction for every bone of the hand: a closed hand has no common one.
- B-07 (06a, 2026-12-23): what all bones of a hand push a segment in one step is limited to the speed at which touched hair may leave a hand,
  and the untouched rest of such a strand to 1.6 times that.
- B-08 (06a, 2026-12-23): gestures are checked on figures in the part "character", on the bust in "physics". Limits of its own, not from
  DESIGN 11: hair at most 300 cm/s, hand in body 0.3 cm, hair caught 0.1 s, wrist off its place 0.5 cm, thumb in another finger 0.5 cm,
  neighbouring fingers 30 degrees apart, bones of the arm 500 degrees/s, skin with hair on it against the head 0.03 cm.
- B-09 (06a, 2026-12-23): the page still opens with the bust and nothing of it changes; a figure starts textured, looking at the pointer and
  with the gesture of its style, taking turns with both hands.
- B-10 (06a, 2026-12-23): skin inside the hairline is bound to the skull when a figure is loaded, not in the two files: so it also holds for
  other people's figures.
- B-11 (06a, 2026-12-23): 06a.C.P1.T2 is proved with `tools/still.js` instead of `compare.mjs`, which cannot tell a change from its own noise.

None of these changed the spec.
