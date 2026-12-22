# 06a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`buildCards` makes one geometry; each rebuild allocates new arrays.

## Interfaces

`stats.lodTriangles` is `[hero, mid, far]`; `stats.ms` is the duration of the last `generateHair`.

Budget command:

```sh
shot 'hair.html?ui=0' --timeout 60000 --eval '(() => { const out = {}; for (const style of ["ponytail", "short-curly", "afro-fade", "wavy-bob"]) { const ms = []; let s; for (let i = 0; i < 11; i++) { s = __hair.generateHair({ style }); ms.push(s.ms) } out[style] = { ms: Math.round(ms.slice(1).sort((a, b) => a - b)[5]), triangles: s.lodTriangles[0] } } return JSON.stringify(out) })()'
```

Idle-heap command (MB over 300 frames):

```sh
shot 'hair.html?style=ponytail&mode=textured&ui=0' --eval '(async () => { const frames = n => new Promise(r => { const f = () => (n-- ? requestAnimationFrame(f) : r()); f() }); await frames(60); const a = performance.memory.usedJSHeapSize; await frames(300); return (performance.memory.usedJSHeapSize - a) / 1e6 })()'
```

Results on the development machine (Apple M3 Pro, Chrome 159), median of ten warm rebuilds with all three levels:

| preset | rebuild (ms) | hero / mid / far triangles |
|---|---|---|
| ponytail | 43 | 58532 / 17k / 4104 |
| short-curly | 33 | 53288 / 24k / 7098 |
| afro-fade | 42 | 57960 / 25k / 9006 |
| wavy-bob | 59 | 59712 / 20k / 5252 |

The first build after loading takes about twice as long (cold code, candidate roots). The page's own frame code allocates
nothing; three.js itself allocates about 13 KB per frame while it switches between the head, hair and cap materials, and
3 KB with the hair hidden.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/cards.js` | `keep`, `widthScale`, growable reused arrays | R27, R30 |
| `src/hair/index.js` | three geometries under one LOD | R30 |
| `src/hair/guides.js`, `src/hair/roots.js` | reuse, faster clump search if profiling says so | R22 |

## Approach

1. Mid and far keep 45% and 20% of the cards, make them wider, and use a larger turning tolerance.
2. `THREE.LOD` holds the three meshes; three switches them by distance and culls them itself.
3. Arrays grow by doubling and stay; `setDrawRange` limits what is drawn. A new BufferAttribute is made only when an array
   has grown.
4. Profile before optimising: measure roots, guides and cards separately.

Rejected: impostors (§A6 offers simplified cards as the alternative); workers (150 ms is reachable without).

## Likely blockers

- A preset misses 150 ms: the usual cause is per-sample object allocation or a quadratic clump search.
