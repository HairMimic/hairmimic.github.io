// Guide curves: one centre line per card, grown from a root.
//
// growGuides() returns a block, the only thing the rest of the generator needs to know about hair:
//   count, samples         guides in the block and points per guide
//   position, normal       samples * count points; the normal points away from the head (or out of the tail)
//   line                   the same points before waves and coils were added: the way the hair as a whole runs
//   facing                 only for coils: where the flat side of a card points, which is out of the coil
//   clump                  per guide, the guide at the centre of its clump
//   away                   per guide, how many cm from the crown or parting it falls from it grows; 0 for other paths
//   id                     identity per guide, for every later random choice
//   curve                  the points that cards go through, see ease(); the same as `position`, but for a few
import { Color, MathUtils, Vector3 } from "three"
import { hash, scatterRoots } from "./roots.js"

const { clamp, lerp, smoothstep } = MathUtils
const TAU = Math.PI * 2
const SCALP_AREA = 550 // square centimetres of hair that a tail gathers
const SKIN = 0.06 // cm that hair keeps from the surface
const REST = 0.5 // cm above the shoulders at which long hair comes to lie
const FADED = 1 // cm: longer hair gets shorter in a fade down to about this, and then there is only stubble, which goes on to the skin
const STUBBLY = 0.35 // the lowest share of a fade, in which only such short hair grows
const BESIDE = 0.35 // cm from a parting line within which hair starts on the line itself, or a bare stripe would show

/** Whether a layer hangs down past the jaw: there its inside shows, and outwards no longer means away from the head. */
export const isLong = ({ path, length }) => path === "fall" && length > 18

/** The ways a guide can grow. */
export const PATHS = { fall, gather, tail, wrap, bun }

/** Grows all guides of one resolved layer. */
export function growGuides(layer, field, style) {
	const path = PATHS[layer.path]
	const atTie = ["tail", "wrap", "bun"].includes(layer.path)
	const roots = atTie
		? tieRoots(Math.round(layer.density * SCALP_AREA), style.seed)
		: scatterRoots(field, {
				density: layer.density,
				mode: style.roots,
				seed: style.seed,
				region: layer.region,
				thin: layer.thin,
				line: layer.parting ? partingLine(layer, field) : null,
				fade: layer.path === "fall" ? style.fade : null,
				least: layer.length > FADED ? STUBBLY : 0,
			})
	const { count, id } = roots
	const { samples } = layer
	const block = {
		layer,
		count,
		samples,
		id,
		position: new Float32Array(count * samples * 3),
		normal: new Float32Array(count * samples * 3),
		clump: new Uint16Array(count),
		away: new Float32Array(count),
	}
	const grow = path(layer, field, style, block)
	for (let g = 0; g < count; g++) grow(g, roots)
	if (layer.cut > -Infinity) trim(block, field.center.y)
	gatherClumps(block, layer)
	block.line = block.position.slice()
	if (layer.braid) weave(block, layer, style)
	bend(block, layer)
	settle(block, field)
	return block
}

const color = new Color()

/** Debug colour of one guide: one of its layer's colours, picked by clump and slightly varied. Reuses one object. */
export function debugColor(block, g) {
	const { colors } = block.layer
	return color.set(colors[Math.floor(hash(block.id[block.clump[g]], 31) * colors.length)]).multiplyScalar(0.85 + 0.35 * hash(block.id[g], 30))
}

const [p, q, n, t, side, target, from, to, normal, previous, nearest] = Array.from({ length: 11 }, () => new Vector3())

/**
 * How a layer is combed. Its list `comb` names places on the head, as directions from the centre, each with the direction `to` in which
 * hair is combed there, how it lifts and stands, and how long it is. In between, places count by how near they are, so that no seam shows,
 * and at the place itself only its own values count. A place without `to` lets hair fall by itself: `share` is what the others decide.
 * A comb does not cross a parting: beside the `line`, places on the other `side` of it do not count (0 = both sides do).
 */
