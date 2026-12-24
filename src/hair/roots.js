// Where hair grows: seeded, evenly scattered roots inside the hairline.
import { MathUtils, Vector3 } from "three"

const CANDIDATES = 60000 // about ten per root at the highest useful density

/** Repeatable random number in 0..1 for one aspect (`salt`) of one root. Survives changes to every parameter. */
export function hash(id, salt) {
	let h = Math.imul(id ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt + 1, 0xc2b2ae35)
	h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
	h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
	return ((h ^ (h >>> 15)) >>> 0) / 4294967296
}

/**
 * Scatters roots over the scalp region of a head field.
 *
 * mode    "poisson": no two roots closer than the spacing; "jittered": one random root per grid cell
 * density roots per square centimetre
 * region  optional ranges [from, to] that a root must lie in; `to` may be left out:
 *           inside   centimetres inside the hairline
 *           azimuth  degrees from the front, 0 to 180, either side
 *           height   centimetres above the head's centre; blurred a little, so that layers meeting there blend
 *           part     centimetres from the parting line, negative on the right of the head; needs `line`, see partingLine()
 * thin    centimetres inside the hairline over which roots grow sparser towards the edge
 * fade    optional [skin, full]: centimetres above the head's centre between which hair goes from nothing to its full length. Every
 *         root gets its share of that in `full`. Below a share of `least` nothing grows, and from there on more and more; without
 *         `least` hair is as dense as elsewhere almost down to the skin
 *
 * Candidates come in a fixed order for a given seed and carry an `id`, so a root keeps its identity (and with it
 * all of its random values) when density or any other parameter changes.
 */
export function scatterRoots(field, { density, mode = "poisson", seed = 1, region = {}, thin = 0, line = null, fade = null, least = 0 }) {
	if (mode !== "poisson" && mode !== "jittered") throw new Error(`Unknown root distribution "${mode}". Use "poisson" or "jittered".`)
	const pool = candidatesFor(field, seed)
	const poisson = mode === "poisson"
	// Both factors turn "roots per square centimetre" into a spacing; measured on the bundled scalp.
	const spacing = Math.sqrt((poisson ? 0.66 : 1.3) / density)
	const {
		inside: [minInside = 0, maxInside = Infinity] = [],
		azimuth: [minAzimuth = 0, maxAzimuth = 180] = [],
		height: [minHeight = -Infinity, maxHeight = Infinity] = [],
		part,
	} = region
	if (part && !line) throw new Error("A region with `part` needs a layer with a `parting`.")
	const place = new Vector3()

	// Hash grid with cells as wide as the spacing: `first` holds the newest root in a cell, `next` chains the others.
	const { min, size } = pool
	const nx = Math.ceil(size.x / spacing) + 1
	const ny = Math.ceil(size.y / spacing) + 1
	const nz = Math.ceil(size.z / spacing) + 1
	const first = new Int32Array(nx * ny * nz).fill(-1)
	const next = new Int32Array(CANDIDATES)
	const accepted = new Uint32Array(CANDIDATES)
	const share = (y) => (fade ? MathUtils.smoothstep(y - field.center.y, ...fade) : 1)
	let count = 0

	for (let k = 0; k < CANDIDATES; k++) {
		const inside = pool.inside[k]
		const azimuth = pool.azimuth[k]
		if (inside < minInside || inside > maxInside || azimuth < minAzimuth || azimuth > maxAzimuth) continue
		const x = pool.position[k * 3]
		const y = pool.position[k * 3 + 1]
		const z = pool.position[k * 3 + 2]
		const height = y - field.center.y + (hash(k, 50) - 0.5) * 2.6
		if (height < minHeight || height > maxHeight) continue
		if (thin && hash(k, 51) > MathUtils.smoothstep(inside, 0, thin)) continue
		if (fade && hash(k, 52) >= (least ? (share(y) - least) / (1 - least) : share(y) * 12)) continue
		if (part) {
			const off = line.distance(place.set(x, y, z).sub(field.center))
			if (off < (part[0] ?? -Infinity) || off > (part[1] ?? Infinity)) continue
		}
		const cx = Math.floor((x - min.x) / spacing)
		const cy = Math.floor((y - min.y) / spacing)
		const cz = Math.floor((z - min.z) / spacing)
		const cell = cx + nx * (cy + ny * cz)
		if (poisson ? hasNeighbour(x, y, z, cx, cy, cz) : first[cell] >= 0) continue
		next[count] = first[cell]
		first[cell] = count
		accepted[count++] = k
	}

	/** Looks into its own cell first: most candidates come too late and find somebody there. */
	function hasNeighbour(x, y, z, cx, cy, cz) {
		const { position } = pool
		for (let k = 13, looked = 0; looked < 27; looked++, k = (k + 1) % 27) {
			const ix = cx - 1 + (k % 3)
			const iy = cy - 1 + (((k / 3) | 0) % 3)
			const iz = cz - 1 + ((k / 9) | 0)
			if (ix < 0 || iy < 0 || iz < 0 || ix >= nx || iy >= ny || iz >= nz) continue
			for (let n = first[ix + nx * (iy + ny * iz)]; n >= 0; n = next[n]) {
				const o = accepted[n] * 3
				const dx = position[o] - x
				const dy = position[o + 1] - y
				const dz = position[o + 2] - z
				if (dx * dx + dy * dy + dz * dz < spacing * spacing) return true
			}
		}
		return false
	}

	const roots = {
		count,
		spacing,
		position: new Float32Array(count * 3),
		normal: new Float32Array(count * 3),
		inside: new Float32Array(count),
		full: new Float32Array(count),
		id: accepted.slice(0, count),
	}
	const n = new Vector3()
	for (let i = 0; i < count; i++) {
		const k = accepted[i]
		for (let a = 0; a < 3; a++) roots.position[i * 3 + a] = pool.position[k * 3 + a]
		field.normal(pool.position[k * 3] - field.center.x, pool.position[k * 3 + 1] - field.center.y, pool.position[k * 3 + 2] - field.center.z, n).toArray(roots.normal, i * 3)
		roots.inside[i] = pool.inside[k]
		roots.full[i] = share(pool.position[k * 3 + 1])
	}
	return roots
}

