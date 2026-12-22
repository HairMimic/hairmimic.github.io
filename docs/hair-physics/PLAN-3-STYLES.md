# Plan 3: the full set of women's and men's styles

Master document for `create-plan`. Needs plans 1 and 2. Shared facts: [DESIGN.md](DESIGN.md), sections 1, 4, 9-11, 13.
How styles work: `src/hair/README.md` and `src/hair/styles.js`.

## Purpose

A complete catalogue: eight women's and eight men's styles that look like real hairstyles, move like them, and have a
fitting hand gesture.

## Styles

| Woman | Hair | Gesture | | Man | Hair | Gesture |
|---|---|---|---|---|---|---|
| `long-waves` (exists) | centre part, over the shoulders | stroke | | `buzz` | 0.6 cm all over | stroke |
| `long-straight` | sleek, side part, to the chest | stroke | | `crop` | textured top 4 cm, short sides | rake |
| `long-curls` | springy ringlets | comb | | `side-part` | classic, 6 cm, combed over | rake |
| `lob-bangs` | to the collarbone, curtain fringe | comb | | `quiff` | volume in front, faded sides | rake |
| `wavy-bob` (exists) | jaw length | stroke | | `slick-back` | combed back, undercut | rake |
| `pixie` | short, side-swept front | rake | | `short-curly` (exists) | 3-4 cm coils | stroke |
| `ponytail` (exists) | high, wavy | tail or stroke | | `afro-fade` (exists) | round top, faded sides | stroke |
| `low-bun` | gathered at the nape, loose front strands | stroke | | `curtains` | middle part, 14 cm, to the ears | comb |

## Requirements

| Id | Must | Requirement |
|---|---|---|
| S-01 | yes | **Parting line**: hair falls to both sides of a line on the scalp (side, centre, none), given as an angle and a length, with no bald stripe. |
| S-02 | yes | **Combing direction**: a direction field that styles set as data (back, across, forward), blended over regions. |
| S-03 | yes | **Root lift**: hair rises and curves back over a chosen height, for quiff and volume. |
| S-04 | yes | **Fade**: length and density shrink towards the ears and nape over a chosen height; one setting for all men's fades. |
| S-05 | yes | **Bun**: a growth path that winds hair around a tie. |
| S-06 | yes | Springy curls: stretch along the axis, bounce after a turn (5.6). |
| S-07 | yes | The styles in the table, each as data only: layers, physics values, gesture, default body. |
| S-08 | yes | Style picker grouped into women and men; choosing a style also chooses the default body; every style also works on the other body. |
| S-09 | yes | All checks pass for every style on its default body, within the triangle limits (90,000 long loose, 60,000 others) and a rebuild time of 150 ms without draping. |
| S-10 | yes | One contact sheet of all styles, front quarter and back, and one filmstrip per style of a head turn and its gesture. |
| S-11 | no | `braid` (three strands woven) and `man-bun`. |

## Constraints

- All constraints of plans 1 and 2. A style is data; new code only for S-01 to S-06.
- No scalp may show where a real head would not show it: look from above and behind as well.
- Existing styles may improve but must stay recognisable.

## Suggested modules (sequential)

1. **Tools**: S-01, S-02, S-03, S-04, S-06
2. **Women, loose**: `long-straight`, `long-curls`, `lob-bangs`, polish `long-waves`
3. **Women, short and tied**: `pixie`, `low-bun` with S-05, polish `wavy-bob`, `ponytail`
4. **Men, short**: `buzz`, `crop`, `side-part`, polish `short-curly`, `afro-fade`
5. **Men, longer**: `quiff`, `slick-back`, `curtains`
6. **Finish**: S-08, S-09, S-10, S-11

One task per style. Finish and look at one style before starting the next; the tools from module 1 will need changes after
the first style that uses them.

## How to verify

Per style: a sheet with front, front quarter, side, back and above; a filmstrip of a turn; a filmstrip of its gesture;
`check()` without failures. Judge by eye: does it read as this hairstyle at first sight, is the hairline natural, are there
holes or flat cards, does it move with the right weight (sleek hair heavy, curls springy, short hair hardly at all)?

Search the web for two or three reference photos per style before building it, and write down three features that must be
visible. Do not copy photos into the repository.

## Done when

All sixteen styles are in the picker, pass their checks, and their sheets and filmstrips were reviewed.
