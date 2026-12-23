// An arm with its hand: from "the wrist is there, the palm faces this way" to the rotation of every bone.
//
// Shoulder, elbow and wrist have an exact answer once it is known where the elbow points, and that is chosen for comfort: a
// person moves the elbow so that the wrist need not bend. All of it runs in every frame and makes no garbage.
import { MathUtils, Matrix4, Quaternion, Vector3 } from "three"

const { clamp, degToRad, euclideanModulo, lerp, radToDeg, smoothstep } = MathUtils

/** How far the joints of a person turn, in degrees. */
export const LIMITS = {
	flex: [-70, 80], // wrist, towards the back of the hand and towards the palm
	aside: [-35, 22], // wrist, towards the little finger and towards the thumb
	twist: [-85, 85], // forearm, from the thumb pointing up: palm up and palm down
	elbow: [0, 148],
	bends: [
		[-15, 90],
		[0, 105],
		[-5, 75],
	], // finger joints from the knuckle on
}

// ---- joints ----

/**
 * A bone, seen as if no bone had a rotation at rest: `q` turns it against the joint above it, along the axes of the world. So the
 * same numbers fit every skeleton, whatever axes its bones have.
 */
export function createJoint(bone, above = null) {
	return {
		bone,
		above,
		at: bone.getWorldPosition(new Vector3()), // at rest
		rest: bone.getWorldQuaternion(new Quaternion()),
		before: bone.parent.getWorldQuaternion(new Quaternion()).invert(),
		q: new Quaternion(),
		turn: new Quaternion(), // against its rest pose, in the world
		place: bone.getWorldPosition(new Vector3()), // now
	}
}

/** Makes `q` of a joint count: for the joints below it and for the bone. */
export function settle(joint) {
	const { above, bone, q, turn, place } = joint
	if (above) {
		turn.multiplyQuaternions(above.turn, q)
		place.subVectors(joint.at, above.at).applyQuaternion(above.turn).add(above.place)
	} else turn.copy(q)
	bone.quaternion.copy(joint.before).multiply(q).multiply(joint.rest)
}

const inverse = new Quaternion()

/** Turns a joint so that it stands like `turn` in the world. */
function stand(joint, turn) {
	joint.q.copy(inverse.copy(joint.above.turn).invert()).multiply(turn)
	settle(joint)
}

const [m0, m1] = [new Matrix4(), new Matrix4()]
const [X, Y, Z] = [new Vector3(), new Vector3(), new Vector3()]

function basis(m, x, y) {
	X.copy(x).normalize()
	Z.crossVectors(x, y).normalize()
	Y.crossVectors(Z, X)
	return m.makeBasis(X, Y, Z)
}

/** The rotation that takes direction x0 to x1 and, as far as that allows, y0 to y1. */
function aim(out, x0, y0, x1, y1) {
	basis(m0, x0, y0).transpose()
	return out.setFromRotationMatrix(basis(m1, x1, y1).multiply(m0))
}

const v = new Vector3()

/** The direction `d` after a turn by `angle` towards `to`, which stands at a right angle to it. */
const swing = (out, d, to, angle) => out.copy(d).multiplyScalar(Math.cos(angle)).addScaledVector(v.copy(to), Math.sin(angle))

const across = (out, x, along) => out.copy(x).addScaledVector(along, -x.dot(along)).normalize()

// ---- the pose of a hand ----

/**
 * What a hand does. Directions are unit vectors. Fingers are counted from the thumb, joints from the knuckle.
 *
 *   wrist     where it is
 *   along     where the fingers point if they are straight
 *   palm      where the palm faces
 *   bends     [finger][joint], radians towards the palm, 0 = straight
 *   spread    per finger, radians towards the thumb
 *   thumb     direction of its first bone and where its pad faces, each as shares of (thumb side, along, palm)
 */
export function createHandPose() {
	return {
		wrist: new Vector3(),
		along: new Vector3(0, 1, 0),
		palm: new Vector3(0, 0, 1),
		bends: Array.from({ length: 5 }, () => [0, 0, 0]),
		spread: [0, 0, 0, 0, 0],
		thumb: { along: new Vector3(0.62, 0.78, 0), pad: new Vector3(-0.8, 0, 0.6) },
	}
}

