// How a hand touches hair. A gesture says where the palm goes and which way the fingers point; from that and from the surface of the
// hair, createGesture() works out the pose of a real hand for every moment, like a recording. Whose hand it is does not matter here:
// a character plays it with its arm (character.js), the bust with a plain hand (hand.js).
//
// Everything is in hair space, in cm, for a head at rest.
import { MathUtils, Vector3 } from "three"
import { apart, createHandPose, fingerBones, LIMITS, mixHandPose } from "./arm.js"

const { clamp, degToRad, lerp, smoothstep } = MathUtils
const ease = (t) => smoothstep(t, 0, 1)

/** The shape of a hand, as an arm of a character gives it (arm.js): an adult woman's, for hands without an arm. */
export const HAND = {
	knuckles: [
		[2.54, 3.13, 0.29],
		[3.28, 9.14, 0.42],
		[0.89, 9.25, 0],
		[-0.89, 8.92, 0],
		[-2.66, 8.25, 0.42],
	],
	lengths: [
		[2.84, 3.28, 2.62],
		[2.36, 2.1, 2.52],
		[3.11, 2.54, 2.5],
		[2.74, 2.25, 2.47],
		[1.94, 1.44, 1.81],
	],
	heel: 2.06,
	depth: [
		[0.72, 1.2, 1.2, 0.8],
		[1.45, 1.3, 1.04, 0.6],
		[1.84, 1.34, 1, 0.51],
		[1.54, 1.21, 0.91, 0.5],
		[1.14, 0.98, 0.78, 0.6],
	],
	radius: [
		[1.06, 1.09, 0.87, 0.5],
		[0.92, 0.79, 0.72, 0.42],
		[1.07, 0.83, 0.71, 0.4],
		[0.94, 0.78, 0.65, 0.41],
		[0.76, 0.64, 0.61, 0.4],
	],
}

const FRAME = 1 / 60
const LAND = 0.4 // s in which the hand comes down onto the hair, already moving along
const LEAVE = 0.45 // s in which it leaves again
const HIGH = 6 // cm above the hair where a take begins
const AWAY = 9 // and where it ends, if the gesture does not say otherwise: the hand has to get past the own shoulder
const BESIDE = 45 // cm/s on the way to the hair and home again
const SLOW = 16 // poses on each side over which fingers are averaged
const TURN = 7 // cm of the way that a hand could go while it turns by 1 radian: turning takes time, too

/** Where a hand passes from behind the head, around the neck, to the front of the shoulder: stations for `home` and `come`, see below. */
const AROUND = [
	{ wrist: [18, -1, -19], along: [-0.92, 0.38, 0.05], palm: [0.1, 0.2, 0.97] },
	{ wrist: [25, -4, -9], along: [-0.72, 0.65, -0.25], palm: [-0.1, 0.25, 0.96] },
	{ wrist: [26, -9, 4], along: [-0.55, 0.82, -0.1], palm: [-0.5, -0.25, 0.83] },
	{ wrist: [20, -21, 15], along: [-0.6, 0.72, 0.35], palm: [-0.75, -0.65, 0.05] },
]

/**
 * The gestures. Places and directions are counted from the head's centre, as [outwards on the side of the hand, up, forwards].
 *
 *   keys    the way over the hair: the hand lies where the surface is met by a look from `seen` towards `at`, and its fingers point
 *           `along`. `by` is the part of the hand that lies there: 0 = the middle of the palm, 1 = the middle of the fingers,
 *           1.5 = their tips. `off` are the degrees by which the heel of the hand then stands off, `lock` is how much the hand looks
 *           for the middle of the hair in front of the shoulder, wherever that hangs. `palm` is where the palm faces if the fingers
 *           reach in; a palm that lies on the hair faces the hair
 *   flat    true: palm and fingers only press hair down, none of it gets on top of them. Otherwise strands slide along all sides of a
 *           finger
 *   into    cm that the fingertips reach into the hair, for a hand that points into it
 *   jaw     the number of the key at the jaw: hair that does not reach the shoulder is left there, for beside the neck there is no room
 *           for a hand
 *   whole   true: goes the whole way, also where there is no hair. Otherwise the way ends with the hair
 *   press   cm that a hand that lies on the hair sinks in; negative = it stays loose, or a grip would have no room for its hair
 *   light   how much less than the palm the fingers press: 1 = as on long hair, where they would dig in, 0 = just as much
 *   bends   degrees by which the joints of the fingers are bent, for a hand that points into the hair
 *   away    cm by which the hand lifts off at the end
 *   home    where it goes from there before the arm sinks, if it does not end in front of the body: wrist, `along` and `palm`
 *   come    the same for the way to the hair, for a hand that cannot simply rise to it
 *   grip    true: the hand closes when it arrives and opens before it leaves; every bone of it then keeps hair on its own inside
 *   speed   cm/s on average
 *   spread  degrees of every finger towards the thumb
 *   thumb   degrees that the thumb stands off the hand
 *   lean    degrees that the head leans towards the hand, turns away from it and nods
 */
