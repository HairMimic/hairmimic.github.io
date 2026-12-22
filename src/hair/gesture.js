// How a hand strokes hair: where every joint of it is at any time. The hand itself is somebody else's business: a character's
// skeleton, or the plain capsules of the demo (hand.js).
//
// Everything is in hair space, in cm. A gesture sees the hair from one side of the head and counts from the head's centre
// outwards (h), up (u) and forwards (v), so the right hand on the right side is the mirror image of the left one.
import { MathUtils, Vector3 } from "three"

const { clamp, degToRad, lerp, smoothstep } = MathUtils
const ease = (t) => smoothstep(t, 0, 1)

/** Measurements of a hand. The defaults fit an adult woman; pass your own to createGesture(). */
export const HAND = {
	// From index to little finger: place across the knuckles (positive towards the thumb), lengths of the three bones, radius at
	// the knuckle and at the tip
	fingers: [
		{ across: 3, bones: [4.4, 2.2, 1.9], radius: [0.88, 0.68] },
		{ across: 1, bones: [4.9, 2.5, 1.9], radius: [0.9, 0.7] },
		{ across: -1, bones: [4.5, 2.4, 1.9], radius: [0.86, 0.66] },
		{ across: -2.9, bones: [3.6, 1.8, 1.7], radius: [0.75, 0.58] },
	],
	thumb: { bones: [3.6, 2.9], radius: [1.05, 0.85] },
	palm: 8.5, // wrist to knuckles
	wrist: 1.4, // radius of the palm's bones there
	knuckle: 1.05, // and at the knuckles
	forearm: 24,
	arm: [2.4, 3.8], // radius of the forearm at the wrist and near the elbow
}

/** Room for the joints of one hand; at() fills it. All points are Vector3 in hair space. */
export function createJoints() {
	const all = Array.from({ length: 21 }, () => new Vector3())
	return {
		all, // every point below in one list
		elbow: all[0], // where the forearm comes from
		wrist: all[1],
		thumb: all.slice(2, 5), // base, joint, tip
		fingers: [5, 9, 13, 17].map((i) => all.slice(i, i + 4)), // knuckle, two joints, tip; index finger first
		press: new Vector3(), // unit vector towards which the palm presses
		flat: false, // whether it presses with the whole hand, one-sided, or reaches between the strands
	}
}

/** Capsules per hand: 4 in the palm, 2 per finger, 2 for the thumb, and last the forearm. */
export const HAND_CAPSULES = 15

/**
 * Turns joints into capsules for the physics: 8 numbers each in `out`. All but the last one, the forearm, may be one-sided.
 * Runs in every frame, so like the gestures below it makes no garbage: plain loops, no closures.
 */
export function handCapsules(joints, hand = HAND, out = new Float32Array(HAND_CAPSULES * 8)) {
	let o = 0
	for (let i = 0; i < 4; i++) {
		const [knuckle, middle, , tip] = joints.fingers[i]
		const { radius } = hand.fingers[i]
		joints.wrist.toArray(out, o)
		out[o + 3] = hand.wrist
		knuckle.toArray(out, o + 4)
		out[o + 7] = hand.knuckle
		knuckle.toArray(out, o + 8)
		out[o + 11] = radius[0]
		middle.toArray(out, o + 12)
		out[o + 15] = out[o + 19] = (radius[0] + radius[1]) / 2
		middle.toArray(out, o + 16)
		tip.toArray(out, o + 20)
		out[o + 23] = radius[1]
		o += 24
	}
	const { radius } = hand.thumb
	joints.thumb[0].toArray(out, o)
	out[o + 3] = radius[0]
	joints.thumb[1].toArray(out, o + 4)
	out[o + 7] = out[o + 11] = (radius[0] + radius[1]) / 2
	joints.thumb[1].toArray(out, o + 8)
	joints.thumb[2].toArray(out, o + 12)
	out[o + 15] = radius[1]
	joints.wrist.toArray(out, o + 16)
	out[o + 19] = hand.arm[0]
	joints.elbow.toArray(out, o + 20)
	out[o + 23] = hand.arm[1]
	return out
}

// ---- what a hand feels ----

const CELL = 2 // cm
const [LOW, HIGH] = [-40, 20] // cm above the head's centre
const [BACK, FRONT] = [-20, 20] // cm in front of it
const ROWS = (HIGH - LOW) / CELL + 1
const COLUMNS = (FRONT - BACK) / CELL + 1

/**
 * The outer surface of the hair on one side of the head, as heights over a grid. `points` are lists of x, y, z: all guides of
 * the hairstyle in its resting pose. `distance` is the field of the body.
 */