const pools = new WeakMap() // field -> { seed, ...candidates }; sliders reuse the same pool

function candidatesFor(field, seed) {
	const cached = pools.get(field)
	if (cached?.seed === seed) return cached

	const { index, attributes } = field.mesh.geometry
	const [a, b, c, p] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]
	const inside = (v) => field.hairline(v.x - field.center.x, v.y - field.center.y, v.z - field.center.z)
	const read = (t) => {
		a.fromBufferAttribute(attributes.position, index.getX(t))
		b.fromBufferAttribute(attributes.position, index.getX(t + 1))
		c.fromBufferAttribute(attributes.position, index.getX(t + 2))
	}

	// Triangles that reach into the scalp region, with running area for area-weighted picking.
	const triangles = []
	const areas = []
	let area = 0
	for (let t = 0; t < index.count; t += 3) {
		read(t)
		if (Math.max(inside(a), inside(b), inside(c)) < 0) continue
		area += p.subVectors(b, a).cross(c.clone().sub(a)).length() / 2
		triangles.push(t)
		areas.push(area)
	}

	const pool = {
		seed,
		position: new Float32Array(CANDIDATES * 3),
		inside: new Float32Array(CANDIDATES),
		azimuth: new Float32Array(CANDIDATES),
		min: new Vector3(Infinity, Infinity, Infinity),
		size: new Vector3(),
	}
	const max = new Vector3(-Infinity, -Infinity, -Infinity)
	const random = MathUtils.seededRandom
	random(seed)
	for (let k = 0; k < CANDIDATES; k++) {
		const target = random() * area
		let lo = 0
		let hi = areas.length - 1
		while (lo < hi) {
			const mid = (lo + hi) >> 1
			areas[mid] < target ? (lo = mid + 1) : (hi = mid)
		}
		read(triangles[lo])
		let u = random()
		let v = random()
		if (u + v > 1) {
			u = 1 - u
			v = 1 - v
		}
		p.copy(a).addScaledVector(b.sub(a), u).addScaledVector(c.sub(a), v)
		p.toArray(pool.position, k * 3)
		pool.min.min(p)
		max.max(p)
		pool.inside[k] = inside(p)
		pool.azimuth[k] = Math.abs(field.azimuth(p.x - field.center.x, p.y - field.center.y, p.z - field.center.z))
	}
	pool.size.subVectors(max, pool.min)
	pools.set(field, pool)
	return pool
}