export const GESTURES = {
	/** The flat hand glides from the temple over the side of the head, comes round in front of the shoulder and follows the hair down. */
	stroke: {
		flat: true,
		jaw: 2,
		press: 0.8,
		speed: 22,
		spread: [0, 7, 2, -2, -7],
		thumb: 30,
		lean: [9, 4, 4],
		keys: [
			{ at: [0, 5, -1], seen: [0.88, 0.47, 0], along: [-0.2, 0.75, -0.63], by: 0.2 },
			{ at: [-0.5, 1.4, -3.7], seen: [1, 0.05, 0.05], along: [0.08, 0.68, -0.73], by: 0.8, off: 5 },
			{ at: [2.6, -3.5, -4.4], seen: [0.95, 0, 0.3], along: [0.08, 0.69, -0.72], by: 0.73, off: 20 },
			{ at: [5.7, -11, -3.9], seen: [0.78, 0, 0.63], along: [0.05, 0.9, -0.43], by: 1.05, off: 36, lock: 0.6 },
			{ at: [6.8, -17.8, -0.5], seen: [0.56, 0, 0.83], along: [-0.42, 0.91, 0], by: 1.1, off: 4, lock: 1 },
			{ at: [7.5, -24, 1], seen: [0.27, 0, 0.96], along: [-0.55, 0.83, 0], by: 0.5, lock: 1 },
			{ at: [8, -31, 2], seen: [0.2, 0, 0.98], along: [-0.65, 0.76, 0], by: 0.2, lock: 1 },
			{ at: [9, -38, 2], seen: [0.15, 0, 0.99], along: [-0.7, 0.7, 0], by: 0.1, lock: 1 },
		],
	},

	/** The fingers reach into the hair beside the face and are drawn down through it as far as the shoulder; strands pass between them. */
	comb: {
		into: 4.5,
		speed: 18,
		bends: [16, 14, 8],
		spread: [0, 10, 3, -4, -11],
		thumb: 38,
		away: 7,
		lean: [8, 3, 3],
		home: [
			{ wrist: [31, -14, 4], along: [-0.5, 0.82, -0.28], palm: [-0.75, -0.55, 0.36] },
			{ wrist: [20, -21, 15], along: [-0.6, 0.72, 0.35], palm: [-0.75, -0.65, 0.05] },
		],
		keys: [
			{ at: [0, 6, 1], seen: [1, 0, 0], along: [-0.59, 0.64, -0.49], palm: [-0.79, -0.59, 0.18] },
			{ at: [0, 1, -1], seen: [1, 0, 0], along: [-0.59, 0.64, -0.49], palm: [-0.79, -0.59, 0.18] },
			{ at: [0, -4, -1.5], seen: [1, 0, 0], along: [-0.67, 0.56, -0.49], palm: [-0.7, -0.69, 0.18] },
			{ at: [0, -8, -1], seen: [1, 0, 0], along: [-0.75, 0.44, -0.5], palm: [-0.56, -0.82, 0.11] },
			{ at: [0, -11.5, -0.5], seen: [1, 0, 0], along: [-0.78, 0.34, -0.53], palm: [-0.43, -0.9, 0.04] },
		],
	},

	/** The fingers go through the hair from the forehead over the top of the head to the back. */
	rake: {
		flat: true,
		press: 1.6,
		light: 0,
		speed: 24,
		spread: [0, 10, 3, -4, -11],
		thumb: 34,
		away: 2.5,
		lean: [3, 3, 7],
		home: AROUND,
		keys: [
			{ at: [3.5, 0, 0], seen: [0, 0.62, 0.79], along: [-0.57, 0.65, -0.5], by: 1.1, off: 8 },
			{ at: [3.5, 0, 0], seen: [0, 0.93, 0.37], along: [-0.77, 0.24, -0.6], by: 0.7, off: 2 },
			{ at: [3.5, 0, 0], seen: [0, 0.99, -0.14], along: [-0.88, -0.07, -0.46], by: 0.6 },
			{ at: [3.5, 0, 0], seen: [0, 0.79, -0.62], along: [-0.98, -0.13, -0.16], by: 0.6 },
			{ at: [3.5, 0, 0], seen: [0, 0.41, -0.91], along: [-1, -0.03, -0.01], by: 0.7 },
			{ at: [2.5, 0, 0], seen: [0, -0.03, -1], along: [-1, 0, 0], by: 0.7 },
			{ at: [1, 0, 0], seen: [0, -0.34, -0.94], along: [-1, 0, 0], by: 0.7 },
		],
	},

	/** The hand closes loosely around a ponytail, from behind, and slides down along it. */
	tail: {
		grip: true,
		press: -0.4,
		speed: 13,
		spread: [0, 5, 1, -2, -6],
		thumb: 50,
		away: 9,
		lean: [2, -4, 7],
		come: [...AROUND.toReversed().slice(0, 3), { wrist: [17, 2, -27], along: [-0.95, 0.3, 0], palm: [0, 0.1, 1] }],
		home: [{ wrist: [17, 0, -28], along: [-0.95, 0.3, 0], palm: [0, 0.1, 1] }, ...AROUND.slice(1)],
		keys: [
			{ at: [0.4, 4.5, -13], seen: [0, 0, -1], along: [-0.97, 0.24, 0], by: 0.3 },
			{ at: [0.4, -4, -15], seen: [0, 0, -1], along: [-0.98, 0.18, 0], by: 0.3 },
			{ at: [0.4, -10, -15], seen: [0, 0, -1], along: [-1, 0, 0], by: 0.3 },
			{ at: [0.4, -15, -15], seen: [0, 0, -1], along: [-0.99, -0.12, 0], by: 0.3 },
		],
	},

	/** The fingertips sweep the hair beside the face back over the ear. */
	tuck: {
		flat: true,
		whole: true,
		press: 1,
		speed: 16,
		spread: [0, 5, 1, -2, -5],
		thumb: 34,
		away: 7,
		lean: [7, 4, 2],
		home: AROUND.slice(2),
		keys: [
			{ at: [0.2, 0.8, 4], seen: [0.97, 0, 0.25], along: [-0.19, 0.95, -0.23], by: 1.2, off: 23 },
			{ at: [-1.1, 3.1, 1.6], seen: [1, 0, 0], along: [-0.2, 0.81, -0.55], by: 1.33, off: 15 },
			{ at: [0.1, 2.5, -3.2], seen: [1, 0, -0.1], along: [-0.06, 0.45, -0.89], by: 1.37, off: 12 },
			{ at: [0.2, -1, -6.5], seen: [0.95, 0, -0.3], along: [-0.13, 0.54, -0.83], by: 1.26, off: 9 },
		],
	},
}

