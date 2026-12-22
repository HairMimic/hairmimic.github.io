# 01a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

- `loadHead` returns the bust (00a). Nothing marks the scalp.
- Measured from the centre (0, 9.5, -4): exactly one surface in every direction over scalp and nape, at 7.4 to
  10.8 cm. The ears give three hits, directions beside the neck two (neck, then shoulder). Straight down there is none: the bust is open below.

## Interfaces

```js
createHeadField(mesh, { center, crown, hairline }) -> {
	mesh, center,
	radius(x, y, z)       // cm from the centre to the surface in that direction; 0 = no surface
	normal(x, y, z, out)  // outward surface normal there
	hairline(x, y, z)     // signed cm along the scalp: > 0 inside the scalp region
	azimuth(x, y, z)      // degrees about the crown axis: 0 front, 180 nape, sign = side
}
scatterRoots(field, { density, mode, seed, region }) -> { count, position, normal, id }
```

Directions need not be normalised. `region` holds optional ranges `{ inside, azimuth, height }`: cm inside the
hairline, degrees from the front, cm above the head's centre. `id` identifies a candidate and stays the same when the density changes.

### Hairline

Polar angle from the crown axis (0, 0.8, -0.6) at which the scalp ends, by azimuth, mirrored left and right. Checked on
the bust from the side and three-quarter view; the same numbers are `HAIRLINE` in `src/hair/head.js`. Steps of 11.25
degrees, because the edge jumps from the sideburn (107) to above the ear (75) within 25 degrees of azimuth.

| azimuth | 0 | 11.25 | 22.5 | 33.75 | 45 | 56.25 | 67.5 | 78.75 | 90 |
|---|---|---|---|---|---|---|---|---|---|
| angle | 87 | 86 | 86 | 90 | 92 | 99 | 105 | 107 | 101 |

| azimuth | 101.25 | 112.5 | 123.75 | 135 | 146.25 | 157.5 | 168.75 | 180 |
|---|---|---|---|---|---|---|---|---|
| angle | 80 | 75 | 77 | 84 | 93 | 102 | 107 | 108 |

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/head.js` | `createHeadField` | R02 |
| `src/hair/roots.js` | `scatterRoots` | R03 |
| `src/hair/check.js` | parts `field` and `roots` | R02, R03 |
| `src/hair/main.js` | root stubs, `roots` parameter | R03 |

## Approach

1. Field: a table of 128 by 256 directions (polar angle and azimuth about the crown axis). For each triangle, test only
   the cells inside its bounding cone and keep the farthest hit. Look up with bilinear interpolation. The pole lies on the
   crown, deep inside the scalp, so the hairline is a plain function of azimuth.
2. Normals from finite differences of the same table.
3. Roots: area-weighted random candidates on scalp triangles in a seeded, fixed order. Poisson accepts a candidate with
   no accepted neighbour within the spacing (hash grid). Jittered accepts the first candidate in each grid cell.

Rejected: a painted mask (an asset per head); a BVH (a dependency); raycasting per lookup (too slow for growth).

## Likely blockers

- None left. The ear needed finer azimuth steps than planned (see Hairline).
