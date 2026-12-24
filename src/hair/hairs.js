// Thin strands for close-ups: every card cut lengthwise into hairs that are hardly wider than a pixel. They lie on the cards, which fill the gaps between
// them, cast their shadow and are all there is farther away. ("Strands" in this folder are the few hundred that the solver moves, see strands.js.)
import { BufferAttribute, BufferGeometry, MathUtils, Mesh, Vector3 } from "three"
import { RECIPES, TILES } from "./atlas.js"
import { buildCards } from "./cards.js"
import { createThinMaterial } from "./material.js"

const ROWS = { error: 0.035, tolerance: 20, spacing: 2.2 } // a hair needs fewer cross-sections than the card it lies on, see buildCards()
const NEAR = 80 // cm of camera distance over which hairs become more, from none to all
const THICK = 0.025 // cm, about three times a real hair: 30,000 have to do for 100,000
const BEHIND = 0.25 // cm by which cards move back below them
const PASSES = 6 // see buildHairs()
const WAIT = 150 // ms after a new hairstyle before its hairs are made: a slider that is dragged makes one after the other
const FADE = 400 // ms until all of them are there

const { clamp } = MathUtils
const rough = new BufferGeometry() // cards that are only made to be cut

/**
 * What a card shows, tile by tile: how often its hairs would cover it side by side, and how they run, see makeAtlas(). Stubble stays with its cards: it is many short hairs, one above
 * the other.
 */
const SHOWS = Object.fromEntries(
	Object.entries(RECIPES).map(([tile, [count, width, , gather, spread]]) => [tile, { cover: tile === "stubble" ? 0 : (count * width) / TILES[tile][2], gather, spread }])
)
/** The tile that a place of the atlas lies in, all of it in pixels of 2048 x 1024. */
const tileAt = (x, y) =>
	Object.keys(TILES).find((tile) => x > TILES[tile][0] - 0.1 && x < TILES[tile][0] + TILES[tile][2] + 0.1 && y > TILES[tile][1] - 0.1 && y < TILES[tile][1] + TILES[tile][3] + 0.1)

/**
 * Cuts the cards of `blocks` into hairs, `most` of them at most. A card gets as many as its width, its tile and its openness say, but no more than fit into its tile. They come
 * in PASSES over the whole head; `userData.passes[n]` is the length of the index up to the end of the nth.
 *
 * A hair is a row of points with two vertices each, in the same place: createThinMaterial() pulls them apart. 48 bytes per vertex.
 */