function combing(layer, line) {
	const places = layer.comb.map(({ at, to, lift = 1, stand = layer.stand, length = 1 }) => {
		const place = new Vector3(...at).normalize()
		return { at: place, to: to && new Vector3(...to).normalize(), lift, stand, length, side: line?.side(place) ?? 0 }
	})
	const here = { to: new Vector3(), share: 0, lift: 1, stand: 0, length: 1 }
	return (direction, side) => {
		let sum = 0
		here.to.set(0, 0, 0)
		here.share = here.lift = here.stand = here.length = 0
		for (const { at, to, lift, stand, length, side: other } of places) {
			if (side * other < 0) continue
			const near = (1.001 - direction.dot(at)) ** -1.5 // one over the third power of the distance
			sum += near
			here.lift += near * lift
			here.stand += near * stand
			here.length += near * length
			if (!to) continue
			here.share += near
			here.to.addScaledVector(to, near)
		}
		if (!sum) return Object.assign(here, { lift: 1, stand: layer.stand, length: 1 }) // no place on this side: it falls by itself
		here.to.divideScalar(sum)
		here.share /= sum
		here.lift /= sum
		here.stand /= sum
		here.length /= sum
		return here
	}
}

/**
 * The parting line of a layer: an arc over the scalp from the crown, `parting` degrees long, forwards and turned by `side` around the
 * crown. Everything here is a direction from the head's centre: on the forehead, any difference of places points down over the face.
 */
export function partingLine({ parting, side }, { crown }) {
	const left = new Vector3(1, 0, 0).applyAxisAngle(crown, MathUtils.degToRad(side)) // off the line, towards the left of the head
	const ahead = new Vector3().crossVectors(left, crown)
	const end = MathUtils.degToRad(parting)
	const line = {
		left,
		/** Writes the point of the line that lies beside a direction. Returns how far along the line it is; 0 = at the crown, or behind it. */
		beside(direction, out) {
			const along = clamp(Math.atan2(direction.dot(ahead), direction.dot(crown)), 0, end)
			out.copy(crown).applyAxisAngle(left, along)
			return along
		},
		/** On which side of the line a direction is: 1 = left, -1 = right, 0 = behind its end at the crown. */
		side: (direction) => (line.beside(direction, nearest) ? Math.sign(direction.dot(left)) : 0),
		/** Centimetres over the scalp from the line to a place, given from the head's centre; negative on the right of the head. */
		distance(place) {
			line.beside(place, nearest)
			return Math.sign(place.dot(left)) * place.angleTo(nearest) * place.length()
		},
	}
	return line
}

// ---- paths: each returns a function that writes the centre line and outward normals of guide g ----

/** Along the scalp to the tie. Direction and height are interpolated apart, so hair hugs any skull. */
function gather(layer, field, style, block) {
	const { samples } = layer
	const tie = new Vector3(...style.tie.position)
	const axis = new Vector3(...style.tie.direction).normalize()

	return (g, roots) => {
		const random = layer.randomness
		p.fromArray(roots.position, g * 3)
		// Strands arrive on a ring around the tie, on the side they come from.
		q.subVectors(p, tie)
			.projectOnPlane(axis)
			.setLength(style.tie.radius * lerp(0.5, 1, hash(block.id[g], 1)))
		from.copy(p).sub(field.center)
		to.copy(tie).add(q).sub(field.center)
		const rootHeight = from.length() - field.radius(from.x, from.y, from.z)
		const tieHeight = to.length() - field.radius(to.x, to.y, to.z)
		const lift = layer.lift * lerp(1, lerp(0.4, 1.8, hash(block.id[g], 2)), Math.min(random * 2, 1))
		const sag = (hash(block.id[g], 3) - 0.35) * random * 0.35
		from.normalize()
		to.normalize()
		const angle = Math.acos(clamp(from.dot(to), -1, 1))
		const length = layer.length * lerp(1, 0.5 + hash(block.id[g], 4), Math.min(random, 1))
		const reach = Math.min(1, length / (angle * 10 + 0.01))
		const sin = Math.sin(angle) || 1

		for (let j = 0; j < samples; j++) {
			const u = (j / (samples - 1)) * reach
			n.set(0, 0, 0)
				.addScaledVector(from, Math.sin((1 - u) * angle) / sin)
				.addScaledVector(to, Math.sin(u * angle) / sin)
			n.y -= sag * Math.sin(Math.PI * u)
			n.normalize()
			const rise = lerp(rootHeight, lift, 1 - Math.exp(-7 * u))
			const height = lerp(rise, tieHeight, smoothstep(u, 0.7, 1))
			p.copy(n)
				.multiplyScalar(field.radius(n.x, n.y, n.z) + height)
				.add(field.center)
			write(block, g, j, p, n)
		}
	}
}

