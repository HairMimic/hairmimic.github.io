// What a hand feels of a hairstyle at rest: the outer surface of the hair, and of the body where there is no hair, as a distance
// field. A hand can come to it from any side: from above, from the side, and from the front where hair lies on the chest.
import { gridField, soften } from "./sdf.js"

const CELL = 1 // cm
const ORIGIN = [-27, -47, -29] // around head, shoulders and chest, in hair space
const SIZE = [55, 75, 52]
const BELOW = 0.9 // share of all hair that lies below the hand; the rest are stray strands that give way
const SKIN = 1.2 // cm that a hand keeps from the skin: closer, and hair would be caught between two solids

/**
 * `blocks` are the guides of a hairstyle in its resting pose, `body(x, y, z)` is the distance to head and shoulders. Returns a field
 * like meshSdf(): (x, y, z, out?) => cm to the surface, negative below it. It also has `amount(x, y, z)`: how much hair there is at a
 * place, 1 = just enough to count, and `skin(x, y, z)`: the distance to the body itself.
 */
export function feelHair(blocks, body) {
	const [nx, ny, nz] = SIZE
	const steps = [1, nx, nx * ny]
	const count = nx * ny * nz
	const density = new Float32Array(count) // cm of guide per cell

	// Every piece of every guide goes into the eight cells around its middle.
	const pieces = blocks.reduce((sum, { count, samples }) => sum + count * (samples - 1), 0)
	const middle = new Float32Array(pieces * 3)
	const long = new Float32Array(pieces)
	let n = 0
	for (const { count: guides, samples, position: p } of blocks)
		for (let g = 0; g < guides; g++)
			for (let j = 0; j < samples - 1; j++, n++) {
				const o = (g * samples + j) * 3
				long[n] = Math.sqrt((p[o + 3] - p[o]) ** 2 + (p[o + 4] - p[o + 1]) ** 2 + (p[o + 5] - p[o + 2]) ** 2)
				for (let c = 0; c < 3; c++) middle[n * 3 + c] = ((p[o + c] + p[o + 3 + c]) / 2 - ORIGIN[c]) / CELL
			}
	const at = (o) => {
		const [i, j, k] = [Math.floor(middle[o]), Math.floor(middle[o + 1]), Math.floor(middle[o + 2])]
		return i < 0 || j < 0 || k < 0 || i > nx - 2 || j > ny - 2 || k > nz - 2 ? -1 : i + nx * (j + ny * k)
	}
	for (let i = 0, o = 0; i < pieces; i++, o += 3) {
		const cell = at(o)
		if (cell < 0) continue
		const [fx, fy, fz] = [middle[o] % 1, middle[o + 1] % 1, middle[o + 2] % 1]
		for (let c = 0; c < 8; c++) {
			const share = (c & 1 ? fx : 1 - fx) * (c & 2 ? fy : 1 - fy) * (c & 4 ? fz : 1 - fz)
			density[cell + (c & 1 ? steps[0] : 0) + (c & 2 ? steps[1] : 0) + (c & 4 ? steps[2] : 0)] += long[i] * share
		}
	}
	for (let pass = 0; pass < 3; pass++) for (const step of steps) soften(density, step)

	// The surface runs where the density has fallen so far that BELOW of all hair lies inside.
	const felt = []
	for (let i = 0, o = 0; i < pieces; i += 3, o += 9) if (at(o) >= 0) felt.push(density[at(o)])
	felt.sort((a, b) => a - b)
	const least = Math.max(felt[Math.floor(felt.length * (1 - BELOW))] ?? 0, 1e-6)
	const level = density.map((d) => 1 - d / least) // negative inside

	const distance = sweep(level)
	for (let k = 0, cell = 0; k < nz; k++)
		for (let j = 0; j < ny; j++)
			for (let i = 0; i < nx; i++, cell++) {
				const skin = body(ORIGIN[0] + i * CELL, ORIGIN[1] + j * CELL, ORIGIN[2] + k * CELL) - SKIN
				distance[cell] = Math.min(level[cell] < 0 ? -distance[cell] : distance[cell], skin)
			}
	for (const step of steps) soften(distance, step)

	const touch = gridField(distance, SIZE, ORIGIN, CELL)
	touch.skin = body
	touch.amount = (x, y, z) => {
		const [i, j, k] = [x, y, z].map((v, c) => Math.round((v - ORIGIN[c]) / CELL))
		return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? 0 : density[i + nx * (j + ny * k)] / least
	}
	return touch
}

/** Distance of every cell to where `level` changes its sign: exact beside the change, from there on by sweeping in all directions. */
function sweep(level) {
	const [nx, ny, nz] = SIZE
	const steps = [1, nx, nx * ny]
	const distance = new Float32Array(level.length).fill(1e3)
	const fixed = new Uint8Array(level.length)
	for (let k = 1, cell; k < nz - 1; k++)
		for (let j = 1; j < ny - 1; j++)
			for (let i = 1; i < nx - 1; i++) {
				cell = i + nx * (j + ny * k)
				let inverse = 0
				for (const step of steps) {
					let near = 0 // the change is this share of a cell away, along this axis
					for (const other of [level[cell - step], level[cell + step]]) if (other * level[cell] < 0) near = Math.max(near, (level[cell] - other) / level[cell])
					inverse += near * near
				}
				if (!inverse) continue
				distance[cell] = CELL / Math.sqrt(inverse)
				fixed[cell] = 1
			}
	for (let round = 0; round < 8; round++) {
		const [sx, sy, sz] = [round & 1 ? -1 : 1, round & 2 ? -1 : 1, round & 4 ? -1 : 1]
		for (let k = sz > 0 ? 0 : nz - 1; k >= 0 && k < nz; k += sz)
			for (let j = sy > 0 ? 0 : ny - 1; j >= 0 && j < ny; j += sy)
				for (let i = sx > 0 ? 0 : nx - 1; i >= 0 && i < nx; i += sx) {
					const cell = i + nx * (j + ny * k)
					if (fixed[cell]) continue
					// The nearer neighbour along each axis, the nearest first
					let a = Math.min(i ? distance[cell - 1] : 1e3, i < nx - 1 ? distance[cell + 1] : 1e3)
					let b = Math.min(j ? distance[cell - nx] : 1e3, j < ny - 1 ? distance[cell + nx] : 1e3)
					let c = Math.min(k ? distance[cell - nx * ny] : 1e3, k < nz - 1 ? distance[cell + nx * ny] : 1e3)
					if (a > b) [a, b] = [b, a]
					if (b > c) [b, c] = [c, b]
					if (a > b) [a, b] = [b, a]
					let d = a + CELL
					if (d > b) d = (a + b + Math.sqrt(Math.max(0, 2 * CELL * CELL - (a - b) ** 2))) / 2
					if (d > c) {
						const sum = a + b + c
						d = (sum + Math.sqrt(Math.max(0, sum * sum - 3 * (a * a + b * b + c * c - CELL * CELL)))) / 3
					}
					if (d < distance[cell]) distance[cell] = d
				}
	}
	return distance
}