/**
 * Prepares a gesture for a hairstyle at rest.
 *
 *   name    a key of GESTURES
 *   touch   what the hand feels, from feelHair()
 *   center  the head's centre, for example field.center
 *   side    1 = the side of +X, with the left hand; -1 = the other side, with the right one
 *   shape   the hand, like HAND
 *   arm     the arm that is going to play it (arm.js), if there is one: the hand then keeps off its own shoulder, too
 *
 * Returns { duration, poses, flat, at(t, pose), lean(t, out) }. at() fills a hand pose (see arm.js) for a time in seconds; the take
 * begins and ends some centimetres above the hair. lean() is what the head does meanwhile: angles to add to its yaw, pitch and roll.
 */
export function createGesture(name, { touch, center, side = 1, shape = HAND, arm = null }) {
	const gesture = GESTURES[name]
	if (!gesture) throw new Error(`Unknown gesture "${name}". Use one of: ${Object.keys(GESTURES).join(", ")}`)
	const { flat = false, into, grip, speed, away = AWAY, come = [], home = [] } = gesture
	const way = findWay(gesture, touch, center, side)
	const over = Math.max(1, way.length / speed) // s that the way over the hair takes
	const poses = []
	const front = into ? "along" : "palm" // the side of the hand on which the hair is; it comes and leaves the other way
	let last = null // on the hair
	for (let t = 0; t < over + FRAME; t += FRAME) {
		// Neither starts nor stops on the hair: it lands and leaves in passing.
		const share = Math.min(t / over, 1)
		const run = way.length * lerp(share, ease(share), 0.6)
		// Past the end of the hair the hand keeps its shape and its direction and lifts off, whatever lies below.
		const beyond = Math.max(0, run - way.hair)
		if (!beyond || !last) last = (into ? dip : lay)(gesture, touch, shape, side, way.at(run))
		const pose = mixHandPose(last, last, 0, createHandPose())
		const above = HIGH * (1 - ease(t / LAND)) + away * ease((t - over + LEAVE) / LEAVE)
		pose.wrist.addScaledVector(way.onwards, beyond).addScaledVector(pose[front], -above)
		if (grip) loosen(pose, Math.max(1 - ease(t / LAND), ease((t - over + LEAVE) / LEAVE)))
		poses.push(pose)
	}
	if (home.length) goOn(poses, home, center, side)
	const onHair = poses.length
	if (come.length) {
		poses.reverse()
		goOn(poses, come.toReversed(), center, side)
		poses.reverse()
	}
	const start = (poses.length - onHair) * FRAME // s until the hand arrives at the hair
	calm(poses)
	// A shoulder follows its hand, so what is enough for the first place of the hand is not quite enough for the second
	for (let round = 0; round < 3; round++) {
		const { gaps, ways } = arm ? arm.room(poses, touch.skin) : room(poses, touch.skin, shape, side, front)
		keepOff(poses, gaps, ways)
	}

	const duration = (poses.length - 1) * FRAME
	const [sideways, aside, down] = gesture.lean.map(degToRad)
	return {
		name,
		side,
		flat,
		grip: Boolean(grip),
		duration,
		poses,
		way,
		at(t, pose) {
			const at = clamp(t / FRAME, 0, poses.length - 1.001)
			mixHandPose(poses[Math.floor(at)], poses[Math.floor(at) + 1], at % 1, pose)
			return t >= 0 && t < duration
		},
		lean(t, out) {
			// Towards the hand shortly before it arrives, and back as it goes on down
			const amount = ease((t - start + 0.4) / 0.8) * (1 - ease((t - start - over * 0.25) / (over * 0.4)))
			out[0] = -side * aside * amount
			out[1] = down * amount
			out[2] = -side * sideways * amount
			return out
		},
	}
}

