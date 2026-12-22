// Strands: the few hairs that are simulated. One runs through the centre of every clump, and all cards of the clump ride
// on it.
import { MathUtils } from "three"

const SHORTEST = 2.5 // cm; stubble and very short hair do not move visibly
const MIN_POINTS = 4
const MAX_POINTS = 26
const MAX_STRANDS = 420 // of one hairstyle; if there are more clumps, neighbours share a strand

/** Whether a layer hangs free and is long enough to move. Tied hair is held at both ends. */
export const isSimulated = ({ path, length }) => (path === "fall" || path === "tail") && length > SHORTEST

/** Whether it is so long that it has to come to rest on neck, shoulders or back first. */
export const isDraped = (layer) => isSimulated(layer) && layer.length > 18

/**
 * Creates the strands of a hairstyle. `coarse` widens the spacing that the layers ask for (1 = as they say).
 *
 * Returns a list of { points, shape, hold, spring, thick, block, first }: `points` holds x, y, z per point, evenly spaced from
 * the root to the tip; the next four are what the solver needs to know about this hair; `block` and `first` tell which guide
 * it follows, by the index of that guide's first point.
 *
 * Every block gets `bind`: for each guide point, its place on the strand it rides on. Particles are counted through all
 * strands, so 7.25 lies a quarter of the way from particle 7 to 8. Points of layers that are not simulated get -1.
 */
export function createStrands(blocks, coarse = 1) {
	const strands = []
	let particles = 0
	const clumps = blocks.reduce((sum, { layer, clump }) => sum + (isSimulated(layer) ? clump.filter((c, g) => c === g).length : 0), 0)
	for (const block of blocks) {
		const { layer, count, samples, line } = block
		block.bind = new Float32Array(count * samples).fill(-1)
		if (!isSimulated(layer)) continue
		const clump = clumps > MAX_STRANDS ? fewerClumps(block, MAX_STRANDS / clumps) : block.clump
		const first = new Map() // centre guide -> [its points, number of the first particle]
		for (let g = 0; g < count; g++) {
			if (clump[g] !== g) continue
			const points = resample(line.subarray(g * samples * 3, (g + 1) * samples * 3), layer.spacing * coarse)
			first.set(g, [points, particles])
			strands.push({ points, shape: layer.shape, hold: layer.hold, spring: layer.spring, thick: layer.thick, block, first: g * samples })
			particles += points.length / 3
		}
		for (let g = 0; g < count; g++) {
			const [points, start] = first.get(clump[g])
			bindGuide(line, g * samples, samples, points, start, block.bind)
		}
	}
	return strands
}

/**
 * Per guide the centre it rides on, when only a share of all clumps gets a strand: the nearest one, a third of the way down
 * and at the tip. Centres come in random order, so taking the first ones thins them out evenly.
 */
function fewerClumps({ count, samples, clump, line }, share) {
	const all = [...clump.keys()].filter((g) => clump[g] === g)
	const kept = all.slice(0, Math.max(1, Math.floor(all.length * share)))
	const apart = (a, b, j) =>
		(line[(a * samples + j) * 3] - line[(b * samples + j) * 3]) ** 2 +
		(line[(a * samples + j) * 3 + 1] - line[(b * samples + j) * 3 + 1]) ** 2 +
		(line[(a * samples + j) * 3 + 2] - line[(b * samples + j) * 3 + 2]) ** 2
	const rides = new Uint16Array(count)
	for (let g = 0; g < count; g++) {
		let best = Infinity
		for (const centre of kept) {
			const d = Math.max(apart(g, centre, Math.round(samples * 0.35)), apart(g, centre, samples - 1) / 4)
			if (d >= best) continue
			best = d
			rides[g] = centre
		}
	}
	return rides
}

