// Hair cards: one flat ribbon along every guide, all of them in a single BufferGeometry.
import { BufferAttribute, BufferGeometry, MathUtils, Vector3 } from "three"
import { tileUv } from "./atlas.js"
import { debugColor, isLong } from "./guides.js"
import { hash } from "./roots.js"

const { lerp, smoothstep } = MathUtils
const CORNERS = [0, 1, 2, 2, 1, 3] // two triangles between two cross-sections
const TIED = ["gather", "wrap", "bun"] // paths whose hair is held at both ends

const FINE = 4 // places between two points of a guide at which its curve is measured
const HIDDEN = 0.4 // how much length and turning count deep inside the hair, where cards need fewer cross-sections
// In a bun or a plait cards lie close together. Deep ones show through the gaps of others and have to follow their curve more closely, and a cell full of them
// would be a wall to light, while its surface is as bright as other hair.
const WOUND = { hidden: 0.55, blocks: 0.4 }
const isWound = ({ path, braid }) => path === "bun" || braid > 0

const [p, before, after, strand, outward, across, facing, wanted, next, v] = Array.from({ length: 10 }, () => new Vector3())

/**
 * Gives a geometry room for so many vertices and indices. Arrays that are big enough are kept, so moving a slider does
 * not allocate; when they grow, they get a quarter more than needed. `sizes` maps attribute names to item sizes.
 */
export function reserve(geometry, sizes, vertices, indices) {
	const { index, attributes } = geometry
	if (!index || index.count < indices || attributes.position.count < vertices) {
		const room = index ? 1.25 : 1
		geometry.dispose() // frees the old buffers on the GPU
		for (const name in sizes) geometry.setAttribute(name, new BufferAttribute(new Float32Array(Math.ceil(vertices * room) * sizes[name]), sizes[name]))
		geometry.setIndex(new BufferAttribute(new Uint32Array(Math.ceil(indices * room)), 1))
	}
	for (const name in sizes) geometry.attributes[name].needsUpdate = true
	geometry.index.needsUpdate = true
	geometry.setDrawRange(0, indices)
}

const ATTRIBUTES = { position: 3, normal: 3, strand: 3, shade: 3, seen: 4, core: 3, bind: 2, color: 3, uv: 2, uv1: 2 }

/**
 * Builds the ribbons into `geometry` and returns it. They follow a smooth curve through the points of their guides, and get a cross-section
 * wherever they would leave it. All limits are for hair that can be seen; deep inside there are fewer.
 *
 * error       cm by which a card may leave the curve between two cross-sections
 * tolerance   degrees it may turn or twist between them, give or take a tenth; more where a layer has a larger `kink`
 * spacing     cm between them at most, for hair that is simulated: a card can only bend where it has one
 * keep        share of the cards to build, 0 to 1 (always the same ones for the same hair)
 * widthScale  widens the cards, to make up for the ones left out
 *
 * Attributes next to position and normal:
 *   uv      U = length from root to tip, V = width
 *   uv1     the same point in the card's atlas tile
 *   strand  direction root to tip
 *   shade   openness from see(); brightness of the card, negative when its tile is mirrored; card length in cm
 *   seen    from which sides light gets there, see see()
 *   core    centre of the cross-section
 *   bind    its place on its strand, negative without one; how far a hand may push it, 0 to 1. See follow.js
 *   color   debug colour
 */