/** Opens a hand that holds something. */
function loosen({ bends, thumb }, share) {
	for (const finger of bends) for (let i = 0; i < 3; i++) finger[i] *= 1 - 0.75 * share
	thumb.along.lerp(OPEN, share).normalize()
}
const OPEN = new Vector3(0.85, 0.5, 0.1)

/** Goes on from the last pose in a curve through the poses of a way to the hair or home. */
function goOn(poses, stations, center, side) {
	const from = poses.at(-1)
	const toHair = ([h, u, v]) => new Vector3(h * side, u, v)
	const stops = [poses.at(-12), from]
	for (const { wrist, along, palm } of stations) {
		const pose = mixHandPose(from, from, 0, createHandPose())
		pose.wrist.copy(toHair(wrist)).add(center)
		pose.along.copy(toHair(along)).normalize()
		pose.palm.copy(toHair(palm))
		stops.push(mixHandPose(pose, pose, 0, createHandPose()))
	}
	stops.push(stops.at(-1))
	for (let i = 1; i < stops.length - 2; i++) {
		const [a, b, c, d] = stops.slice(i - 1, i + 3)
		const far = Math.max(b.wrist.distanceTo(c.wrist), 2 * TURN * Math.max(b.along.angleTo(c.along), b.palm.angleTo(c.palm)))
		const count = Math.ceil(far / BESIDE / FRAME)
		for (let n = 1; n <= count; n++) {
			const pose = mixHandPose(b, c, n / count, createHandPose())
			for (const x of ["x", "y", "z"]) pose.wrist[x] = spline(a.wrist[x], b.wrist[x], c.wrist[x], d.wrist[x], n / count)
			poses.push(pose)
		}
	}
}

// ---- the way ----

const spline = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))

/**
 * Where the hand goes: { length, hair, onwards, at(cm) }. at() tells the place, which way the fingers point there and with what part
 * they touch. The way is longer than its places are apart where the hand turns. `hair` is where the hair ends; from there it goes
 * straight on, `onwards`.
 */
function findWay({ keys, jaw = Infinity, whole, home }, touch, center, side) {
	const toHair = ([h, u, v]) => new Vector3(h * side, u, v)
	const read = (key, q) => {
		const i = Math.min(Math.floor(q), keys.length - 2)
		const value = (k) => keys[clamp(k, 0, keys.length - 1)][key]
		return toHair([0, 1, 2].map((c) => spline(value(i - 1)[c], value(i)[c], value(i + 1)[c], value(i + 2)[c], q - i)))
	}
	const number = (key, q) => {
		const i = Math.min(Math.floor(q), keys.length - 2)
		return lerp(keys[i][key] ?? 0, keys[i + 1][key] ?? 0, q - i)
	}
	const cast = (from, seen, place) => {
		let far = 34
		do {
			place.copy(from).addScaledVector(seen, far)
			far -= clamp(touch(place.x, place.y, place.z) * 0.9, 0.04, 2)
		} while (far > -3 && touch(place.x, place.y, place.z) > 0.03)
		return place
	}
	const spots = []
	let run = 0
	const STEP = 0.05 // of the way from one key to the next
	for (let q = 0; q <= keys.length - 1.0001; q += STEP) {
		const seen = read("seen", q).normalize()
		const from = read("at", q).add(center)
		const place = cast(from, seen, new Vector3())
		const lock = number("lock", q)
		if (lock) {
			from.x += (middleOfLock(touch, place.y, side) - place.x) * lock
			cast(from, seen, place)
		}
		const along = read("along", q).normalize()
		const before = spots.at(-1)
		if (before) run += Math.hypot(place.distanceTo(before.place), TURN * along.distanceTo(before.along), TURN * seen.distanceTo(before.seen))
		spots.push({ place, seen, along, palm: keys[0].palm ? read("palm", q).normalize() : seen, by: number("by", q), off: number("off", q), run })
	}
	// The hair ends where only skin is left below the hand, or where the surface drops away: below a bob a hand goes on, not in.
	let last = whole ? spots.length - 1 : 12
	for (let bare = 0; last < spots.length - 1; last++) {
		const { place, seen } = spots[last]
		const hair = (deep) => touch.amount(place.x - seen.x * deep, place.y - seen.y * deep, place.z - seen.z * deep)
		bare = Math.max(hair(0), hair(0.7), hair(1.4)) < 1 ? bare + 1 : 0
		if (bare > 3) break
		const before = spots[last - 4].place
		if (seen.x * (place.x - before.x) + seen.y * (place.y - before.y) + seen.z * (place.z - before.z) < -1) {
			last -= 4
			break
		}
	}
	const mix = (a, b, t) => ({
		place: a.place.clone().lerp(b.place, t),
		along: a.along.clone().lerp(b.along, t).normalize(),
		seen: a.seen.clone().lerp(b.seen, t).normalize(),
		palm: a.palm.clone().lerp(b.palm, t).normalize(),
		by: lerp(a.by, b.by, t),
		off: lerp(a.off, b.off, t),
	})
	const beyond = home ? 0 : LEAVE * 14
	if (last * STEP < jaw + 2) last = Math.min(last, Math.round((jaw - 0.2) / STEP))
	return {
		hair: spots[last].run,
		length: spots[last].run + beyond,
		onwards: new Vector3().subVectors(spots[last].place, spots[Math.max(last - 6, 0)].place).normalize(),
		at(run) {
			const i = clamp(
				spots.findLastIndex((spot) => spot.run <= run),
				0,
				spots.length - 2
			)
			const [a, b] = [spots[i], spots[i + 1]]
			return mix(a, b, clamp((run - a.run) / (b.run - a.run || 1), 0, 1))
		},
	}
}

