// Signed distance to a triangle mesh: what moving hair collides with.
//
// createHeadField() in head.js stores one surface per direction, which is all that growing hair needs. A chin above a neck
// or a shoulder beside it cannot be described that way; hair would get stuck in pockets that do not exist.

const PAD = 4 // cm that the grid reaches beyond the mesh
const FAR = 9 // cm, the answer outside the grid
const RIM = 1.2 // on squared distances: how much farther than the surface its rim may be and still count as just as near

/**
 * Bakes the distance to a mesh into a grid with cells of `cell` cm and returns the function that reads it:
 *
 *   (x, y, z, out?) => cm to the surface, negative inside; `out` receives the unit direction away from it
 *
 * For loops over many points it also has `probe(points, o, out, direction)`: reads at the point that starts at index `o` of a
 * Float32Array and stores the distance in out[3]; if asked, also the direction in out[0..2] and in out[4] how much the
 * distance changes per cm that way. That is 1 beside a smooth surface, and more where an open surface ends: there the
 * distance jumps from inside to outside, and the way out is shorter than it says. Passing single numbers would create garbage
 * on every call.
 *
 * The mesh may be open, like a bust or a head cut off at the neck: beyond an open edge everything is outside. For a
 * `closed` body open edges are only seams between pieces that meet, like skin and a shirt, with gaps narrower than a cell.
 */
export function meshSdf(geometry, cell = 0.8, closed = false) {
	const { position, index, normal, rim } = readSurface(geometry)
	const min = [Infinity, Infinity, Infinity]
	const max = [-Infinity, -Infinity, -Infinity]
	for (let i = 0; i < position.length; i++) {
		min[i % 3] = Math.min(min[i % 3], position[i])
		max[i % 3] = Math.max(max[i % 3], position[i])
	}
	const [ox, oy, oz] = min.map((v) => v - PAD)
	const size = max.map((v, c) => Math.ceil((v - min[c] + 2 * PAD) / cell) + 1)
	const [nx, ny, nz] = size
	const distance = new Float32Array(nx * ny * nz).fill(Infinity) // squared until the sign is known
	const nearest = new Int32Array(distance.length).fill(-1) // first index of the nearest triangle
	const closest = closestPoint(position, index)

	/** Gives a cell the triangle, if that is nearer than the one it has. */
	function offer(triangle, i, j, k) {
		const at = i + nx * (j + ny * k)
		if (triangle === nearest[at]) return
		const d = closest(triangle, ox + i * cell, oy + j * cell, oz + k * cell)
		if (d >= distance[at]) return
		distance[at] = d
		nearest[at] = triangle
	}

	// Exact in the cells around every triangle ...
	const from = [0, 0, 0]
	const to = [0, 0, 0]
	for (let t = 0; t < index.length; t += 3) {
		for (let c = 0; c < 3; c++) {
			const [a, b, d] = [position[index[t] * 3 + c], position[index[t + 1] * 3 + c], position[index[t + 2] * 3 + c]]
			from[c] = Math.max(0, Math.floor((Math.min(a, b, d) - min[c] + PAD) / cell) - 1)
			to[c] = Math.min(size[c] - 1, Math.ceil((Math.max(a, b, d) - min[c] + PAD) / cell) + 1)
		}
		for (let k = from[2]; k <= to[2]; k++) for (let j = from[1]; j <= to[1]; j++) for (let i = from[0]; i <= to[0]; i++) offer(t, i, j, k)
	}
	// ... from there, the nearest triangle is handed from cell to cell, in all eight diagonal directions, twice.
	for (let sweep = 0; sweep < 16; sweep++) {
		const sx = sweep & 1 ? -1 : 1
		const sy = sweep & 2 ? -1 : 1
		const sz = sweep & 4 ? -1 : 1
		for (let k = sz > 0 ? 1 : nz - 2; k >= 0 && k < nz; k += sz)
			for (let j = sy > 0 ? 1 : ny - 2; j >= 0 && j < ny; j += sy)
				for (let i = sx > 0 ? 1 : nx - 2; i >= 0 && i < nx; i += sx) {
					const at = i + nx * (j + ny * k)
					const [a, b, c] = [nearest[at - sx], nearest[at - sy * nx], nearest[at - sz * nx * ny]]
					if (a >= 0) offer(a, i, j, k)
					if (b >= 0) offer(b, i, j, k)
					if (c >= 0) offer(c, i, j, k)
				}
	}

	// Inside is where the way from the surface runs against its normal. But where the rim of an open surface is just as near,
	// there is nothing to be inside of: from below a bust, the nearest point may be the back of its shell right beside the cut.
	// ponytail: a margin on the rim's distance, tested on the bust cut at five heights; it gives up the insides within 2 cm of a
	// cut. Use winding numbers if that is ever too much.
	// In a closed body, inside is what cannot be reached from outside. Normals only decide right at the surface: farther in they fail
	// where two surfaces touch, like a hanging arm and the flank.
	const near = (0.7 * cell) ** 2
	const outside = closed && reachable(distance, size, near)
	for (let k = 0, at = 0; k < nz; k++)
		for (let j = 0; j < ny; j++)
			for (let i = 0; i < nx; i++, at++) {
				const t = nearest[at]
				const p = [ox + i * cell, oy + j * cell, oz + k * cell]
				closest(t, ...p)
				const { weight } = closest
				let along = 0
				for (let c = 0; c < 3; c++) {
					let surface = 0
					let facing = 0
					for (let corner = 0; corner < 3; corner++) {
						surface += position[index[t + corner] * 3 + c] * weight[corner]
						facing += normal[index[t + corner] * 3 + c] * weight[corner]
					}
					along += (p[c] - surface) * facing
				}
				const inside = closed ? (distance[at] > near ? !outside[at] : along < 0) : along < 0 && toRim(rim, ...p) > distance[at] * RIM
				distance[at] = Math.sqrt(distance[at]) * (inside ? -1 : 1)
			}

	// Where clothing begins, the surface has a step finer than a cell, and hair would tremble on it.
	if (closed) for (const step of [1, nx, nx * ny]) soften(distance, step)

	return gridField(distance, size, [ox, oy, oz], cell)
}

