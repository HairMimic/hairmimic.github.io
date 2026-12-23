# Tested reference code

Throwaway experiments that prove the numbers in [../DESIGN.md](../DESIGN.md). Not part of the site; nothing imports them.

| File | What it proves |
|---|---|
| `solver.js` | the whole solver: DESIGN 5.1-5.4, 5.6-5.9, 5.11 |
| `follow.js` | the vertex shader that moves the cards, and its shadow: DESIGN 6. `"gpu":1` compares it with the CPU pixel by pixel |
| `sdf.js` | distance field from a mesh, open meshes included: DESIGN 7 |
| `drive.js` | test bench: strands from the page's real hair, head and hand motion, both gestures, measuring, filmstrips. Skins the cards on the CPU, only to look at them |
| `make_human.py` | a rigged, clothed woman and man from CC0 data: DESIGN 8 |
| `look.js` | how hair is drawn, for plan 4: smooth curves, light through hair, light from a direction, thin strands: DESIGN 15 |

```sh
docs/hair-physics/spike/run.sh '{"style":"long","test":"stroke","drape":2.5}'
docs/hair-physics/spike/run.sh '{"style":"long","test":"stroke","gesture":"comb","view":"quarter","drape":2.5,"shots":[0.7,1.1,1.5,1.9,2.6],"cols":5,"w":320,"h":400}' /tmp/comb.png 1600x400
```

Options: `style` (long, ponytail, wavy-bob, short-curly), `test` (rest, turn, nod, stroke), `gesture` (stroke, comb), `n`
(substeps), `hz`, `spacing`, `drape` (s), `wind` (cm/s), `snap` (stop the head in one frame), `P` (any solver parameter),
`shots` (times), `view`, `zoom`, `cols`, `w`, `h`, `end`, `bottom` (height where the hand stops), `lit` ("normals": corrected
outward direction below the jaw), `debug` (which points still move).

Settings that differ from the defaults: bob `"P":{"bendRoot":12,"bendTip":6,"holdRoot":2.5,"holdTip":1.2}`, short curls
`"spacing":1,"P":{"bendRoot":16,"bendTip":10,"holdRoot":4,"holdTip":3}`.

Pictures in `img/`: palm stroke, combing, nod, both characters loaded in the vendored engine, and the lower hair before and
after correcting its outward direction.

## The look of hair (`look.js`)

```sh
docs/hair-physics/spike/look.sh '{"draw":"smooth","tolerance":14,"light":"new"}' /tmp/look.png
docs/hair-physics/spike/look.sh '{"draw":"strands","factor":2,"light":"new","lamp":"back"}' /tmp/back.png 'body=woman&style=long-waves&rootColor=%23a98654&tipColor=%23e6cfa0'
docs/hair-physics/spike/look.sh '{"count":[6,10,14,20]}'
```

Options: `draw` (cards = as they are, smooth, strands), `light` (old, new), `factor` (points per point), `tolerance` (degrees), `strands`, `width` (cm), `opaque`,
`lamp` (page, back = nearly only the light from behind, low = the same at the height of the camera), `through` and `sheen` (factors on TT and R), `tone` (a tone mapping of three.js by name), `target`, `from`, `zoom`,
`dpr`, `time` (frames to measure; let nothing else run then), `count` (triangles of every style per tolerance, instead of a picture).

Pictures: `look-smooth.jpg` and `look-curls.jpg` (before, after at 20 degrees), `look-back-light.jpg` (old light, new light, `"lamp":"back"`), `look-low-light.jpg` (without TT, with TT,
`"lamp":"low"`), `look-strands.jpg` (cards, strands, old light).