/** How far from the middle of the body the hair hangs in front of a shoulder, at a height. */
function middleOfLock(touch, y, side) {
	let [sum, all] = [0, 1e-6]
	for (let h = 4; h <= 17; h++) {
		let z = 20
		while (z > -8 && touch(h * side, y, z) > 0.05) z -= Math.max(0.1, touch(h * side, y, z) * 0.9)
		for (let deep = 0.5; deep < 4; deep++) {
			const hair = Math.min(touch.amount(h * side, y, z - deep), 3)
			sum += h * hair
			all += hair
		}
	}
	return all < 1 ? 10 * side : (sum / all) * side
}

// ---- the hand on the surface ----

const RELAXED = [12, 20, 11].map(degToRad)
const APART = 0.17 // radians by which a joint may be bent more than the same joint of the finger beside it
const LIGHTER = [0.2, 0.4, 0.5] // cm that the pads of a finger press less than the palm, joint by joint, unless the gesture says otherwise
const slope = [0, 0, 0]

/** Direction into the surface at a place. */
function inwards(touch, { x, y, z }, out) {
	touch(x, y, z, slope)
	return out.set(-slope[0], -slope[1], -slope[2])
}

const FINGER = 8 // cm from the middle of the palm to the middle of the fingers

/**
 * Lays a flat hand on the surface, sunk in as deep as the gesture presses, fingers along `along`: at `place` lies the middle of the
 * palm, or of the fingers, or something in between (`by`). The palm is a rigid plate. It comes to rest on heel, knuckles and fingers,
 * as far as these are to touch anything; the rest just does not sink in, and the heel may stand `off` by some degrees. Then every
 * finger bends, joint by joint, until its pad lies on the surface too, as far as a finger can.
 */