/** Reads a grid of distances: what meshSdf() returns. The grid starts at `origin` and has size[0] x size[1] x size[2] cells. */
export function gridField(distance, size, [ox, oy, oz], cell) {
	const [nx, ny, nz] = size
	const inverse = 1 / cell
	const layer = nx * ny
	function probe(points, at, out, direction) {
		const x = (points[at] - ox) * inverse
		const y = (points[at + 1] - oy) * inverse
		const z = (points[at + 2] - oz) * inverse
		const i = Math.floor(x)
		const j = Math.floor(y)
		const k = Math.floor(z)
		if (i < 0 || j < 0 || k < 0 || i > nx - 2 || j > ny - 2 || k > nz - 2) {
			out[3] = FAR
			return
		}
		const fx = x - i
		const fy = y - j
		const fz = z - k
		const o = i + nx * (j + ny * k)
		const q = o + layer
		const d000 = distance[o]
		const d010 = distance[o + nx]
		const d001 = distance[q]
		const d011 = distance[q + nx]
		// Slopes along x, then the values between them
		const x00 = distance[o + 1] - d000
		const x10 = distance[o + nx + 1] - d010
		const x01 = distance[q + 1] - d001
		const x11 = distance[q + nx + 1] - d011
		const v00 = d000 + x00 * fx
		const v10 = d010 + x10 * fx
		const v01 = d001 + x01 * fx
		const v11 = d011 + x11 * fx
		const v0 = v00 + (v10 - v00) * fy
		const v1 = v01 + (v11 - v01) * fy
		out[3] = v0 + (v1 - v0) * fz
		if (!direction) return
		const gx = (x00 * (1 - fy) + x10 * fy) * (1 - fz) + (x01 * (1 - fy) + x11 * fy) * fz
		const gy = (v10 - v00) * (1 - fz) + (v11 - v01) * fz
		const gz = v1 - v0
		const slope = Math.sqrt(gx * gx + gy * gy + gz * gz) + 1e-9
		out[0] = gx / slope
		out[1] = gy / slope
		out[2] = gz / slope
		out[4] = slope * inverse
	}

	const point = new Float32Array(3)
	const answer = new Float64Array(5)
	const read = (x, y, z, out) => {
		point[0] = x
		point[1] = y
		point[2] = z
		probe(point, 0, answer, Boolean(out))
		if (out) for (let c = 0; c < 3; c++) out[c] = answer[c]
		return answer[3]
	}
	read.size = size
	read.probe = probe
	return read
}

/** Averages every cell with its two neighbours along one axis, `step` cells apart, in the shares 1:2:1. */
export function soften(distance, step) {
	const old = distance.slice()
	for (let at = step; at < distance.length - step; at++) distance[at] = (old[at - step] + 2 * old[at] + old[at + step]) / 4
}

/** Marks the cells that can be reached from a corner of the grid without coming closer to the surface than `near`, squared. */
function reachable(distance, [nx, ny, nz], near) {
	const reached = new Uint8Array(distance.length)
	const open = [0]
	const visit = (at) => {
		if (reached[at] || distance[at] <= near) return
		reached[at] = 1
		open.push(at)
	}
	while (open.length) {
		const at = open.pop()
		const i = at % nx
		const j = Math.floor(at / nx) % ny
		const k = Math.floor(at / (nx * ny))
		if (i > 0) visit(at - 1)
		if (i < nx - 1) visit(at + 1)
		if (j > 0) visit(at - nx)
		if (j < ny - 1) visit(at + nx)
		if (k > 0) visit(at - nx * ny)
		if (k < nz - 1) visit(at + nx * ny)
	}
	return reached
}