/** Out of the tie, over and down. All guides share one centre line and keep their place in its cross-section. */
function tail(layer, field, style, block) {
	const { samples } = layer
	const { position, direction, radius, bulge } = style.tie
	const step = layer.length / (samples - 1)

	// The centre line stays in the vertical plane through the tie's direction, so `across` is constant.
	const [dx, dy, dz] = direction
	const heading = new Vector3(dx, 0, dz)
	if (heading.lengthSq() < 1e-6) heading.set(0, 0, -1)
	heading.normalize()
	const across = new Vector3(-heading.z, 0, heading.x)
	const up = new Vector3()
	const start = Math.atan2(dy, Math.hypot(dx, dz))
	const line = new Float32Array(samples * 3)
	p.fromArray(position)
	for (let j = 0; j < samples; j++) {
		p.toArray(line, j * 3)
		p.addScaledVector(slope(j + 0.5), step)
	}

	// Direction of the centre line after j steps: gravity turns it from the tie's direction to straight down.
	function slope(j) {
		const angle = lerp(-Math.PI / 2, start, Math.exp((-j * step * layer.gravity) / 3.8))
		return t.copy(heading).multiplyScalar(Math.cos(angle)).setY(Math.sin(angle))
	}

	return (g, roots) => {
		const place = roots.position[g * 3] // 0 = core, 1 = surface
		const turn = roots.position[g * 3 + 1]
		const length = 1 - Math.min(layer.randomness * (0.3 + 1.5 * place * place) * hash(block.id[g], 1), 0.7) // the core is longest: pointed tail
		const loose = 1 + layer.randomness * (hash(block.id[g], 2) - 0.4)
		for (let j = 0; j < samples; j++) {
			const u = (j / (samples - 1)) * length
			const at = u * (samples - 1)
			const i = Math.min(Math.floor(at), samples - 2)
			for (let a = 0; a < 3; a++) p.setComponent(a, lerp(line[i * 3 + a], line[i * 3 + 3 + a], at - i))
			up.crossVectors(across, slope(at))
			const spread = layer.spread * lerp(radius, bulge * loose, smoothstep(u, 0, 0.3)) * lerp(1, 0.35, smoothstep(u, 0.55, 1))
			n.copy(across).multiplyScalar(Math.cos(turn)).addScaledVector(up, Math.sin(turn))
			if (!layer.braid) p.addScaledVector(n, place * spread)
			write(block, g, j, p, n)
		}
	}
}

/** Around the tie: a band of hair that hides where everything meets. */
function wrap(layer, field, style, block) {
	const { samples } = layer
	const axis = new Vector3(...style.tie.direction).normalize()
	const across = new Vector3(axis.z, 0, -axis.x)
	if (across.lengthSq() < 1e-6) across.set(1, 0, 0)
	across.normalize()
	const up = new Vector3().crossVectors(across, axis)
	return (g, roots) => {
		const along = (roots.position[g * 3] - 0.5) * 2 * layer.lift
		const radius = style.tie.radius * lerp(1.1, 1.3, hash(block.id[g], 1))
		for (let j = 0; j < samples; j++) {
			const turn = roots.position[g * 3 + 1] + (j / (samples - 1)) * TAU
			n.copy(across).multiplyScalar(Math.cos(turn)).addScaledVector(up, Math.sin(turn))
			p.fromArray(style.tie.position).addScaledVector(axis, along).addScaledVector(n, radius)
			write(block, g, j, p, n)
		}
	}
}

/**
 * A bun: a rope of hair, twisted once every `pitch` cm, that comes out of the tie and winds around it, first outside at the foot, then
 * over a dome of the radius `bulge` to the middle on top. Longer hair makes more turns, until the dome is full.
 */