export function buildCards(blocks, { error = 0.03, tolerance = 18, spacing = Infinity, keep = 1, widthScale = 1 } = {}, geometry = new BufferGeometry()) {
	const sections = blocks.map((block) => chooseSections(block, error, tolerance, isMoving(block) ? spacing : Infinity, keep))
	const cards = sections.reduce((sum, s) => sum + s.cards, 0)
	const rows = sections.reduce((sum, s) => sum + s.rows.length / 2, 0)
	reserve(geometry, ATTRIBUTES, rows * 2, (rows - cards) * 6)

	const out = { index: geometry.index.array, row: 0, corner: 0 }
	for (const name in ATTRIBUTES) out[name] = geometry.attributes[name].array
	blocks.forEach((block, i) => {
		const { first, rows } = sections[i]
		for (let g = 0; g < block.count; g++) if (first[g + 1] > first[g]) writeCard(out, block, g, rows, first[g], first[g + 1], widthScale)
	})
	geometry.computeBoundingSphere()
	geometry.boundingSphere.radius += reach(blocks) // culling only knows the styled pose
	geometry.userData = { cards, triangles: (rows - cards) * 2 }
	return geometry
}

/** Whether the hair of a block rides on strands. */
const isMoving = ({ bind }) => bind?.[0] >= 0

/** How far moving hair can get from its styled place, in cm. */
export const reach = (blocks) => Math.max(0, ...blocks.filter(isMoving).map(({ layer }) => layer.length))

/** How far a hand may push hair at a distance from its root: not at all where it is held. */
export const pushable = (distance) => smoothstep(distance, 0, 1.5)

/**
 * A place on the smooth curve of guide g, given in points from the root: 2.5 lies half way between the third and the fourth. Also writes the direction
 * in which the curve runs on there. Only for blocks that cards have been built from: measure() prepares the curve.
 */
export function onCurve({ samples, position, curve = position, heading, pace }, g, at, place, direction) {
	const i = Math.min(Math.floor(at), samples - 2)
	const n = g * samples + i
	const o = n * 3
	const t = at - i
	const w = pace[n]
	place.set(
		cubic(curve[o], curve[o + 3], heading[o] * w, heading[o + 3] * w, t),
		cubic(curve[o + 1], curve[o + 4], heading[o + 1] * w, heading[o + 4] * w, t),
		cubic(curve[o + 2], curve[o + 5], heading[o + 2] * w, heading[o + 5] * w, t)
	)
	direction
		.set(
			slope(curve[o], curve[o + 3], heading[o] * w, heading[o + 3] * w, t),
			slope(curve[o + 1], curve[o + 4], heading[o + 1] * w, heading[o + 4] * w, t),
			slope(curve[o + 2], curve[o + 5], heading[o + 2] * w, heading[o + 5] * w, t)
		)
		.normalize()
}

/** The cubic that starts at p in the direction a and ends at q in the direction b, and how steep it is there. */
const cubic = (p, q, a, b, t) => p + t * (a + t * (3 * (q - p) - 2 * a - b + t * (a + b - 2 * (q - p))))
const slope = (p, q, a, b, t) => a + t * (2 * (3 * (q - p) - 2 * a - b) + t * 3 * (a + b - 2 * (q - p)))

/**
 * Prepares the curves of all guides, once for all levels of detail. They are Catmull-Rom curves, paced by the square root of the distance between two points
 * (centripetal): where points lie unevenly, others make loops. `run` = cm from the root, `FINE` times between two points; `seenRun` and `seenTurn` = cm
 * and radians of which hidden hair counts less.
 */