export function buildHairs(blocks, most) {
	const { attributes, userData } = buildCards(blocks, ROWS, rough)
	const { position: P, normal: N, strand: T, shade: S, seen: L, bind: B, uv: U, uv1: A } = Object.fromEntries(Object.entries(attributes).map(([name, { array }]) => [name, array]))
	const rows = userData.triangles / 2 + userData.cards
	const first = [] // row of every card
	for (let r = 0; r < rows; r++) if (U[r * 4] === 0) first.push(r)
	first.push(rows)

	let seed = 1
	const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
	const shows = [] // what the tile of every card shows
	const room = [] // for how many hairs
	const wanted = first.slice(0, -1).map((start, c) => {
		const count = first[c + 1] - start
		const m = (start + (count >> 1)) * 6
		let open = 0
		for (let r = start; r < start + count; r++) open += S[r * 6] / count
		const { cover } = (shows[c] = SHOWS[tileAt(A[start * 4] * 2048, (1 - A[start * 4 + 1]) * 1024)])
		const wide = Math.hypot(P[m + 3] - P[m], P[m + 4] - P[m + 1], P[m + 5] - P[m + 2])
		room[c] = (0.5 * cover * wide) / THICK // more would close the gaps of an airy lock, and the card shows its hairs as well
		return wide * Math.min(1, cover / 1.5) * (0.08 + open * open)
	})
	const sum = wanted.reduce((a, b) => a + b, 0) || 1
	const inOrder = [] // the card of every hair
	let due = 0
	wanted.forEach((share, c) => {
		for (due += Math.min(room[c], (most * share) / sum); due >= 1; due--) inOrder.push(c)
	})
	const total = inOrder.length
	// Every sixth hair of the head, then the next of each and so on: whole passes have the same density everywhere. In random order a frame takes a fifth longer, a GPU likes
	// neighbours to stay together.
	const owner = []
	const passes = [0]
	for (let pass = 0; pass < PASSES; pass++) {
		for (let h = pass; h < total; h += PASSES) owner.push(inOrder[h])
		passes.push(owner.length)
	}
	const ends = new Uint32Array(total + 1)
	const tip = new Float32Array(total) // where a hair ends, 1 = with its card
	for (let h = 0; h < total; h++) {
		const start = first[owner[h]]
		tip[h] = 0.96 - shows[owner[h]].spread * random() ** 1.4 // a little earlier than in the atlas, where they get so thin that one does not see the end
		let count = 1
		while (U[(start + count) * 4] < tip[h] - 1e-4) count++
		ends[h + 1] = ends[h] + count * 6
	}

	const vertices = ends[total] / 3 + total * 2
	const [position, shade, bind] = [3, 3, 2].map((size) => new Float32Array(vertices * size))
	const [normal, strand, seen] = [4, 4, 4].map((size) => new Int8Array(vertices * size))
	const uv = new Uint16Array(vertices * 2)
	const own = new Uint8Array(vertices * 4)
	const index = new Uint32Array(ends[total])
	let v = 0
	let i = 0
	for (let h = 0; h < total; h++) {
		const start = first[owner[h]]
		const count = (ends[h + 1] - ends[h]) / 6 + 1
		const [root, stray, lift, light, phase, begin] = [random(), (random() - 0.5) * 0.2, (random() - 0.5) * 0.3, random(), random() * 6.3, random()]
		const towards = (0.5 - root) * shows[owner[h]].gather + stray
		// Most hairs are a little darker than their card and a few much brighter, or the head would look like silk
		const bright = 0.7 + 2.1 * light ** 3
		for (let j = 0; j < count; j++, v += 2) {
			const a = (start + j) * 2 // one edge of the card, and the other
			const b = a + 1
			const u = U[a * 2]
			// The first and the last cross-section lie between two of the card
			const back = u > tip[h] ? (u - tip[h]) / (u - U[a * 2 - 4]) : 0
			const on = j ? 0 : Math.min(0.9, (begin * Math.min(0.5, S[a * 3 + 2] * 0.15)) / S[a * 3 + 2] / U[a * 2 + 4])
			const t = clamp(root + towards * u ** 1.4 + 0.05 * u * Math.sin(phase + u * 11), 0, 1)
			const s = 1 - t
			for (let c = 0; c < 3; c++) {
				let x = P[a * 3 + c] * s + P[b * 3 + c] * t + N[a * 3 + c] * lift * Math.min(1, B[a * 2 + 1])
				if (back) x += (position[(v - 2) * 3 + c] - x) * back
				if (on) x += ((P[a * 3 + 6 + c] + P[b * 3 + 6 + c] - P[a * 3 + c] - P[b * 3 + c]) / 2) * on
				position[v * 3 + c] = position[v * 3 + 3 + c] = x
				normal[v * 4 + c] = normal[v * 4 + 4 + c] = clamp((N[a * 3 + c] * 0.9 + (P[b * 3 + c] - P[a * 3 + c]) * (t - 0.5) * 0.4) * 127, -127, 127)
				strand[v * 4 + c] = strand[v * 4 + 4 + c] = clamp((T[a * 3 + c] * s + T[b * 3 + c] * t) * 127, -127, 127)
				shade[v * 3 + c] = shade[v * 3 + 3 + c] = S[a * 3 + c] * s + S[b * 3 + c] * t
			}
			for (let c = 0; c < 4; c++) seen[v * 4 + c] = seen[v * 4 + 4 + c] = clamp((L[a * 4 + c] * s + L[b * 4 + c] * t) * 127, -127, 127)
			for (const edge of [0, 1]) {
				bind[(v + edge) * 2] = B[a * 2]
				bind[(v + edge) * 2 + 1] = B[a * 2 + 1]
				uv[(v + edge) * 2] = Math.min(u, tip[h]) * 65535
				uv[(v + edge) * 2 + 1] = edge * 65535
				own[(v + edge) * 4] = (bright / 3) * 255
			}
			if (!j) continue
			for (const corner of [-2, -1, 0, 0, -1, 1]) index[i++] = v + corner
		}
	}
	const geometry = new BufferGeometry()
	const add = (name, array, size, normalized) => geometry.setAttribute(name, new BufferAttribute(array, size, normalized))
	add("position", position, 3)
	add("normal", normal, 4, true)
	add("strand", strand, 4, true)
	add("seen", seen, 4, true)
	add("shade", shade, 3)
	add("bind", bind, 2)
	add("uv", uv, 2, true)
	add("uv1", own, 4, true)
	geometry.setIndex(new BufferAttribute(index, 1))
	geometry.boundingSphere = rough.boundingSphere.clone()
	geometry.userData = { passes: Array.from({ length: PASSES + 1 }, (_, n) => ends[passes[n]]), hairs: total }
	return geometry
}