function bun(layer, field, style, block) {
	const { samples } = layer
	const { position, direction, bulge } = style.tie
	const axis = new Vector3(...direction).normalize()
	const across = new Vector3(axis.z, 0, -axis.x)
	if (across.lengthSq() < 1e-6) across.set(1, 0, 0)
	across.normalize()
	const up = new Vector3().crossVectors(across, axis)
	const rope = bulge * 0.32 // its radius
	const outside = bulge - rope
	const closer = (1.55 * rope) / TAU // cm by which it comes nearer to the middle per radian: turns lie side by side, half sunk
	const inmost = 0.3 * rope // so close to the middle it stays for the last turn, or a hole would be left there
	const most = Math.min((outside - inmost) / closer + 1.5 * TAU, layer.length / (outside * 0.6))
	/** The middle of the rope after `turned` radians. */
	const middle = (turned, out) => {
		const wound = Math.max(outside - closer * Math.max(turned - TAU, 0), inmost) // first once around, over its own beginning
		const ring = wound * smoothstep(turned, 0, 0.6)
		const high = 0.8 * Math.sqrt(Math.max(bulge * bulge - (wound + rope * 0.8) ** 2, 0)) - 0.3 * bulge // its foot sits around the tie
		return out
			.fromArray(position)
			.addScaledVector(axis, high)
			.addScaledVector(across, Math.cos(turned) * ring)
			.addScaledVector(up, Math.sin(turned) * ring)
	}
	const foot = new Vector3(...position)

	return (g, roots) => {
		const deep = rope * layer.spread * lerp(0.6, 1, roots.position[g * 3]) * lerp(1, 0.8 + 0.5 * hash(block.id[g], 1), Math.min(layer.randomness, 1))
		const begin = hash(block.id[g], 2) * 0.03
		const end = 1 - hash(block.id[g], 3) * 0.12 // hair does not end all in one place
		let travelled = 0
		for (let j = 0; j < samples; j++) {
			const turned = lerp(begin, end, j / (samples - 1)) * most
			middle(turned, p)
			middle(turned + 0.02, t)
				.sub(p)
				.normalize()
			n.subVectors(p, foot).normalize()
			side.crossVectors(t, n).normalize()
			n.crossVectors(side, t)
			if (j) travelled += p.distanceTo(previous)
			previous.copy(p)
			const around = roots.position[g * 3 + 1] + (travelled / layer.pitch) * TAU
			n.multiplyScalar(Math.cos(around)).addScaledVector(side, Math.sin(around))
			// Thinner at both ends: the second turn hides the beginning
			p.addScaledVector(n, deep * lerp(0.65, 1, smoothstep(turned, 0, TAU)) * lerp(1, 0.75, smoothstep(turned / most, 0.75, 1)))
			write(block, g, j, p, n)
		}
	}
}

/** Roots at the tie instead of on the scalp: evenly over a disc, as (distance from the core 0 to 1, angle). */
function tieRoots(count, seed) {
	const roots = { count, position: new Float32Array(count * 3), id: new Uint32Array(count) }
	for (let i = 0; i < count; i++) {
		roots.id[i] = i + seed * 7919
		roots.position[i * 3] = Math.sqrt(hash(roots.id[i], 20))
		roots.position[i * 3 + 1] = hash(roots.id[i], 21) * TAU
	}
	return roots
}