function lay(gesture, touch, shape, side, { place, along, seen, by, off }) {
	const level = -gesture.press
	const levels = LIGHTER.map((less) => level + less * (gesture.light ?? 1)) // of the pads of the fingers, joint by joint
	const pose = createHandPose()
	const { knuckles, depth, heel, lengths } = shape
	const [n, p, thumb] = [new Vector3(), new Vector3(), new Vector3()]
	const square = () => {
		pose.along.addScaledVector(pose.palm, -pose.along.dot(pose.palm)).normalize()
		thumb.crossVectors(pose.palm, pose.along).multiplyScalar(side)
	}
	// The palm faces where the surface faces on average around the place that is touched
	pose.along.copy(along)
	pose.palm
		.copy(inwards(touch, place, n))
		.lerp(p.copy(seen).negate(), 0.15)
		.normalize()
	square()
	const facing = pose.palm.clone()
	for (const [a, t] of [
		[3.5, 0],
		[-3.5 + 2 * by, 0],
		[0, 2.5],
		[0, -2.5],
	])
		facing.add(inwards(touch, p.copy(place).addScaledVector(pose.along, a).addScaledVector(thumb, t), n))
	pose.palm.copy(facing).normalize()
	square()
	const slant = Math.sin(degToRad(off))
	pose.along.addScaledVector(pose.palm, slant)
	pose.palm.addScaledVector(pose.along, -slant).normalize()
	square()

	// What the hand stands on, as [towards the thumb, along, below the bones, how much it is to touch]: heel, knuckles, straight fingers.
	// Their tips just must not dive into the hair, or it lies across them
	const length = (knuckles[2][1] + knuckles[3][1]) / 2
	const feet = [
		[1.7, 1.2, heel, Math.max(0, 1 - by)],
		[-1.7, 1.2, heel, Math.max(0, 1 - by)],
		...[1, 2, 3, 4].map((f) => [knuckles[f][0], knuckles[f][1], knuckles[f][2] + depth[f][0], Math.max(0.2, Math.min(1, 1.8 - by))]),
		...[1, 2, 3, 4].map((f) => [knuckles[f][0] * 1.1, knuckles[f][1] + lengths[f][0] + lengths[f][1], knuckles[f][2] + depth[f][2], Math.min(1, by)]),
		...[1, 2, 3, 4].map((f) => [knuckles[f][0] * 1.15, knuckles[f][1] + lengths[f][0] + lengths[f][1] + lengths[f][2], knuckles[f][2] + depth[f][3] + levels[2] - level, 0]),
	]
	const heights = feet.map(() => 0)
	const measure = () =>
		feet.forEach(([t, a, z], i) => (heights[i] = touch(...p.copy(pose.wrist).addScaledVector(thumb, t).addScaledVector(pose.along, a).addScaledVector(pose.palm, z))))
	/** Slope of the heights along one direction of the hand: a line through all places, each with its weight. */
	const tilt = (c) => {
		let [sum, x, y, xx, xy] = [0, 0, 0, 0, 0]
		feet.forEach((foot, i) => {
			const w = foot[3]
			const h = clamp(heights[i], level - 2, level + 2) // a place far off says nothing about the rest
			sum += w
			x += w * foot[c]
			y += w * h
			xx += w * foot[c] ** 2
			xy += w * foot[c] * h
		})
		return (sum * xy - x * y) / Math.max(sum * xx - x * x, 1e-3)
	}
	pose.wrist
		.copy(place)
		.addScaledVector(pose.along, -length * 0.55 - by * FINGER)
		.addScaledVector(pose.palm, -1.5)
	const straight = pose.palm.clone()
	for (let round = 0; round < 12; round++) {
		if (round < 6) {
			measure()
			pose.palm
				.addScaledVector(pose.along, -clamp(tilt(1) + slant, -0.3, 0.3) * 0.6)
				.addScaledVector(thumb, -clamp(tilt(0), -0.3, 0.3) * 0.4)
				.normalize()
			if (pose.palm.angleTo(straight) > 0.4) pose.palm.lerp(straight, 0.5).normalize()
			square()
		}
		// As deep as the lowest of these places allow. In the end only this, or it would stop wherever tilting has just put a fingertip
		measure()
		const lowest = -Math.log(heights.reduce((sum, h) => sum + Math.exp(-2 * h), 0) / 4) / 2
		pose.wrist.addScaledVector(pose.palm, clamp(lowest - level, -3, 3))
	}

	gesture.spread.forEach((angle, f) => (pose.spread[f] = degToRad(angle)))
	const wide = degToRad(gesture.thumb)
	pose.thumb.pad.set(-0.55, 0, 0.83)
	bendFingers(pose, touch, shape, thumb, levels)
	// The thumb gives way to the body: it stands off the palm's plane as far as it has to
	for (let out = 0.05; out > -0.35; out -= 0.05) {
		pose.thumb.along.set(Math.sin(wide), Math.cos(wide), out).normalize()
		bendFinger(pose, touch, shape, thumb, levels, 0)
		if (gapBelow(pose, touch.skin, shape, side, true) > OFF + 0.1) break
	}
	return pose
}

const OFF = 0.7 // cm that every part of a hand keeps from head, trunk and its own arm: there has to be room for a strand of hair

/** The smallest gap between the skin and the flesh of a hand: the plate of the palm and all joints of the fingers, or only the thumb. */
function gapBelow(pose, skin, shape, side, onlyThumb = false) {
	const { knuckles, depth, heel, lengths, radius } = shape
	const thumb = new Vector3().crossVectors(pose.palm, pose.along).multiplyScalar(side)
	const [a, p] = [new Vector3(), new Vector3()]
	let least = Infinity
	for (let f = 0; f < (onlyThumb ? 1 : 5); f++) {
		a.copy(pose.wrist).addScaledVector(thumb, knuckles[f][0]).addScaledVector(pose.along, knuckles[f][1]).addScaledVector(pose.palm, knuckles[f][2])
		for (const t of f ? [0.1, 0.4, 0.7, 1] : [1]) {
			const thick = f ? 1.4 : radius[0][0]
			p.lerpVectors(pose.wrist, a, t).addScaledVector(pose.palm, (f ? lerp(heel, depth[f][0], t) : depth[0][0]) - thick)
			least = Math.min(least, skin(p.x, p.y, p.z) - thick)
		}
		fingerBones(pose, thumb, f, bones, pads)
		for (let i = 0; i < 3; i++) {
			a.addScaledVector(bones[i], lengths[f][i])
			p.copy(a).addScaledVector(pads[i], depth[f][i + 1] - radius[f][i + 1])
			least = Math.min(least, skin(p.x, p.y, p.z) - radius[f][i + 1])
		}
	}
	return least
}