/** Positions, triangles, smooth normals, and the edges where the surface ends. Seams are welded by position. */
function readSurface({ attributes, index: { array: index } }) {
	const position = new Float32Array(attributes.position.count * 3)
	const first = new Uint32Array(attributes.position.count) // first vertex at the same place
	const places = new Map()
	for (let i = 0; i < first.length; i++) {
		position.set([attributes.position.getX(i), attributes.position.getY(i), attributes.position.getZ(i)], i * 3)
		const place = [0, 1, 2].map((c) => position[i * 3 + c].toFixed(3)).join()
		if (!places.has(place)) places.set(place, i)
		first[i] = places.get(place)
	}

	const normal = new Float32Array(position.length)
	const uses = new Map()
	const edge = (a, b) => Math.min(first[a], first[b]) * 1e6 + Math.max(first[a], first[b])
	const side = (a, b) => [0, 1, 2].map((c) => position[b * 3 + c] - position[a * 3 + c])
	for (let t = 0; t < index.length; t += 3) {
		const corners = [index[t], index[t + 1], index[t + 2]]
		for (let k = 0; k < 3; k++) {
			const e = edge(corners[k], corners[(k + 1) % 3])
			uses.set(e, (uses.get(e) ?? 0) + 1)
		}
		const u = side(corners[0], corners[1])
		const v = side(corners[0], corners[2])
		const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
		const area = Math.hypot(...n)
		if (area < 1e-9) continue
		for (let k = 0; k < 3; k++) {
			// weighted by the triangle's angle at this corner, so that the way the mesh is cut does not matter
			const a = side(corners[k], corners[(k + 1) % 3])
			const b = side(corners[k], corners[(k + 2) % 3])
			const cos = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b) + 1e-12)
			const angle = Math.acos(Math.max(-1, Math.min(1, cos)))
			for (let c = 0; c < 3; c++) normal[first[corners[k]] * 3 + c] += (n[c] / area) * angle
		}
	}
	for (let i = 0; i < first.length; i++) normal.copyWithin(i * 3, first[i] * 3, first[i] * 3 + 3)

	// Edges that belong to one triangle only, as x, y, z of one end and the way to the other
	const rim = []
	for (const [e, count] of uses) {
		const a = Math.floor(e / 1e6)
		const b = e % 1e6
		if (count === 1 && a !== b) rim.push(...position.subarray(a * 3, a * 3 + 3), ...side(a, b))
	}
	return { position, index, normal, rim: new Float32Array(rim) }
}

/** Squared distance to the nearest of these edges. */
function toRim(rim, x, y, z) {
	let least = Infinity
	for (let e = 0; e < rim.length; e += 6) {
		const dx = x - rim[e]
		const dy = y - rim[e + 1]
		const dz = z - rim[e + 2]
		const ux = rim[e + 3]
		const uy = rim[e + 4]
		const uz = rim[e + 5]
		const t = Math.max(0, Math.min(1, (dx * ux + dy * uy + dz * uz) / (ux * ux + uy * uy + uz * uz)))
		least = Math.min(least, (dx - ux * t) ** 2 + (dy - uy * t) ** 2 + (dz - uz * t) ** 2)
	}
	return least
}

/**
 * Returns (triangle, x, y, z) => squared distance to the triangle. `weight` on that function then holds the share of the
 * three corners in the closest point. (Ericson, Real-Time Collision Detection, 5.1.5)
 */
function closestPoint(position, index) {
	const weight = new Float64Array(3)
	function closest(t, x, y, z) {
		const a = index[t] * 3
		const b = index[t + 1] * 3
		const c = index[t + 2] * 3
		const abx = position[b] - position[a]
		const aby = position[b + 1] - position[a + 1]
		const abz = position[b + 2] - position[a + 2]
		const acx = position[c] - position[a]
		const acy = position[c + 1] - position[a + 1]
		const acz = position[c + 2] - position[a + 2]
		const apx = x - position[a]
		const apy = y - position[a + 1]
		const apz = z - position[a + 2]
		const d1 = abx * apx + aby * apy + abz * apz
		const d2 = acx * apx + acy * apy + acz * apz
		const d3 = d1 - (abx * abx + aby * aby + abz * abz)
		const d4 = d2 - (acx * abx + acy * aby + acz * abz)
		const d5 = d1 - (abx * acx + aby * acy + abz * acz)
		const d6 = d2 - (acx * acx + acy * acy + acz * acz)
		const va = d3 * d6 - d5 * d4
		const vb = d5 * d2 - d1 * d6
		const vc = d1 * d4 - d3 * d2
		let v = 0
		let w = 0
		if (d1 <= 0 && d2 <= 0) {
			// corner a
		} else if (d3 >= 0 && d4 <= d3) v = 1
		else if (d6 >= 0 && d5 <= d6) w = 1
		else if (vc <= 0 && d1 >= 0 && d3 <= 0) v = d1 / (d1 - d3)
		else if (vb <= 0 && d2 >= 0 && d6 <= 0) w = d2 / (d2 - d6)
		else if (va <= 0 && d4 >= d3 && d5 >= d6) {
			w = (d4 - d3) / (d4 - d3 + (d5 - d6))
			v = 1 - w
		} else {
			v = vb / (va + vb + vc)
			w = vc / (va + vb + vc)
		}
		weight[0] = 1 - v - w
		weight[1] = v
		weight[2] = w
		return (apx - abx * v - acx * w) ** 2 + (apy - aby * v - acy * w) ** 2 + (apz - abz * v - acz * w) ** 2
	}
	closest.weight = weight
	return closest
}