/** Step by step from the root: away from the crown over the scalp, then down. */
function fall(layer, field, style, block) {
	const { samples } = layer
	const crown = new Vector3()
	const line = layer.parting ? partingLine(layer, field) : null
	const combed = layer.comb ? combing(layer, line) : null
	let beside = 0 // on which side of the parting the hair grows
	let here = null // what the combing says about the place where the hair is now
	let held = 1 // how much the head still leads it there; 0 = it just hangs
	const own = new Vector3() // where a hair goes if combing leaves it open
	const phase = style.seed * 1.7
	const hangs = layer.hang > -Infinity
	const away = [0, 0, 0]

	return (g, roots) => {
		const id = block.id[g]
		const thinned = layer.thin ? lerp(0.35, 1, smoothstep(roots.inside[g], 0, layer.thin)) : 1
		const faded = layer.length > FADED ? Math.max(layer.length * roots.full[g], FADED * 0.8) : layer.length * lerp(0.3, 1, roots.full[g])
		const lift = layer.lift * lerp(1, lerp(0.5, 1.4, hash(id, 2)), Math.min(layer.randomness, 1))
		p.fromArray(roots.position, g * 3)
		n.subVectors(p, field.center)
		block.away[g] = line ? Math.abs(line.distance(n)) : n.angleTo(field.crown) * n.length()
		if (combed) {
			n.normalize()
			own.set(hash(id, 13) - 0.5, hash(id, 14) - 0.5, hash(id, 15) - 0.5).multiplyScalar(2)
		} else n.fromArray(roots.normal, g * 3)
		// Every hair parts at its own point near the crown, and the closer it grows to it, the more these points scatter: hair
		// then crosses over the crown. Parting at one point would leave a bald star there.
		const parting = Math.min(layer.randomness, 1) * 0.9 + 0.7 * smoothstep(n.dot(field.crown), 0.86, 1)
		crown
			.set(hash(id, 13) - 0.5, hash(id, 14) - 0.5, hash(id, 15) - 0.5)
			.multiplyScalar(parting)
			.add(field.crown)
			.normalize()
		if (line) {
			// Hair leaves a parting at a right angle, from the point beside its root, and never crosses it. Behind the end of the line
			// it fans out, a little irregularly. Nothing may lie across the rest: in motion it would come loose.
			n.subVectors(p, field.center)
			const off = line.distance(n)
			const forward = line.beside(n.normalize(), crown)
			beside = forward ? Math.sign(off) : 0
			if (Math.abs(off) < BESIDE) {
				// This hair starts on the line itself, a hair's breadth to the other side: both sides meet without a gap.
				q.subVectors(n, crown).normalize()
				n.copy(crown).addScaledVector(q, -0.02).normalize()
				p.copy(n)
					.multiplyScalar(field.radius(n.x, n.y, n.z))
					.add(field.center)
				crown.addScaledVector(q, -0.06).normalize()
			}
			if (!forward) crown.addScaledVector(line.left, (hash(id, 13) - 0.5) * 0.3).normalize()
		}
		flow(target)
		const stand = here ? here.stand : layer.stand
		const length = thinned * faded * (here ? here.length : 1) * lerp(1, 0.45 + 0.7 * hash(id, 1), Math.min(layer.randomness, 1))
		const step = length / (samples - 1)
		const turn = 1 - Math.exp(-step / layer.stiffness)
		target.x += (hash(id, 3) - 0.5) * layer.randomness
		target.y += (hash(id, 4) - 0.5) * layer.randomness
		target.z += (hash(id, 5) - 0.5) * layer.randomness
		t.copy(target)
			.multiplyScalar(1 - stand)
			.addScaledVector(n, stand)
			.normalize()

		for (let j = 0; j < samples; j++) {
			write(block, g, j, p, n)
			previous.copy(p)
			p.addScaledVector(t, step)
			// Hair that lies comes to its lift gently, over most of its length; hair that stands up rises as fast as it grows.
			let height = lift * (1 - Math.exp((-4 * (j + 1)) / samples))
			if (here) height = here.lift * lerp(height, lift * Math.tanh(((j + 1) * step) / (lift * here.lift)), stand)
			pushOut(p, field, height)
			if (hangs) {
				// Hair that reaches a shoulder slides over it, to the front or the back rather than along it to the arm.
				const inside = REST - field.body(p.x, p.y, p.z, away)
				q.fromArray(away)
				q.x *= 0.3
				if (inside > 0) p.addScaledVector(q, inside / Math.max(q.dot(normal.fromArray(away)), 0.3))
			}
			n.subVectors(p, field.center)
			if (layer.hug) {
				// Pull hair that floats off back in, but only down to a ball: a full hairstyle does not follow the neck.
				const above = n.length() - Math.max(field.radius(n.x, n.y, n.z) + height, layer.ball)
				if (above > 0) p.addScaledVector(n, (-above * layer.hug * held) / n.length())
			}
			n.normalize()
			t.subVectors(p, previous).normalize()
			t.lerp(flow(target), turn).normalize()
		}
	}

	// Where hair wants to go at p: over the scalp away from the crown, down and `sweep` back, wandering by `swirl`.
	function flow(out) {
		out.copy(crown).addScaledVector(n, -crown.dot(n)).negate()
		out.divideScalar(Math.max(out.length(), layer.parting ? 1e-3 : 0.2)) // next to a parting line, every hair takes a side
		held = hangs ? smoothstep(p.y - field.center.y, layer.hang - 4, layer.hang + 4) : 1
		out.multiplyScalar(held)
		out.y -= layer.gravity * 0.8
		out.z -= layer.sweep * held
		if (combed) {
			// Combing takes the place of nearly all that, gravity included, but it stays on the scalp.
			here = combed(n, beside)
			const { to, share } = here
			// Where two directions meet head-on, as at the crown, they cancel out: every hair goes its own way there and covers the gap.
			const torn = 1 - to.addScaledVector(n, -to.dot(n)).length() / (0.3 * share)
			if (torn > 0 && share) to.addScaledVector(own, torn).addScaledVector(n, -to.dot(n))
			if (to.lengthSq() > 1e-6) out.normalize().lerp(to.normalize(), share * held * 0.9)
		}
		if (layer.swirl) {
			const k = TAU / layer.swirlSize
			const wander = Math.sin(p.x * k + 1.9 * Math.sin(p.y * k * 0.8 + phase)) + Math.sin(p.z * k * 0.9 + 1.7 * Math.sin(p.x * k * 0.85 - phase))
			const whorl = 1.6 * smoothstep(crown.dot(n), 0.8, 1) // hair turns around the crown instead of radiating from it
			out.applyAxisAngle(n, (wander + whorl) * layer.swirl)
		}
		return out.normalize()
	}
}

