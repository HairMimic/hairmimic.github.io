# 06a DESIGN

## Interfaces, as built

- **URL:** `body` (`bust`, `woman`, `man`; the page reloads when it is changed in the menu) and `hand` (`none`, `auto` or a gesture, and
  with which hand: `stroke,right`, `auto,both`), next to what plan 1 had. All of them are listed in `src/hair/README.md`.
- **Style field** `gesture`, like `cap`: `auto` plays it. No branch on a style's or a body's name anywhere.
- **Buttons:** one per gesture, only where there are arms. A figure idles, looks at the pointer, plays a gesture, waits 2.5 s, and takes
  the other hand the next time (`auto,both`, the default of a figure).
- **`check("character", style)`**: all gestures with both hands on the figure of the page. `check("physics", style)`: the motions, and on
  the bust the gestures with the plain hand. A third argument, an array, collects every value with its limit.

## Filmed at the end [06a.C.P1.T3]

15 cases on the final code in side and front quarter view, 8 moments each, and every gesture up close: the hand from two to four sides,
shoulder, collar and nape also from behind and above. "Through" is `tools/through.js`: pieces of cards per frame, of about 56,000, that
get more than 1 mm into the flesh of the hand.

| case | 1 like a person? | 2 on the hair? | 3 hair moves, falls back? | 4 nothing through hand, sleeve, neck? |
|---|---|---|---|---|
| stroke, long-waves: both figures, both hands | yes: elbow in front, flat relaxed hand, fingers together; head leans in and comes back | yes: palm at the temple, fingertips at the neck, palm on the chest; tips within 0.4 cm of the hair 64 to 77% of the time | yes, up to 12.9 cm; back within 2 s | woman yes (0.1). Man almost (0.3 right, 0.7 left): around 2.3 s some strands cross the last millimetres of the ring finger |
| comb, wavy-bob and long-waves: woman right; wavy-bob: man left | yes: from below and outside, leaves sideways, home in front of the shoulder | fingertips in the hair, palm outside | yes, closes behind the fingers | sleeve and neck yes. Where fingers enter, wide cards cut into them: 1 to 4 on the bob, 9 to 17 on long hair |
| rake, short-curly and afro-fade: woman left; man both | yes: elbow high, hand round the head to the nape, home around the neck | yes: tips within 0.4 cm 87% (curls) and 60% (fade) of the time | curls spring up behind the fingers | yes (0) |
| tail, ponytail: woman left and right, man left and right | yes: elbow out and a little back, hand closed for 0.7 to 0.9 s, thumb along the tail | yes, closed around the tail | the tail follows and swings out | yes from outside (woman 0.1, man 2.5, all inside the closed hand) |
| tuck, long-waves: woman left, man right | yes: flat fingers from the cheek back over the ear | yes, fingertips | the front lock goes back and returns | yes (0) |

Named and fixed in this last round. The first three came from looking at the films, the others from close-ups that an independent review
asked for:

- **The index finger dipped alone** into the gap between hair and shoulder, up to 38 degrees more bent than the middle finger, and the
  hand **snapped open** in 0.2 s.
- **The shirt was wrung into a star** at the front of the shoulder in `tail`: all the roll of the upper arm, up to 190 degrees, sat in one
  joint. Its two bones share it now.
- **A lock sprang off the opening hand** with 302 cm/s (limit 300). Loose ends near a hand go at most 1.6 times as fast as touched hair.
- **Fingertips were 2 cm deep in the hair at the neck**, 37% of the time deeper than 0.8 cm, and hair lay across them. Joints look ahead,
  the fingers on the hair lead, the palm comes to rest before it is used: now 1 to 3%.
- **The hand followed the head by the height of its wrist**, so hair moved out over the fingertips when the head leaned.
- **The painted scalp broke open at the nape** of the fade whenever the head leaned: skin and hair moved apart by up to 1.7 cm.
- **`tail` held the hair for only 0.35 s**, and the man's thumb was bent back by 126 degrees to get out of it.
- **The man's fingertips hovered** 0.6 to 1 cm above short hair in `rake`.

Left as it is:

- Cards are up to 2 cm wide and cannot split around a finger (`comb`, see above).
- `tuck` brings the front lock behind the ear, but it does not stay there; the hair goes back to its style.
- Where the raised shoulder pushes the shirt against the collar it makes a hard-edged fold of about 1 cm. The shirt stays closed.
- `long-waves` has a few loose hairs beside the man's left cheek, and `wavy-bob` hangs in the face of both. Styles are plan 3.

## Timing and the bust [06a.C.P1.T1, 06a.C.P1.T2]

`check("speed")`, alone on the machine, worst of the last runs, p95 in ms: limits 7 / 12 / 13.

| | high, 1x | low, 4x slower | minimal, 6x slower |
|---|---|---|---|
| bust | 5.5 | 10.0 | 10.0 |
| woman | 6.2 | 11.4 | 11.6 |
| man | 6.4 | 11.4 | 11.6 |

Long hair gets at most 5600 strand points, 5% fewer on a figure, to stay within these limits.

- **Bust, old code against new:** `tools/still.js`, all presets at rest and in a nod with wind, with physics and without: byte for byte the
  same. The task asked for `compare.mjs`, 60 of 60 pictures; that takes them by the clock, and identical code already differs in 10 of
  them. Neither shows the bust's test hand: it plays the new gestures, on purpose.
- **Built site:** `tools/built.mjs`. The bust loads no figure, each figure only its own file; `check` is empty on the built pages; the
  main page `index.html` is as before.
- **Snap:** 3.4 cm/s of 5 three seconds after the head is snapped by 35 degrees. This value depends on chance: with 1% more strand points
  it was 5.6, because single locks slide off the shoulder at random moments.