/** The hairs of one system, see setStrands() there. From the camera distance `far` on there are none. */
export function createHairs(system, far) {
	const { behind } = system.hairMaterial.uniforms
	const mesh = new Mesh(new BufferGeometry(), createThinMaterial(system.hairMaterial, THICK))
	const eye = new Vector3()
	const head = new Vector3()
	let total = 0
	let wanted = true // see show()
	let since = 0 // when they were made; NaN = there are none
	let timer = 0
	mesh.receiveShadow = true
	mesh.visible = false
	mesh.renderOrder = -1 // before the cards, which are then hidden where hairs lie, and know how far to move back
	mesh.onBeforeRender = (renderer, scene, camera) => {
		const { pixel } = mesh.material.uniforms
		const height = renderer.getRenderTarget()?.height ?? renderer.getDrawingBufferSize(eye).y
		pixel.value = 2 / camera.projectionMatrix.elements[5] / height
		eye.setFromMatrixPosition(camera.matrixWorld)
		const distance = eye.distanceTo(head.copy(system.field.center).applyMatrix4(mesh.matrixWorld)) / camera.zoom
		const weak = system.physics && system.physics.stats.tier !== "high"
		const share = weak ? 0 : clamp((far - distance) / NEAR, 0, 1) * clamp((performance.now() - since) / FADE, 0, 1)
		behind.value = BEHIND * Math.min(1, share * 4)
		mesh.geometry.setDrawRange(0, mesh.geometry.userData.passes[Math.round(share * PASSES)])
	}
	const show = () => {
		mesh.visible = wanted && !Number.isNaN(since)
		if (!mesh.visible) behind.value = 0
	}
	const drop = () => {
		clearTimeout(timer)
		since = NaN
		show()
	}

	const hairs = {
		mesh,

		/** How many were asked for. */
		get total() {
			return total
		},

		/** Makes the hairs of the present hairstyle now; `at` = when they begin to appear, -Infinity for all of them at once. */
		grow(at = performance.now()) {
			drop()
			if (!total) return
			mesh.geometry.dispose()
			mesh.geometry = buildHairs(system.blocks, total)
			if (mesh.geometry.userData.hairs) since = at // a buzz cut has none
			show()
		},

		/** After a new hairstyle: the old ones go, new ones come a little later. */
		renew() {
			drop()
			if (total) timer = setTimeout(hairs.grow, WAIT)
		},

		setTotal(count) {
			total = Math.max(0, Math.round(count))
			hairs.renew()
		},

		/** Whether they are to be seen: only on the finest cards. */
		show(on) {
			wanted = on
			show()
		},

		dispose: drop,
	}
	return hairs
}