function write(block, g, j, point, normal) {
	const o = (g * block.samples + j) * 3
	point.toArray(block.position, o)
	normal.toArray(block.normal, o)
}

// ---- steps shared by all paths ----

/**
 * Cuts hair off at a height, a little ragged, and spreads the remaining length over all samples again. Hanging hair is cut as if nothing
 * were below it: what lies on a shoulder has the length of its neighbours, although it is not as low.
 */
function trim(block, middle) {
	const { count, samples, id, layer, position } = block
	const line = new Float32Array(samples * 3)
	for (let g = 0; g < count; g++) {
		const level = middle + layer.cut + (hash(id[g], 12) - 0.5) * layer.randomness * 5
		const start = g * samples * 3
		const last = (samples - 1) * 3
		let end = 0
		let low = position[start + 1] // how low it would hang
		while (end < last && (low > level || end < last * 0.12)) {
			end += 3
			const o = start + end
			const free = layer.hang > -Infinity && position[o + 1] < middle
			low = free ? low - Math.hypot(position[o] - position[o - 3], position[o + 1] - position[o - 2], position[o + 2] - position[o - 1]) : position[o + 1]
		}
		if (end === last) continue
		for (const array of [block.position, block.normal]) {
			line.set(array.subarray(start, start + samples * 3))
			for (let j = 1; j < samples; j++) {
				const at = ((j / (samples - 1)) * end) / 3
				const i = Math.min(Math.floor(at), samples - 2)
				for (let a = 0; a < 3; a++) array[start + j * 3 + a] = lerp(line[i * 3 + a], line[i * 3 + 3 + a], at - i)
			}
		}
	}
}

/**
 * Groups guides around evenly spread centres and pulls each towards its centre, more so towards the tip.
 *
 * ponytail: compares every guide with every centre; fine up to a few hundred clumps, use a hash grid as in roots.js for
 * more.
 */
function gatherClumps(block, layer) {
	const { count, samples, position, clump, id } = block
	const key = Math.round((samples - 1) * 0.35) // compare guides where they have spread out
	const hangs = layer.hang > -Infinity
	const centres = []
	const limit = layer.clumpSize * layer.clumpSize
	const apart = (a, b, j) => {
		const o = (a * samples + j) * 3
		const k = (b * samples + j) * 3
		return (position[k] - position[o]) ** 2 + (position[k + 1] - position[o + 1]) ** 2 + (position[k + 2] - position[o + 2]) ** 2
	}
	for (let g = 0; g < count; g++) {
		let best = Infinity
		for (let c = 0; c < centres.length; c++) {
			let d = apart(g, centres[c], key)
			// Hair on both sides of a shoulder is no clump: the tips may lie twice as far apart, not more.
			if (hangs && d < best) d = Math.max(d, apart(g, centres[c], samples - 1) / 4)
			if (d < best) {
				best = d
				clump[g] = centres[c]
			}
		}
		if (best <= limit) continue
		clump[g] = g
		centres.push(g)
	}
	if (!layer.clump) return
	for (let g = 0; g < count; g++) {
		const centre = clump[g]
		if (centre === g) continue
		const pull = layer.clump * lerp(0.6, 1, hash(id[g], 6))
		for (let j = 1; j < samples; j++) {
			const amount = pull * (j / (samples - 1)) ** 1.3
			for (let a = 0; a < 3; a++) {
				const o = (g * samples + j) * 3 + a
				position[o] += (position[(centre * samples + j) * 3 + a] - position[o]) * amount
			}
		}
	}
}

/**
 * Plaits a tail. Its three locks take turns to cross over the middle, each to the other side and back within `braid` cm. Close to the end a
 * band holds them together, and hair is loose below it. Physics knows only the centre line: a plait moves as one rope.
 */