/** Everything of `b` with a share t, the rest from `a`. */
export function mixHandPose(a, b, t, out) {
	out.wrist.lerpVectors(a.wrist, b.wrist, t)
	out.along.lerpVectors(a.along, b.along, t).normalize()
	across(out.palm, out.palm.lerpVectors(a.palm, b.palm, t), out.along)
	for (let f = 0; f < 5; f++) {
		out.spread[f] = lerp(a.spread[f], b.spread[f], t)
		for (let i = 0; i < 3; i++) out.bends[f][i] = lerp(a.bends[f][i], b.bends[f][i], t)
	}
	out.thumb.along.lerpVectors(a.thumb.along, b.thumb.along, t).normalize()
	out.thumb.pad.lerpVectors(a.thumb.pad, b.thumb.pad, t).normalize()
	return out
}

/**
 * Directions of the three bones of a finger, and where each has its palm side, in the world. `side` is the thumb's side of the hand.
 */
export function fingerBones(pose, side, f, along, pads) {
	const { palm, bends, spread, thumb } = pose
	if (f) {
		along[0].copy(pose.along).multiplyScalar(Math.cos(spread[f])).addScaledVector(side, Math.sin(spread[f]))
		pads[0].copy(palm)
	} else {
		along[0].copy(side).multiplyScalar(thumb.along.x).addScaledVector(pose.along, thumb.along.y).addScaledVector(palm, thumb.along.z)
		pads[0].copy(side).multiplyScalar(thumb.pad.x).addScaledVector(pose.along, thumb.pad.y).addScaledVector(palm, thumb.pad.z)
		across(pads[0], pads[0], along[0])
	}
	let angle = 0
	base.copy(along[0])
	pad.copy(pads[0])
	for (let i = 0; i < 3; i++) {
		angle += bends[f][i]
		swing(along[i], base, pad, angle)
		swing(pads[i], base, pad, angle + Math.PI / 2)
	}
}
const [base, pad] = [new Vector3(), new Vector3()]

/** Distance from a place to the line between two others. */
export function apart(p, a, b) {
	X.subVectors(b, a)
	Y.subVectors(p, a)
	return Y.addScaledVector(X, -clamp(Y.dot(X) / X.lengthSq(), 0, 1)).length()
}

// ---- the arm ----

// Arms at rest, for the left side: how far the shoulders drop, the upper arm, the axis of the elbow, and what forearm, wrist and
// fingers do. Degrees; the right side is the mirror image.
const HANGING = {
	drop: 5,
	upperArm: [0.13, -1, -0.03],
	hinge: [-0.92, 0, -0.38],
	elbow: 20,
	twist: 2,
	flex: -4,
	aside: -4,
	bends: [
		[10, 14, 12],
		[22, 26, 14],
		[27, 32, 17],
		[32, 36, 19],
		[36, 38, 20],
	],
	spread: [0, 5, 1, -3, -8],
	thumb: { along: [0.45, 0.83, 0.33], pad: [-0.75, 0, 0.66] },
}

/** From how far behind it a palm or a flat finger takes hair along to its inside, and a finger of a closing hand; in cm. */
export const BEHIND = 3
export const GRASP = 0.3
/** Among the capsules of a hand (four in the palm, then three per finger, the thumb last) the first bone of the thumb: it is part of the palm. */
export const BALL = 16

const LIFT = 0.3 // share of the upper arm's rise that clavicle and shoulder take
const STEP = degToRad(6) // on the elbow's circle
const UP = new Vector3(0, 1, 0)
const AHEAD = new Vector3(0, 0, 1)

/**
 * One arm of a skeleton. `side` is 1 for the arm on the side of +X, the character's left, and -1 for the other. `joints` holds
 * createJoint() for everything from the shoulder down: { shoulder: [..], upperArm: [..], forearm: [..], wrist, fingers: [[..] x 5] }.
 * `tips` are the ends of the last finger bones at rest. `trunk(x, y, z)` is the distance to the trunk, from which the elbow
 * keeps away.
 */
