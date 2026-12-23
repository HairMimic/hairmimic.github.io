// Hair cards: one flat ribbon along every guide, all of them in a single BufferGeometry.
import { BufferAttribute, BufferGeometry, MathUtils, Vector3 } from "three"
import { tileUv } from "./atlas.js"
import { debugColor, isLong } from "./guides.js"
import { hash } from "./roots.js"

const { lerp, smoothstep } = MathUtils
const CORNERS = [0, 1, 2, 2, 1, 3] // two triangles between two cross-sections
const TIED = ["gather", "wrap", "bun"] // paths whose hair is held at both ends

const [p, before, after, strand, outward, across, facing, wanted, v] = Array.from({ length: 9 }, () => new Vector3())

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

const ATTRIBUTES = { position: 3, normal: 3, strand: 3, shade: 3, core: 3, bind: 2, color: 3, uv: 2, uv1: 2 }

/**
 * Builds the ribbons into `geometry` and returns it.
 *
 * tolerance   degrees a strand may turn before it gets another cross-section
 * spacing     cm between cross-sections at most, for hair that is simulated: a card can only bend where it has one
 * keep        share of the cards to build, 0 to 1 (always the same ones for the same hair)
 * widthScale  widens the cards, to make up for the ones left out
 *
 * Attributes next to position and normal:
 *   uv      U = length from root to tip, V = width
 *   uv1     the same point in the card's atlas tile
 *   strand  direction root to tip
 *   shade   openness from occlude(); brightness of the card, negative when its tile is mirrored; card length in cm
 *   core    centre of the cross-section
 *   bind    its place on its strand, negative without one; how far a hand may push it, 0 to 1. See follow.js
 *   color   debug colour
 */