function measure(block) {
	const { count, samples, open, layer, position, curve = position } = block
	const heading = (block.heading = new Float32Array(curve.length))
	const pace = (block.pace = new Float32Array(count * samples))
	for (let n = 0; n < count * samples; n++) {
		const o = n * 3
		const [first, last] = [n % samples === 0, n % samples === samples - 1]
		if (!last) pace[n] = Math.sqrt(Math.hypot(curve[o + 3] - curve[o], curve[o + 4] - curve[o + 1], curve[o + 5] - curve[o + 2])) || 1e-3
		for (let c = o; c < o + 3; c++) {
			const before = first ? 0 : (curve[c] - curve[c - 3]) / pace[n - 1]
			const after = last ? 0 : (curve[c + 3] - curve[c]) / pace[n]
			heading[c] = before + after - (first || last ? 0 : (curve[c + 3] - curve[c - 3]) / (pace[n - 1] + pace[n]))
		}
	}

	const steps = (samples - 1) * FINE
	const [run, seenRun, seenTurn] = [0, 1, 2].map(() => new Float32Array(count * (steps + 1)))
	const twisted = (Math.abs(layer.twist) * Math.PI * 2) / steps
	const hidden = isWound(layer) ? WOUND.hidden : HIDDEN
	for (let g = 0, k = 0; g < count; g++, k++) {
		onCurve(block, g, 0, before, strand)
		for (let j = 1; j <= steps; j++, k++) {
			onCurve(block, g, j / FINE, p, after)
			const step = p.distanceTo(before)
			const counts = open ? lerp(hidden, 1, smoothstep(open[g * samples + Math.round(j / FINE)], 0.4, 0.8)) : 1
			run[k + 1] = run[k] + step
			seenRun[k + 1] = seenRun[k] + step * counts
			seenTurn[k + 1] = seenTurn[k] + (strand.angleTo(after) + twisted) * counts
			before.copy(p)
			strand.copy(after)
		}
	}
	return { steps, run, seenRun, seenTurn }
}

/**
 * Chooses the cross-sections of all cards: `rows` holds two numbers for each, its place on the guide in points from the root and in cm from there,
 * and those of guide g go from first[g] to first[g + 1]. From each one a card runs on until it reaches a limit. An arc leaves the straight
 * line between its ends by an eighth of its length times the radians it turns.
 */
function chooseSections(block, error, tolerance, spacing, keep) {
	const { count, id, layer } = block
	const { steps, run, seenRun, seenTurn } = (block.measured ??= measure(block))
	const most = MathUtils.degToRad(Math.max(tolerance, layer.kink ?? 0))
	const rows = []
	const first = new Uint32Array(count + 1)
	let cards = 0
	for (let g = 0; g < count; g++) {
		first[g] = rows.length / 2
		if (hash(id[g], 40) >= keep) continue
		cards++
		const start = g * (steps + 1)
		rows.push(0, 0)
		let [ranTo, turnedTo, last] = [0, 0, 0] // where the last cross-section is
		for (let k = start; k < start + steps; ) {
			const ran = seenRun[k] - ranTo
			const turned = seenTurn[k] - turnedTo
			const more = seenRun[k + 1] - seenRun[k]
			const turn = seenTurn[k + 1] - seenTurn[k]
			if (ran + more <= spacing && turned + turn <= most && (ran + more) * (turned + turn) <= 8 * error) {
				k++
				continue
			}
			// The first limit is reached on the way to the next place
			const b = ran * turn + turned * more
			const strays = more * turn > 1e-9 ? (Math.sqrt(Math.max(b * b - 4 * more * turn * (ran * turned - 8 * error), 0)) - b) / (2 * more * turn) : 1
			let t = Math.min((spacing - ran) / more, (most - turned) / (turn || 1e-9), strays, 1)
			turnedTo = seenTurn[k] + turn * t
			if (turn > most * 0.2) {
				// A sharp bend may lie anywhere on this short way: look how far the curve has really turned, and how much is still to come
				const counts = more / (run[k + 1] - run[k] || 1)
				let from = Math.max(last - k + start, 0)
				t = Math.min(Math.max(t, from + 0.1), 1)
				onCurve(block, g, last / FINE, p, strand)
				onCurve(block, g, (k - start + t) / FINE, p, after)
				if (strand.angleTo(after) * counts > most)
					for (let i = 0, to = t; i < 4; i++) {
						t = (from + to) / 2
						onCurve(block, g, (k - start + t) / FINE, p, after)
						if (strand.angleTo(after) * counts > most) to = t
						else from = t
					}
				onCurve(block, g, (k - start + 1) / FINE, p, strand)
				turnedTo = seenTurn[k + 1] - strand.angleTo(after) * counts
			}
			last = k - start + t
			rows.push(last / FINE, lerp(run[k], run[k + 1], t))
			ranTo = seenRun[k] + more * t
			if (t === 1) k++
		}
		if (rows[rows.length - 1] > run[start + steps] - 0.01 && rows.length / 2 > first[g] + 1) rows.length -= 2 // the last one just before the tip
		rows.push(steps / FINE, run[start + steps])
	}
	first[count] = rows.length / 2
	return { rows, first, cards }
}