/**
 * Puts a hand with slightly bent, spread fingers into the hair: their tips as deep as the gesture says, but not onto the skin. The palm
 * stays outside.
 */
function dip({ into, bends, spread, thumb: wide }, touch, shape, side, { place, along, palm }) {
	const pose = createHandPose()
	pose.along.copy(along)
	pose.palm.copy(palm).addScaledVector(along, -palm.dot(along)).normalize()
	pose.bends.forEach((finger, f) => finger.forEach((_, i) => (finger[i] = degToRad(f ? bends[i] : 8))))
	spread.forEach((angle, f) => (pose.spread[f] = degToRad(angle)))
	pose.thumb.along.set(Math.sin(degToRad(wide)), Math.cos(degToRad(wide)), 0.25).normalize()
	pose.thumb.pad.set(-0.55, 0, 0.83)
	// The middle of the four fingertips goes to the place, then in
	const thumb = new Vector3().crossVectors(pose.palm, along).multiplyScalar(side)
	pose.wrist.copy(place)
	for (let f = 1; f < 5; f++) {
		fingerBones(pose, thumb, f, bones, pads)
		const [x, y, z] = shape.knuckles[f]
		pose.wrist
			.addScaledVector(thumb, -x / 4)
			.addScaledVector(along, -y / 4)
			.addScaledVector(pose.palm, -z / 4)
		bones.forEach((bone, i) => pose.wrist.addScaledVector(bone, -shape.lengths[f][i] / 4))
	}
	const STEP = 0.25
	for (let deep = 0; deep < into; deep += STEP) {
		pose.wrist.addScaledVector(along, STEP)
		if (gapBelow(pose, touch.skin, shape, side) > OFF + 0.2) continue
		pose.wrist.addScaledVector(along, -STEP)
		break
	}
	return pose
}

/** The room below a hand without an arm, like arm.room(). */
const room = (poses, skin, shape, side, front) => ({
	gaps: poses.map((pose) => gapBelow(pose, skin, shape, side)),
	ways: poses.map((pose) => pose[front].clone().negate()),
})

/**
 * Moves the hand wherever it would come too close to a body, and early enough that nobody sees it being moved. `gaps` are the distances
 * per pose, `ways` the directions in which the hand gives way.
 */
function keepOff(poses, gaps, ways) {
	const REACH = 9
	const lifts = gaps.map((gap) => Math.max(0, OFF - gap))
	const way = new Vector3()
	poses.forEach((pose, n) => {
		let [sum, all] = [0, 0]
		way.set(0, 0, 0)
		for (let i = -2 * REACH; i <= 2 * REACH; i++) {
			const other = clamp(n + i, 0, lifts.length - 1)
			way.addScaledVector(ways[other], lifts[other] * (2 * REACH + 1 - Math.abs(i)))
		}
		for (let i = -REACH; i <= REACH; i++) {
			// The most that is needed near by, then averaged over the same time: so it is never less than needed
			let most = 0
			for (let k = -REACH; k <= REACH; k++) most = Math.max(most, lifts[clamp(n + i + k, 0, lifts.length - 1)])
			const share = 1 + Math.cos((i / (REACH + 1)) * Math.PI)
			sum += most * share
			all += share
		}
		pose.wrist.addScaledVector(way.normalize(), sum / all)
	})
}

const [bones, pads] = [0, 1].map(() => Array.from({ length: 3 }, () => new Vector3()))

const next = Array.from({ length: 5 }, () => new Vector3()) // edge of the palm, knuckle, joints and tip of the finger beside the thumb

/** Bends the four fingers of a pose until their pads lie as many cm above the surface as `levels` says, joint by joint. */
function bendFingers(pose, touch, shape, thumb, levels) {
	for (let f = 1; f < 5; f++) bendFinger(pose, touch, shape, thumb, levels, f)
	// Fingers move together: one that has nothing below it does not reach into the void, it stays with those that lie on the hair. But none
	// bends farther than it would alone, or it would dive into the hair, which then lies across its tip.
	for (let i = 0; i < 3; i++) {
		const [, ...four] = pose.bends.map((bends) => bends[i])
		for (let f = 1; f < 5; f++) pose.bends[f][i] = Math.min(...four.map((bend, g) => bend + APART * Math.abs(g + 1 - f)))
	}
	knuckle(pose, shape, thumb, 1, next[1])
	next[0].lerpVectors(pose.wrist, next[1], 0.5)
	fingerBones(pose, thumb, 1, bones, pads)
	for (let i = 0; i < 3; i++) next[i + 2].copy(next[i + 1]).addScaledVector(bones[i], shape.lengths[1][i])
}