function feelSurface(points, distance, center, side) {
	const heights = Array.from({ length: ROWS * COLUMNS }, () => [])
	const beside = [] // how low the hair hangs where the hand passes: beside the head and in front of the shoulder, not at the nape
	// 40,000 points tell enough about a surface, however dense the hair is
	const stride = 3 * Math.max(1, Math.round(points.reduce((sum, list) => sum + list.length / 3, 0) / 40000))
	for (const list of points)
		for (let o = 0; o < list.length; o += stride) {
			const h = (list[o] - center.x) * side
			const row = Math.round((HIGH - list[o + 1] + center.y) / CELL)
			const column = Math.round((list[o + 2] - center.z - BACK) / CELL)
			if (h > 0 && row >= 0 && row < ROWS && column >= 0 && column < COLUMNS) heights[row * COLUMNS + column].push(h)
			const v = list[o + 2] - center.z
			if (h > 4 && v > -4 && v < 10) beside.push(list[o + 1] - center.y)
		}
	beside.sort((a, b) => a - b)
	const lowest = beside[Math.floor(beside.length * 0.02)] ?? 0

	const skin = new Float32Array(ROWS * COLUMNS)
	const body = new Float32Array(ROWS * COLUMNS) // 1 cm above the skin: closer than that, hair would be caught between two solids
	const hair = new Float32Array(ROWS * COLUMNS)
	for (let row = 0; row < ROWS; row++)
		for (let column = 0; column < COLUMNS; column++) {
			const u = HIGH - row * CELL
			const v = BACK + column * CELL
			// The skin: from outside inwards, in steps no longer than the way that is known to be free
			let h = 28
			while (h > 0) {
				const free = distance(center.x + h * side, center.y + u, center.z + v)
				if (free < 0.05) break
				h -= Math.min(free, 3.5)
			}
			const at = row * COLUMNS + column
			skin[at] = Math.max(h, 0)
			body[at] = skin[at] && skin[at] + 1
			// The hair: where nine tenths of it, here and next door, lie below the hand
			const near = []
			for (let a = Math.max(row - 1, 0); a <= Math.min(row + 1, ROWS - 1); a++)
				for (let b = Math.max(column - 1, 0); b <= Math.min(column + 1, COLUMNS - 1); b++) for (const height of heights[a * COLUMNS + b]) near.push(height)
			near.sort((a, b) => a - b)
			const top = near.length > 8 ? near[Math.floor(near.length * 0.9)] : 0
			hair[at] = Math.max(top, body[at])
		}
	for (let pass = 0; pass < 4; pass++) smooth(hair, body)
	// Below a shoulder a hand does not dive in again: it comes back by no more than a third of the way down.
	for (let at = COLUMNS; at < hair.length; at++) hair[at] = Math.max(hair[at], hair[at - COLUMNS] - CELL / 3)

	// What the fingers must not reach: the highest skin within the next 6 cm of the way down, so that they draw back in time
	const ahead = skin.map((_, i) => Math.max(...[0, 1, 2, 3].map((n) => skin[Math.min(i + n * COLUMNS, (ROWS - 1) * COLUMNS + (i % COLUMNS))])))
	for (let pass = 0; pass < 3; pass++) smooth(ahead, skin)

	const read = (table, u, v) => {
		const row = clamp((HIGH - u) / CELL, 0, ROWS - 1.001)
		const column = clamp((v - BACK) / CELL, 0, COLUMNS - 1.001)
		const o = Math.floor(row) * COLUMNS + Math.floor(column)
		const b = column % 1
		return lerp(lerp(table[o], table[o + 1], b), lerp(table[o + COLUMNS], table[o + COLUMNS + 1], b), row % 1)
	}
	return { hair: (u, v) => read(hair, u, v), ahead: (u, v) => read(ahead, u, v), lowest }
}

/** Averages every cell with its neighbours, leaving out empty ones, but never goes below `floor`. */
function smooth(table, floor) {
	const old = table.slice()
	for (let row = 0; row < ROWS; row++)
		for (let column = 0; column < COLUMNS; column++) {
			let sum = 0
			let count = 0
			for (let a = Math.max(row - 1, 0); a <= Math.min(row + 1, ROWS - 1); a++)
				for (let b = Math.max(column - 1, 0); b <= Math.min(column + 1, COLUMNS - 1); b++) {
					if (!old[a * COLUMNS + b]) continue
					sum += old[a * COLUMNS + b]
					count++
				}
			const at = row * COLUMNS + column
			table[at] = Math.max(count ? sum / count : 0, floor[at])
		}
}

// ---- gestures ----

const APPROACH = 0.5 // s to come and to go
const SPEED = 23 // cm/s on average
const PRESS = 0.8 // cm that a flat hand sinks into the hair
const DEPTH = 4.5 // cm that combing fingers reach into it, at most
const LEAN = 4.5 // degrees that the head leans towards the hand

// The joints bend towards the palm, up to these angles, and hardly the other way.
const BEND = [90, 100, 70].map(degToRad)