function writeCard(out, block, g, rows, from, to, widthScale) {
	const { layer, samples, normal, facing: flat = normal, id, bind } = block
	const start = g * samples
	const length = rows[to * 2 - 1]
	const between = (array, at, t, target) => target.fromArray(array, at * 3).lerp(next.fromArray(array, at * 3 + 3), t)

	const width = (layer.width * widthScale * lerp(0.75, 1.25, hash(id[g], 41))) / 2
	const roll = (hash(id[g], 42) - 0.5) * 2 * layer.roll
	const [root, middle, tip] = layer.taper
	const tile = layer.tiles[Math.floor(hash(id[g], 44) * layer.tiles.length)]
	const mirrored = hash(id[g], 45) < 0.5
	const lock = block.facing ? lerp(0.75, 1.25, hash(id[block.clump[g]], 46)) : 1 // tells one corkscrew from the next
	const brightness = layer.light * lock * lerp(0.88, 1.12, hash(id[g], 43)) * (mirrored ? -1 : 1)
	const tint = debugColor(block, g)
	const tied = TIED.includes(layer.path)
	let first = true

	for (let r = from; r < to; r++) {
		const travelled = rows[r * 2 + 1]
		const at = start + Math.min(Math.floor(rows[r * 2]), samples - 2)
		const t = rows[r * 2] - at + start
		const u = travelled / (length || 1)
		onCurve(block, g, rows[r * 2], p, strand)
		between(flat, at, t, outward)

		// Width axis: carried along the strand so it never jumps, and pulled to where the card faces outwards. The pull
		// fades where strand and outward direction are parallel and "facing outwards" means nothing.
		wanted.crossVectors(strand, outward)
		if (first) {
			if (wanted.lengthSq() < 0.01) wanted.crossVectors(strand, v.set(0.3, 1, 0.2))
			across.copy(wanted).normalize()
			first = false
		} else {
			across.addScaledVector(strand, -across.dot(strand)).normalize()
			if (wanted.dot(across) < 0) wanted.negate()
			across.addScaledVector(wanted, 2 * wanted.length()).normalize()
		}
		facing.crossVectors(across, strand)

		const angle = roll + layer.twist * u * Math.PI * 2
		const cos = Math.cos(angle)
		const sin = Math.sin(angle)
		const half = width * (u < 0.4 ? lerp(root, middle, smoothstep(u, 0, 0.4)) : lerp(middle, tip, smoothstep(u, 0.4, 1)))
		const row = out.row++
		for (let edge = 0; edge < 2; edge++) {
			const s = edge * 2 - 1
			const k = (row * 2 + edge) * 3
			v.copy(across).multiplyScalar(cos).addScaledVector(facing, sin) // width axis after roll and twist
			before
				.copy(facing)
				.multiplyScalar(cos)
				.addScaledVector(across, -sin)
				.addScaledVector(v, s * layer.round)
			if (flat !== normal) before.addScaledVector(between(normal, at, t, after), 0.8) // the inside of a coil still catches light
			before.normalize().toArray(out.normal, k)
			v.multiplyScalar(s * half)
				.add(p)
				.toArray(out.position, k)
			if (block.light) block.light(v, out.seen, (row * 2 + edge) * 4)
			else out.seen[(row * 2 + edge) * 4 + 3] = 1
			strand.toArray(out.strand, k)
			tint.toArray(out.color, k)
			const m = (row * 2 + edge) * 2
			out.uv[m] = u
			out.uv[m + 1] = edge
			tileUv(tile, u, mirrored ? 1 - edge : edge, out.uv1, m)
			p.toArray(out.core, k)
			out.bind[m] = bind ? lerp(bind[at], bind[at + 1], t) : -1
			out.bind[m + 1] = pushable(tied ? Math.min(travelled, length - travelled) : travelled)
			out.shade[k] = block.open ? lerp(block.open[at], block.open[at + 1], t) : 1
			out.shade[k + 1] = brightness
			out.shade[k + 2] = length
		}
		if (r === to - 1) continue
		const a = row * 2
		for (const k of CORNERS) out.index[out.corner++] = a + k
	}
}