export function buildCards(blocks, { tolerance = 6, spacing = Infinity, keep = 1, widthScale = 1 } = {}, geometry = new BufferGeometry()) {
	const sections = blocks.map((block) => chooseSections(block, MathUtils.degToRad(tolerance), isMoving(block) ? spacing : Infinity, keep))
	const cards = sections.reduce((sum, s) => sum + s.cards, 0)
	const rows = sections.reduce((sum, s) => sum + s.rows, 0)
	reserve(geometry, ATTRIBUTES, rows * 2, (rows - cards) * 6)

	const out = { index: geometry.index.array, row: 0, corner: 0 }
	for (const name in ATTRIBUTES) out[name] = geometry.attributes[name].array
	blocks.forEach((block, i) => {
		const { used } = sections[i]
		for (let g = 0; g < block.count; g++) if (used[g * block.samples]) writeCard(out, block, g, used, widthScale)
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

/** Marks the samples that become cross-sections: both ends, and one each time the card has bent, twisted or run on enough. */
function chooseSections(block, tolerance, spacing, keep) {
	const { count, samples, position, id, layer } = block
	const used = new Uint8Array(count * samples)
	const twisted = (Math.abs(layer.twist) * Math.PI * 2) / (samples - 1)
	let cards = 0
	let rows = 0
	for (let g = 0; g < count; g++) {
		if (hash(id[g], 40) >= keep) continue
		const start = g * samples
		used[start] = used[start + samples - 1] = 1
		cards++
		rows += 2
		let turned = 0
		let run = 0 // cm since the last cross-section
		p.fromArray(position, start * 3)
		before
			.fromArray(position, start * 3 + 3)
			.sub(p)
			.normalize()
		for (let j = 1; j < samples - 1; j++) {
			p.fromArray(position, (start + j) * 3)
			after.fromArray(position, (start + j + 1) * 3).sub(p)
			const step = after.length()
			run += p.distanceTo(v.fromArray(position, (start + j - 1) * 3))
			after.normalize()
			turned += before.angleTo(after) + twisted
			before.copy(after)
			if (turned < tolerance && run + step <= spacing) continue
			used[start + j] = 1
			rows++
			turned = 0
			run = 0
		}
	}
	return { used, cards, rows }
}

function writeCard(out, block, g, used, widthScale) {
	const { layer, samples, position, normal, facing: flat = normal, id, bind } = block
	const start = g * samples
	const at = (j, target) => target.fromArray(position, (start + MathUtils.clamp(j, 0, samples - 1)) * 3)

	let length = 0
	for (let j = 1; j < samples; j++) length += at(j, p).distanceTo(at(j - 1, before))

	const width = (layer.width * widthScale * lerp(0.75, 1.25, hash(id[g], 41))) / 2
	const roll = (hash(id[g], 42) - 0.5) * 2 * layer.roll
	const [root, middle, tip] = layer.taper
	const tile = layer.tiles[Math.floor(hash(id[g], 44) * layer.tiles.length)]
	const mirrored = hash(id[g], 45) < 0.5
	const lock = block.facing ? lerp(0.75, 1.25, hash(id[block.clump[g]], 46)) : 1 // tells one corkscrew from the next
	const brightness = layer.light * lock * lerp(0.88, 1.12, hash(id[g], 43)) * (mirrored ? -1 : 1)
	const tint = debugColor(block, g)
	const tied = TIED.includes(layer.path)
	let travelled = 0
	let first = true

	for (let j = 0; j < samples; j++) {
		at(j, p)
		if (j) travelled += p.distanceTo(at(j - 1, before))
		if (!used[start + j]) continue
		const u = travelled / (length || 1)
		strand.subVectors(at(j + 1, after), at(j - 1, before)).normalize()
		outward.fromArray(flat, (start + j) * 3)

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
			if (flat !== normal) before.addScaledVector(after.fromArray(normal, (start + j) * 3), 0.8) // the inside of a coil still catches light
			before.normalize().toArray(out.normal, k)
			v.multiplyScalar(s * half)
				.add(p)
				.toArray(out.position, k)
			strand.toArray(out.strand, k)
			tint.toArray(out.color, k)
			const m = (row * 2 + edge) * 2
			out.uv[m] = u
			out.uv[m + 1] = edge
			tileUv(tile, u, mirrored ? 1 - edge : edge, out.uv1, m)
			p.toArray(out.core, k)
			out.bind[m] = bind ? bind[start + j] : -1
			out.bind[m + 1] = pushable(tied ? Math.min(travelled, length - travelled) : travelled)
			out.shade[k] = block.open ? block.open[start + j] : 1
			out.shade[k + 1] = brightness
			out.shade[k + 2] = length
		}
		if (j === samples - 1) continue
		const a = row * 2
		for (const k of CORNERS) out.index[out.corner++] = a + k
	}
}

const CELL = 1.2 // cm

/**
 * Stores in every block how open each guide point lies: 1 on the outside of the hairstyle, towards 0 deep inside it.
 * Fills a coarse grid with the amount of hair, then looks from each point outwards and slightly up through it.
 */
export function occlude(blocks) {
	const min = new Vector3(Infinity, Infinity, Infinity)
	const max = new Vector3(-Infinity, -Infinity, -Infinity)
	for (const { position } of blocks)
		for (let o = 0; o < position.length; o += 3) {
			p.fromArray(position, o)
			min.min(p)
			max.max(p)
		}
	const nx = Math.ceil((max.x - min.x) / CELL) + 2
	const ny = Math.ceil((max.y - min.y) / CELL) + 2
	const nz = Math.ceil((max.z - min.z) / CELL) + 2
	const grid = new Float32Array(nx * ny * nz)

	// Adds `amount` around a point, or reads there when amount is 0: both spread over the eight nearest cells.
	function touch(point, amount) {
		const gx = (point.x - min.x) / CELL
		const gy = (point.y - min.y) / CELL
		const gz = (point.z - min.z) / CELL
		const x = Math.floor(gx)
		const y = Math.floor(gy)
		const z = Math.floor(gz)
		if (x < 0 || y < 0 || z < 0 || x > nx - 2 || y > ny - 2 || z > nz - 2) return 0
		let sum = 0
		for (let k = 0; k < 8; k++) {
			const cell = x + (k & 1) + nx * (y + ((k >> 1) & 1) + ny * (z + (k >> 2)))
			const weight = (k & 1 ? gx - x : 1 - gx + x) * (k & 2 ? gy - y : 1 - gy + y) * (k & 4 ? gz - z : 1 - gz + z)
			if (amount) grid[cell] += amount * weight
			else sum += grid[cell] * weight
		}
		return sum
	}

	for (const { layer, samples, position } of blocks)
		for (let o = 0; o < position.length; o += 3) {
			if ((o / 3) % samples === 0) continue
			p.fromArray(position, o)
			touch(p, (layer.width * p.distanceTo(before.fromArray(position, o - 3))) / CELL ** 3)
		}

	for (const block of blocks) {
		const { position, normal } = block
		const least = isLong(block.layer) ? 0.12 : 0 // some light always reaches the inside of long hair past the neck
		block.open = new Float32Array(position.length / 3)
		for (let o = 0; o < position.length; o += 3) {
			outward.fromArray(normal, o)
			outward.y += 0.4
			outward.normalize()
			// The first steps are skipped: hair within a cell or so of the point is its own lock, not a cover.
			p.fromArray(position, o).addScaledVector(outward, CELL)
			let above = 0
			for (let step = 0; step < 4; step++) above += touch(p.addScaledVector(outward, CELL * 0.8), 0)
			block.open[o / 3] = least + (1 - least) * Math.exp(-0.3 * above)
		}
	}
}