/** The same polyline with evenly spaced points, about `spacing` cm apart. */
function resample(line, spacing) {
	const travelled = [0]
	for (let o = 3; o < line.length; o += 3) travelled.push(travelled.at(-1) + Math.hypot(line[o] - line[o - 3], line[o + 1] - line[o - 2], line[o + 2] - line[o - 1]))
	const length = travelled.at(-1)
	const count = MathUtils.clamp(Math.round(length / spacing) + 1, MIN_POINTS, MAX_POINTS)
	const points = new Float32Array(count * 3)
	for (let i = 0, j = 0; i < count; i++) {
		const at = (i / (count - 1)) * length
		while (j < travelled.length - 2 && travelled[j + 1] < at) j++
		const f = (at - travelled[j]) / (travelled[j + 1] - travelled[j] || 1)
		for (let c = 0; c < 3; c++) points[i * 3 + c] = MathUtils.lerp(line[j * 3 + c], line[j * 3 + 3 + c], f)
	}
	return points
}

/**
 * Ties each point of a guide to the nearest place on its strand. From root to tip that place never moves back, and forward
 * only about as fast as the guide itself: where a strand passes close to itself, a card must not jump across.
 */
function bindGuide(line, from, samples, points, start, bind) {
	const segments = points.length / 3 - 1
	const spacing = Math.hypot(points[3] - points[0], points[4] - points[1], points[5] - points[2]) || 1
	let place = 0
	bind[from] = start
	for (let j = 1; j < samples; j++) {
		const o = (from + j) * 3
		const step = Math.hypot(line[o] - line[o - 3], line[o + 1] - line[o - 2], line[o + 2] - line[o - 1]) / spacing
		const last = Math.min(segments - 1, Math.floor(place + 2 * step + 1))
		let best = Infinity
		let found = place
		for (let i = Math.floor(place); i <= last; i++) {
			const k = i * 3
			const x = points[k + 3] - points[k]
			const y = points[k + 4] - points[k + 1]
			const z = points[k + 5] - points[k + 2]
			const along = ((line[o] - points[k]) * x + (line[o + 1] - points[k + 1]) * y + (line[o + 2] - points[k + 2]) * z) / (x * x + y * y + z * z || 1)
			const t = MathUtils.clamp(along, i < place ? place - i : 0, 0.999)
			const d = (points[k] + x * t - line[o]) ** 2 + (points[k + 1] + y * t - line[o + 1]) ** 2 + (points[k + 2] + z * t - line[o + 2]) ** 2
			if (d >= best) continue
			best = d
			found = i + t
		}
		place = found
		bind[from + j] = start + place
	}
}

/**
 * Moves all guides along with their strands, from the styled to the current pose of a solver, and so makes that pose the
 * style. The same arithmetic as in follow.js. `blocks` are the ones the solver's strands came from.
 */
export function carry(blocks, { position: x, styled: y, rotation: q }) {
	const turn = [0, 0, 0]
	const a = [0, 0, 0]
	const b = [0, 0, 0]
	const rotate = (o, px, py, pz, out) => {
		const [i, j, k, w] = [q[o], q[o + 1], q[o + 2], q[o + 3]]
		const u = 2 * (j * pz - k * py)
		const v = 2 * (k * px - i * pz)
		const t = 2 * (i * py - j * px)
		out[0] = px + w * u + j * t - k * v
		out[1] = py + w * v + k * u - i * t
		out[2] = pz + w * t + i * v - j * u
	}
	for (const { bind, position, normal, facing, line } of blocks) {
		for (let n = 0, o = 0; n < bind.length; n++, o += 3) {
			const i = Math.floor(bind[n])
			const f = bind[n] - i
			const [p, r] = [i * 3, i * 4]
			for (const points of [position, line]) {
				rotate(r, points[o] - y[p], points[o + 1] - y[p + 1], points[o + 2] - y[p + 2], a)
				rotate(r + 4, points[o] - y[p + 3], points[o + 1] - y[p + 4], points[o + 2] - y[p + 5], b)
				for (let c = 0; c < 3; c++) points[o + c] = MathUtils.lerp(a[c] + x[p + c], b[c] + x[p + 3 + c], f)
			}
			for (const direction of facing ? [normal, facing] : [normal]) {
				rotate(r, direction[o], direction[o + 1], direction[o + 2], a)
				rotate(r + 4, direction[o], direction[o + 1], direction[o + 2], b)
				for (let c = 0; c < 3; c++) turn[c] = MathUtils.lerp(a[c], b[c], f)
				const l = Math.hypot(turn[0], turn[1], turn[2]) || 1
				for (let c = 0; c < 3; c++) direction[o + c] = turn[c] / l
			}
		}
	}
}