function weave({ count, samples, position, normal, id, line }, layer, { tie }) {
	const across = new Vector3(-tie.direction[2], 0, tie.direction[0])
	if (across.lengthSq() < 1e-6) across.set(1, 0, 0)
	across.normalize()
	const up = new Vector3()
	const middle = new Vector3()
	const band = layer.length - 5
	for (let g = 0; g < count; g++) {
		const turn = hash(id[g], 5) * TAU
		const out = layer.spread * lerp(0.7, 1, hash(id[g], 6))
		let travelled = 0
		for (let j = 0; j < samples; j++) {
			const o = (g * samples + j) * 3
			const before = j ? o - 3 : o
			const after = j < samples - 1 ? o + 3 : o
			travelled += Math.hypot(line[o] - line[before], line[o + 1] - line[before + 1], line[o + 2] - line[before + 2])
			const wide = lerp(tie.radius, tie.bulge, smoothstep(travelled, 0, 4)) * lerp(1, 0.65, travelled / layer.length)
			const loose = smoothstep(travelled, band - 3, band)
			const phase = (travelled / layer.braid + (id[g] % 3) / 3) * TAU
			const speed = TAU / layer.braid
			const x = 0.62 * wide * (1 - loose)
			const y = 0.33 * wide * (1 - loose)
			// The lock's own direction, and a frame across it
			t.set(line[after] - line[before], line[after + 1] - line[before + 1], line[after + 2] - line[before + 2]).normalize()
			up.crossVectors(t, across).normalize()
			middle
				.fromArray(line, o)
				.addScaledVector(across, x * Math.sin(phase))
				.addScaledVector(up, y * Math.sin(2 * phase))
			t.addScaledVector(across, x * speed * Math.cos(phase))
				.addScaledVector(up, 2 * y * speed * Math.cos(2 * phase))
				.normalize()
			side.crossVectors(t, up).normalize()
			n.crossVectors(side, t).multiplyScalar(Math.sin(turn)).addScaledVector(side, Math.cos(turn))
			const brush = 0.25 + 0.4 * Math.sin(Math.PI * clamp((travelled - band) / (layer.length - band), 0, 1) ** 0.7)
			middle.addScaledVector(n, out * wide * lerp(0.4, brush, loose)).toArray(position, o)
			n.toArray(normal, o)
		}
	}
}

/** Adds waves and coils around the centre line. Guides of one clump move together. */
function bend(block, layer) {
	const { wave, curl, waveLength, pitch, randomness } = layer
	if (!wave && !curl) return
	const { count, samples, position, clump, id } = block
	const line = new Float32Array(samples * 3)
	const coiled = Math.min(1, (TAU * curl) / pitch) // slope of the coil: 0 = a gentle wave, 1 = a corkscrew
	if (coiled > 0.4) block.facing = block.normal.slice()
	for (let g = 0; g < count; g++) {
		const start = g * samples * 3
		line.set(position.subarray(start, start + samples * 3))
		const shared = id[clump[g]]
		// Counted from the crown, so that waves lie side by side: neighbours have their roots at other distances from it.
		const wavePhase = hash(shared, 7) * 1.8 * Math.min(randomness * 3, 1) + (hash(id[g], 8) - 0.5) * randomness * 2.5
		const curlPhase = hash(shared, 9) * TAU + (hash(id[g], 10) - 0.5) * randomness * 4
		const size = lerp(1, 0.6 + 0.8 * hash(id[g], 11), Math.min(randomness * 2, 1))
		const turns = block.facing ? lerp(1, 0.75 + 0.55 * hash(shared, 47), Math.min(randomness * 2, 1)) / pitch : 1 / pitch // no two corkscrews are alike
		let travelled = 0
		for (let j = 1; j < samples; j++) {
			const o = j * 3
			const u = j / (samples - 1)
			travelled += Math.hypot(line[o] - line[o - 3], line[o + 1] - line[o - 2], line[o + 2] - line[o - 1])
			const next = Math.min(j + 1, samples - 1) * 3
			t.set(line[next] - line[o - 3], line[next + 1] - line[o - 2], line[next + 2] - line[o - 1]).normalize()
			n.fromArray(block.normal, start + o)
			side.crossVectors(t, n)
			if (side.lengthSq() < 1e-6) continue
			side.normalize()
			n.crossVectors(side, t)
			const a = ((block.away[g] + travelled) / waveLength) * TAU + wavePhase
			const b = travelled * turns * TAU + curlPhase
			const w = wave * size * smoothstep(u, layer.waveStart, layer.waveStart + 0.45)
			const c = curl * size * smoothstep(u, layer.curlStart, layer.curlStart + 0.2)
			const sideways = w * Math.sin(a) + c * Math.cos(b)
			const outwards = w * 0.35 * Math.cos(a) + c * Math.sin(b)
			position[start + o] += side.x * sideways + n.x * outwards
			position[start + o + 1] += side.y * sideways + n.y * outwards
			position[start + o + 2] += side.z * sideways + n.z * outwards
			if (block.facing)
				target
					.fromArray(block.normal, start + o)
					.multiplyScalar(1 - coiled)
					.addScaledVector(side, Math.cos(b))
					.addScaledVector(n, Math.sin(b))
					.normalize()
					.toArray(block.facing, start + o)
		}
	}
}