function knuckle(pose, { knuckles }, thumb, f, out) {
	const [x, y, z] = knuckles[f]
	return out.copy(pose.wrist).addScaledVector(thumb, x).addScaledVector(pose.along, y).addScaledVector(pose.palm, z)
}

/** The same for one finger, joint by joint. The thumb, finger 0, keeps off the finger beside it, which has to be bent already. */
function bendFinger(pose, touch, shape, thumb, levels, f) {
	const [at, half, start] = [new Vector3(), new Vector3(), knuckle(pose, shape, thumb, f, new Vector3())]
	const { lengths, depth, radius } = shape
	const bends = pose.bends[f].fill(0)
	for (let i = f ? 0 : 1; i < 3; i++) {
		// The thumb's first bone is set by the gesture
		const [low, high] = LIMITS.bends[i].map(degToRad)
		const wanted = RELAXED[i] * (f ? 1 : 0.6)
		let least = Infinity
		let best = wanted
		for (let k = 0; k <= 24; k++) {
			bends[i] = lerp(low, Math.min(high, 1.1), k / 24)
			fingerBones(pose, thumb, f, bones, pads)
			at.copy(start)
			for (let j = 0; j <= i; j++) at.addScaledVector(bones[j], lengths[f][j])
			let crowded = 0
			for (let j = 0; !f && j < 4; j++)
				for (const back of [0, 0.5])
					crowded = Math.max(
						crowded,
						radius[0][i + 1] + radius[1][Math.max(j - 1, 0)] - apart(half.copy(at).addScaledVector(bones[i], -back * lengths[0][i]), next[j], next[j + 1])
					)
			// A gap counts, sinking in counts more; what is out of reach does not matter; and nobody bends a finger more than needed
			let cost = 0.8 * (bends[i] - wanted) ** 2 + 20 * crowded * crowded
			for (let j = i; j < 3; j++) {
				// The joints that follow are still straight. If even so they would dive in, this one is bent too far
				if (j > i) at.addScaledVector(bones[j], lengths[f][j])
				half.copy(at).addScaledVector(pads[j], depth[f][j + 1])
				const gap = clamp(touch(half.x, half.y, half.z) - levels[j], -3, j > i ? 0 : 2)
				cost += gap * gap * (gap < 0 ? 6 : 1)
			}
			if (cost >= least) continue
			least = cost
			best = bends[i]
		}
		bends[i] = best
	}
}

/**
 * Takes the shaking out of a take: every pose becomes the average of a tenth of a second around it. Fingers do not follow every bump
 * of the hair either, for them it is a quarter of a second.
 */
function calm(poses) {
	const bell = (reach) => Array.from({ length: 2 * reach + 1 }, (_, i) => Math.exp(-((2.2 * (i / reach - 1)) ** 2) / 2))
	const [quick, slow] = [bell(7), bell(SLOW)]
	const old = poses.map((pose) => ({
		...pose,
		wrist: pose.wrist.clone(),
		along: pose.along.clone(),
		palm: pose.palm.clone(),
		bends: pose.bends.map((finger) => [...finger]),
		thumb: { along: pose.thumb.along.clone(), pad: pose.thumb.pad },
	}))
	poses.forEach((pose, n) => {
		for (const key of ["wrist", "along", "palm"]) pose[key].set(0, 0, 0)
		pose.thumb.along.set(0, 0, 0)
		for (const finger of pose.bends) finger.fill(0)
		let sum = 0
		quick.forEach((share, i) => {
			const other = n + i - 7
			// At the ends only as far as both sides exist, or the first and last pose would move
			if (Math.min(other, 2 * n - other) < 0 || Math.max(other, 2 * n - other) >= old.length) return
			sum += share
			for (const key of ["wrist", "along", "palm"]) pose[key].addScaledVector(old[other][key], share)
		})
		pose.wrist.divideScalar(sum)
		sum = 0
		slow.forEach((share, i) => {
			const { thumb, bends } = old[clamp(n + i - SLOW, 0, old.length - 1)]
			sum += share
			pose.thumb.along.addScaledVector(thumb.along, share)
			for (let f = 0; f < 5; f++) for (let k = 0; k < 3; k++) pose.bends[f][k] += bends[f][k] * share
		})
		pose.thumb.along.normalize()
		pose.along.normalize()
		pose.palm.addScaledVector(pose.along, -pose.palm.dot(pose.along)).normalize()
		for (const finger of pose.bends) for (let k = 0; k < 3; k++) finger[k] /= sum
	})
}