export function createArm({ side, chest, joints, tips, trunk }) {
	const { shoulder, upperArm, forearm, wrist, fingers } = joints
	const every = [...shoulder, ...upperArm, ...forearm, wrist, ...fingers.flat()]
	const out = (x, y, z) => new Vector3(x * side, y, z)

	// Lengths and directions at rest. Every bone of a limb has its own direction, so that a limb of several bones becomes straight.
	const ends = (limb, end) => limb.map((joint, i) => new Vector3().subVectors((limb[i + 1] ?? end).at, joint.at))
	const parts = { upperArm: ends(upperArm, forearm[0]), forearm: ends(forearm, wrist) }
	const span = (list) => list.reduce((sum, d) => sum + d.length(), 0)
	const long = [span(parts.upperArm), span(parts.forearm)]
	const closest = Math.sqrt(long[0] ** 2 + long[1] ** 2 + 2 * long[0] * long[1] * Math.cos(degToRad(LIMITS.elbow[1] - 2))) // wrist to shoulder
	for (const d of [...parts.upperArm, ...parts.forearm]) d.normalize()
	const hinge0 = new Vector3().crossVectors(parts.upperArm.at(-1), parts.forearm[0]).normalize() // the elbow is a little bent at rest

	// The hand at rest: fingers, palm, thumb side
	const knuckles = fingers.slice(1).map(([first]) => first.at)
	const along0 = new Vector3().addVectors(knuckles[1], knuckles[2]).multiplyScalar(0.5).sub(wrist.at).normalize()
	const side0 = across(new Vector3(), new Vector3().subVectors(knuckles[0], knuckles[3]), along0)
	const palm0 = new Vector3().crossVectors(along0, side0).multiplyScalar(side)
	const bones0 = fingers.map((finger, f) => finger.map((joint, i) => new Vector3().subVectors(finger[i + 1]?.at ?? tips[f], joint.at)))
	const lengths = bones0.map((bones) => bones.map((d) => d.length()))
	for (const d of bones0.flat()) d.normalize()
	const pads0 = bones0.map((bones, f) => bones.map((d) => across(new Vector3(), f ? palm0 : v.subVectors(bones[2], bones[0]), d)))

	const angles = { flex: 0, aside: 0, twist: 0, elbow: 0, swivel: 0, strain: 0, mended: 0 } // of the last reach: degrees, the swivel in radians
	// Shoulder, way to the wrist, both limbs, axis of the elbow; the circle on which the elbow can lie; and scratch
	const [S, d, a1, a2, hinge, ring0, ring1, thumb, neutral, turned, point] = Array.from({ length: 11 }, () => new Vector3())
	const [q, r, s] = [new Quaternion(), new Quaternion(), new Quaternion()]
	const bones = Array.from({ length: 3 }, () => new Vector3())
	const pads = Array.from({ length: 3 }, () => new Vector3())
	const outside = out(0.6, -0.6, 0.55).normalize() // where an elbow points if nothing else matters
	const zero = out(1, 0, 0) // where its angle on the circle is counted from: no hand on a head lies in this direction from the shoulder
	const working = out(0.3, -1, 0.2).normalize() // about where the upper arm of a raised hand starts
	const held = createHandPose()
	// Of that circle: how far its centre is from the shoulder, its radius, and `outside` seen along its two axes. In an array, because
	// a number that closures share makes garbage whenever it changes.
	const circle = new Float64Array(4)

	/** Where the thumb's side of a hand is. */
	const thumbSide = (o, along, palm) => o.crossVectors(palm, along).multiplyScalar(side)

	/** Wrist and forearm angles for limbs along a1 and a2 and a hand like `pose`. */
	function measure(pose) {
		thumbSide(thumb, pose.along, pose.palm)
		angles.flex = radToDeg(Math.atan2(-a2.dot(pose.palm), a2.dot(pose.along)))
		angles.aside = radToDeg(Math.asin(clamp(-a2.dot(thumb), -1, 1)))
		// The forearm is in the middle of its range while the thumb points to the side to which the elbow bends.
		across(neutral, v.copy(a1).negate(), a2)
		across(turned, thumb, a2)
		angles.twist = radToDeg(Math.atan2(point.crossVectors(neutral, turned).dot(a2) * side, neutral.dot(turned)))
		return angles
	}

	const over = (value, range, soft) => Math.max(0, value - range[1] + soft, range[0] + soft - value) / soft

	/** Discomfort of the pose with the elbow at this angle on its circle; also leaves the limbs in a1 and a2. */
	function strain(pose, swivel) {
		const wide = circle[1]
		const wish0 = circle[2]
		const wish1 = circle[3]
		point
			.copy(S)
			.addScaledVector(d, circle[0])
			.addScaledVector(ring0, wide * Math.cos(swivel))
			.addScaledVector(ring1, wide * Math.sin(swivel))
		a1.subVectors(point, S).normalize()
		a2.subVectors(pose.wrist, point).normalize()
		let inside = 0 // how far elbow and forearm come too close to the trunk: between them there has to be room for a lock of hair
		if (trunk) {
			inside = Math.max(0, 5.5 - trunk(point.x, point.y, point.z))
			for (let t = 0.3; t < 0.9; t += 0.25) {
				v.lerpVectors(point, pose.wrist, t)
				inside = Math.max(inside, 6.3 - 1.3 * t - trunk(v.x, v.y, v.z))
			}
		}
		const high = Math.max(0, a1.y + 0.1) // an elbow above the shoulder is work
		const narrow = Math.max(0, 0.6 - a1.x * side) // one in front of the chest is only for small things
		const behind = Math.max(0, -0.25 - a1.z) // and no shoulder lets it go far behind the back
		const { flex, aside, twist } = measure(pose)
		return (
			(flex / 45) ** 2 +
			(aside / 16) ** 2 +
			(twist / 65) ** 2 +
			2 * high * high +
			5 * narrow * narrow +
			12 * behind * behind +
			3 * inside * inside +
			0.35 * (Math.sqrt(wish0 * wish0 + wish1 * wish1) - wish0 * Math.cos(swivel) - wish1 * Math.sin(swivel)) +
			20 * over(radToDeg(Math.acos(clamp(a1.dot(a2), -1, 1))), LIMITS.elbow, 6) ** 2 +
			20 * (over(flex, LIMITS.flex, 8) ** 2 + over(aside, LIMITS.aside, 5) ** 2 + over(twist, LIMITS.twist, 8) ** 2)
		)
	}

	/** The circle on which the elbow can lie, between the shoulder in S and the wrist. */
	function findCircle(target) {
		d.subVectors(target, S)
		const reach = clamp(d.length(), Math.abs(long[0] - long[1]) + 0.1, long[0] + long[1] - 0.05)
		d.normalize()
		across(ring0, zero, d)
		ring1.crossVectors(d, ring0).multiplyScalar(-side)
		circle[0] = (long[0] ** 2 + reach ** 2 - long[1] ** 2) / (2 * reach)
		circle[1] = Math.sqrt(Math.max(0, long[0] ** 2 - circle[0] ** 2))
		circle[2] = outside.dot(ring0)
		circle[3] = outside.dot(ring1)
	}

	/**
	 * Copies a pose to `held`, with the hand turned about the wrist wherever the wrist would bend farther than a person's. On the hair
	 * a good gesture never needs that; when a hand leaves, it is what keeps the wrist from being broken.
	 */
	function mend(pose) {
		held.along.copy(pose.along)
		held.palm.copy(pose.palm)
		held.bends = pose.bends
		held.spread = pose.spread
		held.thumb = pose.thumb
		angles.mended = 0
		// If the wrist bends both ways at once, taking off what is too much does not take off quite enough
		for (let round = 0; round < 5; round++) {
			const flex = angles.flex - clamp(angles.flex, LIMITS.flex[0], LIMITS.flex[1])
			const aside = angles.aside - clamp(angles.aside, LIMITS.aside[0], LIMITS.aside[1])
			if (Math.abs(flex) + Math.abs(aside) < 0.05) return
			swing(held.along, neutral.copy(held.along), point.copy(held.palm).negate(), degToRad(flex))
			across(held.palm, held.palm, held.along)
			thumbSide(thumb, held.along, held.palm)
			swing(held.along, neutral.copy(held.along), thumb.negate(), degToRad(aside))
			across(held.palm, held.palm, held.along)
			angles.mended += Math.abs(flex) + Math.abs(aside)
			measure(held)
		}
	}

	/** The most comfortable place of the elbow on its circle. */
	function findSwivel(pose) {
		let least = Infinity
		let best = 0
		for (let k = -20; k <= 20; k++) {
			const cost = strain(pose, k * STEP)
			if (cost >= least) continue
			least = cost
			best = k * STEP
		}
		// Between the steps: the lowest point of the parabola through this one and its neighbours
		const before = strain(pose, best - STEP)
		const after = strain(pose, best + STEP)
		const curve = before + after - 2 * least
		return curve > 1e-9 ? best + STEP * clamp((before - after) / (2 * curve), -0.5, 0.5) : best
	}

	/** Lifts and brings forward the shoulder as an upper arm in this direction asks for. */
	function raise(direction) {
		const rise = LIFT * Math.max(0, radToDeg(Math.acos(clamp(-direction.y, -1, 1))) - 25) // the first part is the arm's alone
		const forward = clamp(direction.z, 0, 1) * 10 + clamp(-direction.x * side, 0, 1) * 8
		r.setFromAxisAngle(AHEAD, degToRad(rise - HANGING.drop * (1 - smoothstep(rise, 0, 12))) * side)
		r.premultiply(q.setFromAxisAngle(UP, -degToRad(forward) * side))
		for (const joint of shoulder) {
			joint.q.identity().slerp(r, 1 / shoulder.length)
			settle(joint)
		}
		settle(upperArm[0])
		S.copy(upperArm[0].place)
	}

	/** By how much `q` is turned about an axis against `r`, in radians. Turns r around. */
	const rollBetween = (axis) => {
		s.copy(q).multiply(r.invert())
		return 2 * Math.atan2(s.x * axis.x + s.y * axis.y + s.z * axis.z, s.w)
	}

	/**
	 * Turns the upper arm into the direction a1, with the elbow bending about `hinge`. Its bones share the roll, or the sleeve would be
	 * wrung at the shoulder. Hands on a head roll it outwards by up to 190 degrees and inwards by no more than 40: so it is counted from
	 * 105 inwards to 255 outwards, and half of half a turn never flips to the other side.
	 */
	function setUpperArm() {
		upperArm.forEach((joint, i) => {
			const own = parts.upperArm[i]
			aim(q, own, hinge0, a1, hinge)
			r.setFromUnitVectors(point.copy(own).applyQuaternion(joint.above.turn), a1).multiply(joint.above.turn)
			const roll = euclideanModulo(radToDeg(rollBetween(a1)) * side + 255, 360) - 255
			stand(joint, q.setFromAxisAngle(a1, (degToRad(roll) * side) / (upperArm.length - i)).multiply(r.invert()))
		})
	}

	/** Forearm along a2 and hand in its pose. The forearm rolls along with the hand, more so towards the wrist. */
	function setForearm(pose) {
		aim(q, along0, palm0, pose.along, pose.palm)
		aim(r, parts.forearm.at(-1), hinge0, a2, hinge)
		const roll = rollBetween(a2) // from a forearm that only follows the elbow to the hand
		const turn = Math.atan2(Math.sin(roll), Math.cos(roll))
		forearm.forEach((joint, i) => {
			aim(r, parts.forearm[i], hinge0, a2, hinge)
			stand(joint, s.setFromAxisAngle(a2, (turn * (i + 0.35)) / forearm.length).multiply(r))
		})
		stand(wrist, q)
	}

	function setFingers(pose) {
		thumbSide(thumb, pose.along, pose.palm)
		for (let f = 0; f < 5; f++) {
			fingerBones(pose, thumb, f, bones, pads)
			for (let i = 0; i < 3; i++) stand(fingers[f][i], aim(q, bones0[f][i], pads0[f][i], bones[i], pads[i]))
		}
	}

	// What the hair feels of the arm: capsules between two joints, moved to the middle of the flesh around the bone. Palm and fingers
	// come first, because a flat hand presses with these only.
	const palms = fingers.slice(1).map(([knuckle]) => ({ from: wrist, to: knuckle, flat: true }))
	const digits = [1, 2, 3, 4, 0].flatMap((f) => fingers[f].map((joint, i) => ({ from: joint, to: fingers[f][i + 1], tip: tips[f] })))
	const insides = [1, 2, 3, 4, 0].flatMap((f) => pads0[f]) // where these have their pads
	const limbs = [
		...forearm.map((joint, i) => ({ from: joint, to: forearm[i + 1] ?? wrist })),
		...upperArm.map((joint, i) => ({ from: joint, to: upperArm[i + 1] ?? forearm[0] })),
		{ from: shoulder.at(-1), to: upperArm[0], top: true }, // only its upper side is ever free
	]
	const capsules = [...palms, ...digits, ...limbs].map((c) => ({ ...c, start: new Vector3(), end: new Vector3(), radius: [1, 1] }))

	/**
	 * Fits the capsules to the skin. `skin` lists [joint, place]: to which joint of this arm a vertex belongs, and where it is while the
	 * arm hangs.
	 */
	function fit(skin) {
		const ends = (c) => [c.from.place, c.to ? c.to.place : new Vector3().subVectors(c.tip, c.from.at).applyQuaternion(c.from.turn).add(c.from.place)]
		const owned = new Map(capsules.map((c) => [c, []]))
		for (const [joint, place] of skin) {
			const near = capsules.filter((c) => c.from === joint) // in the palm there are four
			const nearest = near.map((c) => [apart(place, ...ends(c)), c]).sort((a, b) => a[0] - b[0])[0]
			if (nearest) owned.get(nearest[1]).push(place)
		}
		const wholeLimb = skin.filter(([joint]) => upperArm.includes(joint) || forearm.includes(joint)).map(([, place]) => place)
		const wholePalm = palms.flatMap((_, i) => owned.get(capsules[i]))
		const outOfPalm = palm0.clone().applyQuaternion(wrist.turn)
		const acrossPalm = side0.clone().applyQuaternion(wrist.turn)
		for (const c of capsules) {
			const [a, b] = ends(c)
			const way = new Vector3().subVectors(b, a)
			const length = way.length()
			way.normalize()
			/** Middle and radius of the flesh between two shares of the way. */
			const section = (places, from, to) => {
				let rows = places.map((p) => new Vector3().subVectors(p, a)).filter((off) => off.dot(way) >= from * length && off.dot(way) <= to * length)
				for (const off of rows) off.addScaledVector(way, -off.dot(way))
				if (c.top) rows = rows.filter((off) => off.y > 0.8 * off.length())
				const middle = new Vector3()
				if (c.flat) {
					// Of the palm only the thickness counts, straight through the hand
					const deep = rows.filter((off) => Math.abs(off.dot(acrossPalm)) < 1).map((off) => off.dot(outOfPalm))
					const [low, high] = [Math.min(...deep), Math.max(...deep)]
					return [middle.copy(outOfPalm).multiplyScalar((low + high) / 2), (high - low) / 2]
				}
				if (!c.top) for (const off of rows) middle.addScaledVector(off, 1 / rows.length)
				const far = rows.map((off) => off.distanceTo(middle)).sort((x, y) => x - y)
				return [middle, far[far.length >> 1] ?? 1]
			}
			// A limb is measured at its joints, so that neighbours fit together; the short bones of a hand over each half, and then the
			// two values stand for a quarter and three quarters of the way.
			const isLimb = limbs.some(({ from }) => from === c.from) && !c.top
			const places = isLimb ? wholeLimb : c.flat ? wholePalm : owned.get(c)
			const [[m0, r0], [m1, r1]] = isLimb
				? [section(places, -0.05, 0.25), section(places, 0.8, 1.1)]
				: c.flat
					? [section(places, 0.05, 0.3), section(places, 0.75, 0.95)]
					: [section(places, -0.2, 0.5), section(places, 0.5, 1.5)]
			const slope = isLimb || c.top || c.flat ? 0 : (r1 - r0) / 2
			c.radius = [Math.max(r0 - slope, 0.4), Math.max(r1 + slope, 0.4)]
			if (!c.to) {
				// The round end of the capsule has to end with the skin, not beyond it.
				const tip = Math.max(...places.map((p) => way.dot(p) - way.dot(a)))
				b.copy(a).addScaledVector(way, Math.max(tip - c.radius[1], 0.3))
			}
			// Kept along the axes at rest, from the joint on which that end hangs
			inverse.copy(c.from.turn).invert()
			c.start.copy(m0).applyQuaternion(inverse)
			c.end.subVectors(b, c.to ? c.to.place : a)
			c.end.add(m1).applyQuaternion(inverse)
		}

		// How deep the skin lies below the bones on the palm side: at the wrist, and at every joint and tip of a finger
		const below = (offset, radius, pad) => offset.dot(pad) + radius
		const flesh = capsules.slice(0, 4)
		shape.heel = flesh.reduce((sum, { start, radius }) => sum + below(start, radius[0], palm0) / 4, 0)
		shape.radius = fingers.map((finger) => {
			const [a, b, c] = finger.map((joint) => capsules.find((capsule) => capsule.from === joint).radius)
			return [a[0], (a[1] + b[0]) / 2, (b[1] + c[0]) / 2, c[1]]
		})
		shape.depth = fingers.map((finger, f) => {
			const own = finger.map((joint) => capsules.find((c) => c.from === joint))
			const at = own.map(({ start, end, radius }, i) => [below(start, radius[0], pads0[f][i]), below(end, radius[1], pads0[f][i])])
			// The last capsule ends inside the tip, so its end lies along the bone and not beside it: only the part towards the pad counts
			return [at[0][0], (at[0][1] + at[1][0]) / 2, (at[1][1] + at[2][0]) / 2, own[2].radius[1] + own[2].start.dot(pads0[f][2])]
		})
	}

	/** The hand in its own directions: x towards the thumb, y along the fingers, z out of the palm. */
	const own = (offset) => [offset.dot(side0), offset.dot(along0), offset.dot(palm0)]
	const shape = {
		knuckles: fingers.map(([first]) => own(new Vector3().subVectors(first.at, wrist.at))), // from the wrist; the thumb first
		lengths,
		heel: 1.5,
		depth: fingers.map(() => [1, 0.8, 0.7, 0.6]),
		radius: fingers.map(() => [0.9, 0.7, 0.6, 0.5]), // of the flesh around the same joints
	}

	let hanging = [] // `q` of every joint while the arm hangs

	const arm = {
		side,
		/** How many of the capsules belong to palm and fingers. */
		flat: palms.length + digits.length,
		count: capsules.length,
		fit,

		/** Writes the capsules as they are now: 8 numbers each, one end and its radius, the other end and its radius. */
		writeCapsules(out) {
			for (let i = 0, o = 0; i < capsules.length; i++, o += 8) {
				const { from, to, start, end, radius } = capsules[i]
				v.copy(start).applyQuaternion(from.turn).add(from.place).toArray(out, o)
				v.copy(end)
					.applyQuaternion(from.turn)
					.add((to ?? from).place)
					.toArray(out, o + 4)
				out[o + 3] = radius[0]
				out[o + 7] = radius[1]
			}
			return out
		},

		/**
		 * Writes where palm and fingers press as they are now, 4 numbers per capsule: a unit vector, and how far behind the bone hair may
		 * be to be taken along. All press where the palm faces; in a hand that closes around something, every bone presses towards its own
		 * inside, but leaves outside what hangs outside.
		 */
		writeSides(out, grip) {
			for (let i = 0; i < arm.flat; i++) {
				const { from } = capsules[i]
				const own = grip && i >= palms.length && i !== BALL
				if (own) v.copy(insides[i - palms.length]).applyQuaternion(from.turn)
				else v.copy(palm0).applyQuaternion(wrist.turn)
				v.toArray(out, i * 4)
				out[i * 4 + 3] = own ? GRASP : BEHIND
			}
			return out
		},

		socket: upperArm[0].place, // where the shoulder joint is now
		elbow: forearm[0],
		joints: every,
		shape,
		wrist,
		fingers,
		angles,

		/**
		 * Brings the hand into a pose. Without `swivel`, the elbow goes where it is most comfortable; with it (radians on its circle, 0 =
		 * outwards) it goes there. Returns `angles`: flex and aside of the wrist, twist of the forearm, elbow, swivel, how
		 * uncomfortable all of that is (below 1 = easy), and by how many degrees the hand had to be turned to spare the wrist.
		 */
		reach(pose, swivel) {
			settle(chest)
			raise(working)
			let best = swivel ?? 0
			// The shoulder depends on the arm and the arm on the shoulder: twice is enough.
			for (let round = 0; round < 2; round++) {
				findCircle(pose.wrist)
				if (swivel === undefined) best = findSwivel(pose)
				strain(pose, best)
				raise(a1)
			}
			findCircle(pose.wrist)
			angles.strain = strain(pose, best)
			angles.swivel = best
			angles.elbow = radToDeg(Math.acos(clamp(a1.dot(a2), -1, 1)))
			hinge.crossVectors(a1, a2).normalize()
			mend(pose)
			setUpperArm()
			setForearm(held)
			setFingers(held)
			return angles
		},

		/**
		 * Where the elbow goes during a take, a list of poses in steps of 1/60 s: comfortable at every moment, but on a quiet way. Between
		 * two comfortable places it does not jump, it sets out in time. Returns a swivel per pose.
		 */
		plan(poses) {
			const EVERY = 5 // poses from one decision to the next
			const QUIET = 3 // cm that an elbow may go in that time without looking hasty
			const stops = Array.from({ length: Math.ceil((poses.length - 1) / EVERY) + 1 }, (_, i) => poses[Math.min(i * EVERY, poses.length - 1)])
			const table = stops.map((pose) => {
				settle(chest)
				raise(working)
				for (let round = 0; round < 2; round++) {
					findCircle(pose.wrist)
					strain(pose, findSwivel(pose))
					raise(a1)
				}
				findCircle(pose.wrist)
				return Array.from({ length: 41 }, (_, k) => {
					const cost = Math.min(strain(pose, (k - 20) * STEP), 60)
					return { cost, elbow: new Vector3().copy(S).addScaledVector(a1, long[0]), total: cost, from: 0 }
				})
			})
			for (let n = 1; n < table.length; n++)
				for (const place of table[n]) {
					let least = Infinity
					table[n - 1].forEach((other, j) => {
						const total = other.total + place.elbow.distanceToSquared(other.elbow) / QUIET ** 2
						if (total >= least) return
						least = total
						place.from = j
					})
					place.total += least
				}
			const last = table.at(-1).map(({ total }) => total)
			const best = new Array(table.length)
			for (let n = table.length - 1, k = last.indexOf(Math.min(...last)); n >= 0; n--) {
				best[n] = (k - 20) * STEP
				k = table[n][k].from
			}
			const calm = best.map((_, n) => {
				const [a, b, c] = [best[Math.max(n - 1, 0)], best[n], best[Math.min(n + 1, best.length - 1)]]
				return (a + 2 * b + c) / 4
			})
			return Float32Array.from(poses, (_, i) => {
				const at = Math.min(i / EVERY, calm.length - 1.001)
				return lerp(calm[Math.floor(at)], calm[Math.floor(at) + 1], at % 1)
			})
		},

		/**
		 * How much room is left for hair below a hand during a take: { gaps, ways }, per pose the smallest distance in cm between the flesh
		 * of palm and fingers and head, trunk or the own upper arm (negative = inside), and the direction that leads out there. Nearer to
		 * the shoulder than an elbow can bend counts as inside, too. `skin` is a field like touch.skin.
		 */
		room(poses, skin) {
			const swivels = arm.plan(poses)
			const own = capsules.length - upperArm.length - 1 // these and all after it
			const list = new Float32Array(capsules.length * 8)
			const slope = [0, 0, 0]
			const ways = poses.map(() => new Vector3())
			const gaps = poses.map((pose, n) => {
				arm.reach(pose, swivels[n])
				arm.writeCapsules(list)
				ways[n].subVectors(pose.wrist, S)
				let least = ways[n].length() - closest
				for (let h = 0; h < arm.flat * 8; h += 8)
					for (const t of [0, 0.5, 1]) {
						point.fromArray(list, h).lerp(v.fromArray(list, h + 4), t)
						const thick = lerp(list[h + 3], list[h + 7], t)
						const free = skin(point.x, point.y, point.z) - thick
						if (free < least) {
							least = free
							skin(point.x, point.y, point.z, slope)
							ways[n].fromArray(slope)
						}
						for (let o = own * 8; o < list.length; o += 8) {
							d.fromArray(list, o)
							v.fromArray(list, o + 4).sub(d)
							const share = clamp(neutral.subVectors(point, d).dot(v) / v.lengthSq(), 0, 1)
							neutral.addScaledVector(v, -share)
							const gap = neutral.length() - lerp(list[o + 3], list[o + 7], share) - thick
							if (gap >= least) continue
							least = gap
							ways[n].copy(neutral)
						}
					}
				ways[n].normalize()
				return least
			})
			return { gaps, ways }
		},

		/** The arm hangs at the side. */
		hang() {
			const { elbow, twist, flex, aside, bends, spread } = HANGING
			settle(chest)
			raise(a1.copy(out(...HANGING.upperArm)).normalize())
			across(hinge, out(...HANGING.hinge), a1)
			if (side < 0) hinge.negate() // an axis is mirrored the other way round than a direction
			swing(a2, a1, point.crossVectors(hinge, a1), degToRad(elbow))
			// The hand from the forearm on: rolled, then bent at the wrist
			const pose = createHandPose()
			across(neutral, v.copy(a1).negate(), a2)
			thumb.copy(neutral).applyAxisAngle(a2, degToRad(twist) * side)
			pose.palm.crossVectors(a2, thumb).multiplyScalar(side)
			swing(pose.along, a2, point.copy(pose.palm), degToRad(flex))
			swing(pose.along, point.copy(pose.along), thumb, degToRad(aside))
			across(pose.palm, pose.palm, pose.along)
			bends.forEach((finger, f) => finger.forEach((angle, i) => (pose.bends[f][i] = degToRad(angle))))
			spread.forEach((angle, f) => (pose.spread[f] = degToRad(angle)))
			pose.thumb.along.set(...HANGING.thumb.along).normalize()
			pose.thumb.pad.set(...HANGING.thumb.pad).normalize()
			setUpperArm()
			setForearm(pose)
			setFingers(pose)
			hanging = every.map((joint) => joint.q.clone())
		},

		/** Takes the arm back towards hanging, after reach(), by these shares from 0 to 1: shoulder and upper arm, forearm, hand. */
		relax(upper, lower, open) {
			const elbow = shoulder.length + upperArm.length
			const hand = every.length - 16
			for (let i = 0; i < every.length; i++) {
				every[i].q.slerp(hanging[i], i < elbow ? upper : i < hand ? lower : open)
				settle(every[i])
			}
		},
	}
	return arm
}