/** The ways to touch hair. Each gets the surface and the hand and returns where the way ends and how the joints lie on it. */
export const GESTURES = { stroke, comb }

/**
 * Prepares a gesture for a hairstyle at rest.
 *
 *   name      a key of GESTURES
 *   points    lists of x, y, z with all the hair, for example system.blocks.map((block) => block.position)
 *   field     the head field from createHeadField()
 *   side      1 = the side of +X, with the left hand; -1 = the other side, with the right one
 *   hand      measurements like HAND
 *
 * Returns { duration, at(t, joints), lean(t) }. at() fills the joints for a time and returns false while there is no hand.
 * lean() is how far the head leans towards the hand, as the angle to add to its roll.
 */
export function createGesture(name, { points, field, side = 1, hand = HAND }) {
	if (!GESTURES[name]) throw new Error(`Unknown gesture "${name}". Use one of: ${Object.keys(GESTURES).join(", ")}`)
	const surface = feelSurface(points, field.body, field.center, side)
	const { top, bottom, place } = GESTURES[name](surface, hand)
	const way = Math.max(0.6, (top - bottom) / SPEED)
	const duration = APPROACH + way + APPROACH
	return {
		duration,

		at(t, joints) {
			if (t < 0 || t >= duration) return false
			const u = lerp(top, bottom, ease((t - APPROACH) / way))
			const away = 14 * (1 - ease(t / APPROACH)) + 22 * ease((t - APPROACH - way) / APPROACH)
			place(u, away, joints)
			for (let i = 0; i < joints.all.length; i++) {
				const point = joints.all[i]
				point.set(field.center.x + point.x * side, field.center.y + point.y, field.center.z + point.z)
			}
			joints.press.x *= side
			return true
		},

		lean: (t) => -side * degToRad(LEAN) * ease(t / (APPROACH * 1.6)) * (1 - ease((t - duration + APPROACH) / (APPROACH * 1.6))),
	}
}

const [p, d, before, across, palm, n] = Array.from({ length: 6 }, () => new Vector3())

/**
 * The flat hand lies on the hair and glides from the temple down to the tips. It comes from the front: fingers point to the
 * back, the thumb down. Every joint lies on the surface of the hair, sunk in a little.
 */
function stroke({ hair, ahead, lowest }, hand) {
	const fingers = new Vector3(0, 0.27, -0.96) // the way they point
	const thumb = new Vector3(0, -0.96, -0.27) // the side of the thumb
	const height = (u, v) => hair(u, v) - PRESS
	let knuckles = 0 // cm in front of the head's centre
	let level = 0 // height of the surface under them

	/**
	 * Puts a point on the surface of the hair, `radius` above it. In front of the hair there is nothing to lie on: there the hand
	 * stays level, or wrist and thumb would sink in and push the hair at the temple over the face.
	 */
	const lay = (point, radius, away) => point.setX(Math.max(height(point.y, point.z), point.z > knuckles ? level : 0) + radius + away)

	return {
		top: 5.5,
		bottom: clamp(lowest + 1, -36, 0),
		place(u, away, joints) {
			joints.flat = true
			// Long hair falls in front of the shoulder, and the hand goes with it
			knuckles = lerp(4.5, 9, smoothstep(-u, 7, 21))
			level = height(u, knuckles)
			// The palm presses against the surface under the fingers' first bones
			const [e, v] = [1.5, knuckles - 3.5]
			n.set(1, -(hair(u + e, v) - hair(u - e, v)) / (2 * e), -(hair(u, v + e) - hair(u, v - e)) / (2 * e)).normalize()
			joints.press.copy(n).negate()

			lay(joints.wrist.set(0, u, knuckles).addScaledVector(fingers, -hand.palm), hand.knuckle + 1.2, away)
			for (let i = 0; i < 4; i++) {
				const points = joints.fingers[i]
				const { across: offset, bones, radius } = hand.fingers[i]
				lay(points[0].set(0, u, knuckles).addScaledVector(thumb, offset), hand.knuckle, away)
				before.subVectors(points[0], joints.wrist).normalize()
				for (let k = 0; k < 3; k++) {
					lay(p.copy(points[k]).addScaledVector(fingers, bones[k]), lerp(radius[0], radius[1], (k + 1) / 3), away)
					bend(points[k], p, bones[k], k, n, points[k + 1])
				}
			}
			const [base, joint, tip] = joints.thumb
			const [first, second] = hand.thumb.bones
			lay(
				base
					.set(0, u, knuckles)
					.addScaledVector(thumb, 2.6)
					.addScaledVector(fingers, -hand.palm * 0.74),
				hand.thumb.radius[0],
				away
			)
			lay(
				p
					.copy(base)
					.addScaledVector(thumb, first * 0.55)
					.addScaledVector(fingers, first * 0.83),
				hand.thumb.radius[0],
				away
			)
			joint.subVectors(p, base).setLength(first).add(base)
			lay(
				p
					.copy(joint)
					.addScaledVector(thumb, second * 0.16)
					.addScaledVector(fingers, second * 0.98),
				hand.thumb.radius[1],
				away
			)
			tip.subVectors(p, joint).setLength(second).add(joint)
			// Fingers do not bend backwards. Where the body comes out farther than the knuckles, the whole hand lifts off to get past.
			let lift = 0
			for (let i = 0; i < 4; i++)
				for (let k = 0; k < 4; k++) {
					const { x, y, z } = joints.fingers[i][k]
					lift = Math.max(lift, ahead(y, z) + hand.knuckle + 0.3 + away - x)
				}
			for (let i = 0; i < joints.all.length; i++) joints.all[i].x += lift
			joints.elbow.set(0.5, -0.42, 1).normalize().multiplyScalar(hand.forearm).add(joints.wrist)
		},
	}
}