/**
 * Turns the normals of long loose hair below the jaw to point away from the neck. While hair lies on the head, away from
 * the head's centre is outwards; farther down that direction runs along the hair, and cards and light would follow it.
 */
export function turnOutward({ layer, position, normal }, { center }) {
	if (!isLong(layer)) return
	for (let o = 0; o < position.length; o += 3) {
		const amount = clamp((center.y - 3.5 - position[o + 1]) / 10, 0, 1)
		if (!amount) continue
		q.set(position[o] - center.x, 0, position[o + 2] - center.z + 2).normalize()
		n.fromArray(normal, o).lerp(q, amount).normalize().toArray(normal, o)
	}
}

/**
 * Adds `curve`: the points of the guides, eased where they bend so sharply that a card would crumple. Draped hair does on a shoulder: on the inside
 * of a bending lock it doubles back like a hairpin. Hair that is pulled to a tie does beside the ear, but being taut it only ever leaves the
 * head, and spans the dents. Strands and hands go by the guides themselves.
 */
export function ease(block, { center, body }) {
	const { layer, count, samples, position } = block
	const taut = layer.path === "gather"
	block.curve = position
	if (!taut && !isLong(layer)) return
	const sharpest = Math.cos(MathUtils.degToRad(taut ? 20 : 45)) // at one point
	const curve = (block.curve = position.slice())
	for (let g = 0; g < count; g++)
		for (let round = 0, sharp = true; sharp && round < 20; round++) {
			sharp = false
			for (let o = (g * samples + 1) * 3; o < ((g + 1) * samples - 1) * 3; o += 3) {
				p.fromArray(curve, o)
				from.fromArray(curve, o - 3)
				to.fromArray(curve, o + 3)
				t.subVectors(p, from)
				n.subVectors(to, p)
				if (t.dot(n) >= sharpest * Math.sqrt(t.lengthSq() * n.lengthSq())) continue
				if (!taut && (p.y > center.y - 9 || body(p.x, p.y, p.z) > 3)) continue // waves may be tight where nothing is in the way
				from.lerp(to, 0.5).sub(p)
				if (taut && from.dot(normal.fromArray(block.normal, o)) < 0) continue
				p.addScaledVector(from, 0.5).toArray(curve, o)
				sharp = true
			}
		}
}

/** Pushes every point that ended up inside the head back out, and hanging hair also out of the shoulders. */
function settle({ layer, position }, field) {
	for (let o = 0; o < position.length; o += 3) {
		p.fromArray(position, o)
		if (pushOut(p, field, SKIN)) p.toArray(position, o)
	}
	if (layer.hang > -Infinity) clearBody(position, field)
}

/** Pushes points out of the whole body, shoulders included. Exact, unlike the head's radius per direction. */
export function clearBody(points, field) {
	const away = [0, 0, 0]
	for (let o = 0; o < points.length; o += 3)
		for (let i = 0; i < 4; i++) {
			const inside = SKIN - field.body(points[o], points[o + 1], points[o + 2], away)
			if (inside <= 0) break
			for (let c = 0; c < 3; c++) points[o + c] += away[c] * (inside + 0.01)
		}
}

/**
 * Lifts a point to at least `height` above the surface. Moves along the surface normal, not away from the centre:
 * where the surface runs steeply (neck to shoulder) the latter would drag hair far along it.
 */
function pushOut(point, field, height) {
	for (let i = 0; i < 12; i++) {
		q.subVectors(point, field.center)
		const surface = field.radius(q.x, q.y, q.z)
		const distance = q.length()
		if (!surface || distance >= surface + height - 1e-3) return i > 0
		field.normal(q.x, q.y, q.z, normal)
		point.addScaledVector(normal, (surface + height - distance) * Math.max(normal.dot(q) / distance, 0.15))
	}
	return true
}