const CELL = 1.2 // cm
const SKY = 1.15 // brightens `open`: half of what a point looks at is always the head, or the hair beside it

// The 14 directions that light is followed from: six sides and eight corners of a cell, as steps on the grid
const WAYS = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z]))).filter((way) => way.filter(Boolean).length % 2)

/**
 * Works out how light gets into the hair. Every block gets
 *
 *   light(point, out, offset)   writes four numbers x, y, z, w for any place in the hair: light from the unit direction l arrives there with the share
 *                               w + dot(xyz, l), held between 0 and 1
 *   open                        per guide point the share that comes from where the hair looks to: 1 on the outside of the hairstyle, towards 0 deep
 *                               inside it; for ambient light, wind and export
 *
 * Hair, head and body fill a coarse grid. Along each direction it is added up cell by cell, which says what stands in the way of the light. Of all
 * directions every cell keeps average and slope, and a place blends those of the eight cells around it: hair side by side gets nearly the same light.
 */
export function see(blocks, field) {
	const min = new Vector3(Infinity, Infinity, Infinity)
	const max = new Vector3(-Infinity, -Infinity, -Infinity)
	for (const { position } of blocks)
		for (let o = 0; o < position.length; o += 3) {
			p.fromArray(position, o)
			min.min(p)
			max.max(p)
		}
	const EDGE = 3 // empty cells on every side, so that no step leads out of the grid and card edges may stick out
	min.subScalar(EDGE * CELL)
	const [nx, ny, nz] = ["x", "y", "z"].map((axis) => Math.ceil((max[axis] - min[axis]) / CELL) + 1 + EDGE)
	const grid = new Float32Array(nx * ny * nz)

	// The eight cells around a point, and how much each of them counts there
	const cells = new Uint32Array(8)
	const shares = new Float32Array(8)
	function find(point) {
		const x = Math.min(Math.max((point.x - min.x) / CELL, 0), nx - 1.001)
		const y = Math.min(Math.max((point.y - min.y) / CELL, 0), ny - 1.001)
		const z = Math.min(Math.max((point.z - min.z) / CELL, 0), nz - 1.001)
		const ix = x | 0
		const iy = y | 0
		const iz = z | 0
		const fx = x - ix
		const fy = y - iy
		const fz = z - iz
		for (let k = 0; k < 8; k++) {
			cells[k] = ix + (k & 1) + nx * (iy + ((k >> 1) & 1) + ny * (iz + (k >> 2)))
			shares[k] = (k & 1 ? fx : 1 - fx) * (k & 2 ? fy : 1 - fy) * (k & 4 ? fz : 1 - fz)
		}
	}

	for (const { layer, samples, position } of blocks) {
		const wide = (isWound(layer) ? WOUND.blocks : 1) * layer.width
		for (let o = 0; o < position.length; o += 3) {
			if ((o / 3) % samples === 0) continue
			find(p.fromArray(position, o))
			const amount = (wide * p.distanceTo(before.fromArray(position, o - 3))) / CELL ** 3
			for (let k = 0; k < 8; k++) grid[cells[k]] += amount * shares[k]
		}
	}
	// Smoothed along every axis: light is only followed on a few lines, and a lump of hair on one of them would make a dark spot
	for (const step of [1, nx, nx * ny]) {
		const last = new Float32Array(step) // what the cells before this one held
		for (let i = 0; i < grid.length - step; i++) {
			const now = grid[i]
			grid[i] = 0.25 * last[i % step] + 0.5 * now + 0.25 * grid[i + step]
			last[i % step] = now
		}
	}
	// Head and body let nothing through. They begin a little below their surface, or hair that lies on them would be dark.
	const inner = [nx, ny, nz].map((n) => n - 2 * EDGE + 2)
	const index = (x, y, z) => x + EDGE - 1 + nx * (y + EDGE - 1 + ny * (z + EDGE - 1))
	for (let z = 0; z < inner[2]; z++)
		for (let y = 0; y < inner[1]; y++)
			for (let x = 0; x < inner[0]; x++)
				if (field.body(min.x + (x + EDGE - 1) * CELL, min.y + (y + EDGE - 1) * CELL, min.z + (z + EDGE - 1) * CELL) < -0.6) grid[index(x, y, z)] = 1e3

	const light = new Float32Array(grid.length * 4)
	for (let i = 3; i < light.length; i += 4) light[i] = 1 // at the edge it comes from everywhere
	for (let z = 0; z < inner[2]; z++) for (let y = 0; y < inner[1]; y++) light.fill(0, index(0, y, z) * 4, index(inner[0], y, z) * 4)
	const sum = new Float32Array(grid.length) // what lies between a cell and the light, the cell itself included
	for (const [dx, dy, dz] of WAYS) {
		const long = Math.hypot(dx, dy, dz)
		const next = dx + nx * (dy + ny * dz) // towards the light, which is where to begin
		const start = next * (long === 1 ? 2 : 1) // hair within 2 cm of a point is its own lock, not a cover
		const part = 1 / WAYS.length
		const [sx, sy, sz] = [dx, dy, dz].map((d) => (3 * d * part) / long)
		for (let c = 0; c < inner[2]; c++)
			for (let b = 0; b < inner[1]; b++) {
				let i = index(dx > 0 ? inner[0] - 1 : 0, dy > 0 ? inner[1] - 1 - b : b, dz > 0 ? inner[2] - 1 - c : c)
				for (let a = 0; a < inner[0]; a++, i += dx > 0 ? -1 : 1) {
					sum[i] = grid[i] * long + sum[i + next]
					const share = Math.exp(-0.1 * sum[i + start])
					light[i * 4] += share * sx
					light[i * 4 + 1] += share * sy
					light[i * 4 + 2] += share * sz
					light[i * 4 + 3] += share * part
				}
			}
	}

	const read = (point, out, offset) => {
		find(point)
		let [x, y, z, w] = [0, 0, 0, 0]
		for (let k = 0; k < 8; k++) {
			const [i, share] = [cells[k] * 4, shares[k]]
			x += light[i] * share
			y += light[i + 1] * share
			z += light[i + 2] * share
			w += light[i + 3] * share
		}
		out[offset] = x
		out[offset + 1] = y
		out[offset + 2] = z
		out[offset + 3] = w
	}
	const here = [0, 0, 0, 0]
	for (const block of blocks) {
		const { position, normal } = block
		const least = isLong(block.layer) ? 0.12 : 0 // some light always reaches the inside of long hair past the neck
		block.light = read
		block.open = new Float32Array(position.length / 3)
		for (let o = 0; o < position.length; o += 3) {
			read(p.fromArray(position, o), here, 0)
			outward.fromArray(normal, o)
			outward.y += 0.4 // most ambient light comes from above
			block.open[o / 3] = least + (1 - least) * MathUtils.clamp((here[3] + outward.normalize().dot(v.fromArray(here))) * SKY, 0, 1)
		}
	}
}