/**
 * From joint `a` a bone of this length towards `wanted`, bent against the bone before by no more than a finger can. `n` points
 * out of the back of the hand. Writes the next joint; `before` holds the direction of the last bone.
 */
function bend(a, wanted, length, k, n, out) {
	d.subVectors(wanted, a).normalize()
	across.crossVectors(n, before).normalize() // the axis: positive angles bend towards the palm
	palm.crossVectors(across, before)
	const angle = Math.atan2(d.dot(palm), d.dot(before))
	const allowed = clamp(angle, -0.05, BEND[k])
	if (allowed !== angle) {
		const aside = d.dot(across)
		d.copy(before)
			.multiplyScalar(Math.cos(allowed))
			.addScaledVector(palm, Math.sin(allowed))
			.multiplyScalar(Math.sqrt(Math.max(0, 1 - aside * aside)))
			.addScaledVector(across, aside)
	}
	before.copy(d)
	out.copy(a).addScaledVector(d, length)
}

/**
 * The fingers reach into the hair and are drawn down through it: strands pass between them. The hand comes from outside and
 * below, the palm faces the head and the shoulder, and the little finger is in front. The way ends above the shoulder, because
 * hair combed over it is caught behind.
 */
function comb({ hair, ahead, lowest }, hand) {
	const TIPS = -0.5 // cm in front of the head's centre
	const SLANT = degToRad(38) // the fingers point in and back: straight in, they would hardly get into the thin hair at the side
	const [out, front] = [Math.cos(SLANT), Math.sin(SLANT)]
	const spread = new Vector3(front, 0, -out) // from finger to finger, towards the thumb
	/** Direction from a fingertip outwards along the hand, falling by this much. */
	const along = (fall) => d.set(out, -fall, front).normalize()
	/** How far in a fingertip may go: DEPTH into the hair, but not onto the skin. */
	const reach = (u, v, radius) => Math.max(hair(u, v) - DEPTH, ahead(u, v) + radius + 0.3)
	// The way ends with the hair, and at the latest where a shoulder would push the fingers out of it
	let bottom = 0
	while (bottom > lowest + 1 && (bottom > -4 || hair(bottom - 1, TIPS) - reach(bottom - 1, TIPS, 0.7) > 0.3)) bottom -= 0.5

	return {
		top: 5.5,
		bottom,
		place(u, away, joints) {
			joints.flat = false
			joints.press.set(-1, 0, 0)
			joints.wrist.set(0, 0, 0)
			for (let i = 0; i < 4; i++) {
				const { across: offset, bones, radius } = hand.fingers[i]
				const [knuckle, second, third, tip] = joints.fingers[i]
				tip.set(0, u, TIPS).addScaledVector(spread, offset * 1.12)
				tip.x = reach(tip.y, tip.z, radius[1]) + away
				third.copy(tip).addScaledVector(along(-0.05), bones[2])
				second.copy(third).addScaledVector(along(0.1), bones[1])
				knuckle.copy(second).addScaledVector(along(0.32), bones[0])
				joints.wrist.add(along(0.55).multiplyScalar(hand.palm).add(knuckle).multiplyScalar(0.25))
			}
			const [base, joint, tip] = joints.thumb
			base.copy(joints.wrist).addScaledVector(along(0.55), -2.6).addScaledVector(spread, 2.4)
			joint
				.copy(base)
				.addScaledVector(along(0.75), -hand.thumb.bones[0] * 0.8)
				.addScaledVector(spread, hand.thumb.bones[0] * 0.6)
			tip.copy(joint).addScaledVector(along(0.6), -hand.thumb.bones[1])
			joints.elbow.set(0.72, -0.62, 0.3).normalize().multiplyScalar(hand.forearm).add(joints.wrist)
		},
	}
}
