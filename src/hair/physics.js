// Makes the hair of a hair system move: runs the solver at a fixed step on any frame rate, coarser on slow machines, and
// lets it sleep when nothing moves.
import { Matrix4, Quaternion, Vector3 } from "three"
import { clearBody } from "./guides.js"
import { createSolver } from "./solver.js"
import { carry, createStrands, isDraped, isSimulated } from "./strands.js"

// Seconds per substep, factor on the spacing of simulated points, and the ms per frame above which the next tier takes over.
const TIERS = {
	high: { h: 1 / 480, coarse: 1, limit: 8 },
	low: { h: 1 / 240, coarse: 3.2 / 2.2, limit: 11 },
	minimal: { h: 1 / 180, coarse: 4 / 2.2, limit: Infinity },
}
export const TIER_NAMES = Object.keys(TIERS)

const MOST_POINTS = 5600 // of one hairstyle in "high": on a large head with long hair they move apart, so that the time stays the same
const FOR_TORSO = 0.95 // factor on that where shoulders move by themselves: every point is tested against them, too

const FRAME = 1 / 60
const LONGEST_FRAME = 1 / 20 // s; on a page slower than that, hair moves in slow motion
const FRAMES_MEASURED = 60
const DRAPE_FRAMES = 150
const MAX_CAPSULES = 32
const FORGOTTEN = 32 // s after which even 3 cm of memory have faded
const NOTHING = {}
const STILL = new Matrix4()
const AT_REST = { torso0: STILL.elements, torso1: STILL.elements }
const ZERO = new Vector3()

/**
 * Adds physics to a hair system. Call it once, then `generateHair()`, and from then on `update()` in every frame. `tier` is one
 * of TIER_NAMES, or "auto": as good as this machine manages. Hair keeps out of the head and of the torso of the head's field.
 */
export function createPhysics(system, { tier: wanted = "auto" } = {}) {
	const { field, follow } = system
	const { torso } = field
	const settings = { stiffness: 1, hold: 1, memory: 1, torso }
	const mostPoints = torso ? MOST_POINTS * FOR_TORSO : MOST_POINTS
	const stats = {
		tier: "high",
		strands: 0,
		particles: 0,
		ms: 0, // for steps and rotations per frame, on average
		last: 0, // the same for the last frame
		awake: false,
		drapes: 0,
		drapeMs: 0,
	}
	let solver = null
	let strands = []
	let tier = "high"
	let pace = 0 // ms per particle and substep on this machine, once known
	let ahead = 0 // s by which the page is ahead of the solver
	let calm = 0 // s since a driver changed
	let watched = 0 // s of these for which the hair is being watched for motion
	let asleep = false
	let fresh = true // nothing is known yet about where head and hand come from
	let frames = 0
	let spent = 0 // ms in these frames

	// ---- hairstyle ----

	/** Lets long hair fall onto neck and shoulders and makes that its style. */
	function drape(blocks) {
		if (!blocks.length) return
		const started = performance.now()
		const { h, coarse } = TIERS.low // ends in the same pose as "high", within 0.02 cm
		const substeps = Math.round(FRAME / h)
		const falling = createSolver(createStrands(blocks, coarse), field.distance, { ...settings, memory: 0, free: true })
		let f = 0
		while (f++ < DRAPE_FRAMES) {
			falling.step(substeps, h, torso ? AT_REST : NOTHING)
			if (f < DRAPE_FRAMES * 0.75) falling.slow(0.93)
			if (f % 30 === 0 && falling.travelled() < 0.05) break // at rest
		}
		falling.rotations()
		carry(blocks, falling)
		stats.drapes++
		stats.drapeMs = performance.now() - started
		pace = stats.drapeMs / (falling.count * f * substeps)
	}

	const pointsOf = (strands) => strands.reduce((sum, { points }) => sum + points.length / 3, 0)

	/** A solver for the current guides and tier. */
	function prepare() {
		const { coarse } = TIERS[tier]
		strands = createStrands(system.blocks, coarse)
		const over = (pointsOf(strands) * coarse) / mostPoints
		if (over > 1) strands = createStrands(system.blocks, coarse * over)
		solver = createSolver(strands, field.distance, settings)
		Object.assign(stats, { tier, strands: strands.length, particles: solver.count, ms: 0 })
		ahead = frames = spent = 0
		wake()
	}

	/** The best tier this machine should manage for so many particles, judged by what earlier steps took. */
	function affordable(particles) {
		return TIER_NAMES.find((name) => {
			const { h, coarse, limit } = TIERS[name]
			return ((pace * particles) / coarse) * (FRAME / h) < limit * 0.85
		})
	}

	/** Changes the tier in mid-motion: the new strands take over place and speed of the old ones. */
	function use(name) {
		if (name === tier) return
		tier = name
		if (!solver) return
		const old = solver
		prepare()
		for (let s = 0; s < strands.length; s++) {
			const segments = old.start[s + 1] - old.start[s] - 1
			const points = solver.start[s + 1] - solver.start[s]
			for (let i = 0; i < points; i++) {
				const at = (i / (points - 1)) * segments
				const j = Math.min(Math.floor(at), segments - 1)
				for (const key of ["position", "velocity"])
					for (let c = 0; c < 3; c++) {
						const o = (old.start[s] + j) * 3 + c
						solver[key][(solver.start[s] + i) * 3 + c] = old[key][o] + (old[key][o + 3] - old[key][o]) * (at - j)
					}
			}
		}
		system.build()
	}

	function wake() {
		calm = watched = 0
		asleep = false
	}

	/**
	 * Hair sleeps once no driver has changed and no point has come farther than a millimetre for half a second. Before that it
	 * has to forget how it was ruffled, which is slower than that; where something keeps it from doing so, it gets its time.
	 */
	function watch(dt, changed) {
		if (changed) return wake()
		calm += dt
		if (!watched) solver.travelled() // from here
		watched += dt
		if (watched < 0.5) return
		asleep = solver.travelled() < 0.1 && (calm > FORGOTTEN || solver.ruffled() < 0.05)
		watched = 0
	}

	function show() {
		solver.rotations()
		follow.upload(solver)
	}

	// ---- drivers ----

	// Head, hand and torso as the page sees them now, and at the start and at the end of the coming steps. The solver wants
	// everything seen from the head: hand and wind in hair space, the torso as a matrix from hair space to its own.
	const createPose = () => ({ head: new Matrix4(), hand: new Float32Array(MAX_CAPSULES * 8), torso: new Matrix4() })
	const now = createPose()
	let from = createPose()
	let to = createPose()
	const sides = new Float32Array(MAX_CAPSULES * 4)
	const wind = new Float32Array(3)
	const drive = { from: null, to: null, hand0: null, hand1: null, hands: 0, sides: null, flat: 0, wind, torso0: null, torso1: null }

	const last = {
		head: new Float64Array(16),
		torso: new Float64Array(16),
		hand: new Float32Array(MAX_CAPSULES * 8),
		sides: new Float32Array(MAX_CAPSULES * 4),
		wind: new Vector3(),
	}
	const inverse = new Matrix4()
	const v = new Vector3()

	/** Keeps a copy of numbers or of a vector and returns whether it differs from the one before. */
	function isNew(kept, values, count) {
		if (kept.isVector3) {
			if (kept.equals(values)) return false
			kept.copy(values)
			return true
		}
		let changed = false
		for (let i = 0; i < count; i++) {
			if (kept[i] === values[i]) continue
			kept[i] = values[i]
			changed = true
		}
		return changed
	}

	/** Takes over the drivers of a frame. Returns whether any of them changed. */
	function read({ head = STILL, capsules = null, sides: palms = null, wind: air = null, torso: body = null }) {
		const hands = capsules ? Math.min(MAX_CAPSULES, Math.floor(capsules.length / 8)) : 0
		const flat = hands && palms ? Math.min(hands, palms.length / 4) : 0
		let changed = hands !== drive.hands || flat !== drive.flat || fresh
		changed = isNew(last.head, head.elements, 16) || changed
		changed = isNew(last.hand, capsules, hands * 8) || changed
		changed = isNew(last.sides, palms, flat * 4) || changed
		changed = isNew(last.wind, air ?? ZERO) || changed
		if (torso && body) changed = isNew(last.torso, body.elements, 16) || changed
		if (!changed) return false
		now.head.copy(head)
		inverse.copy(head).invert()
		const scale = v.setFromMatrixColumn(inverse, 0).length() // hair space counts in cm, whatever the world does
		for (let m = 0; m < hands * 8; m += 4) {
			v.fromArray(capsules, m).applyMatrix4(inverse).toArray(now.hand, m)
			now.hand[m + 3] = capsules[m + 3] * scale
		}
		if (hands !== drive.hands) from.hand.set(now.hand) // a hand appears where it is; it does not fly in
		drive.hands = hands
		drive.sides = flat ? sides : null
		drive.flat = flat
		for (let m = 0; m < flat * 4; m += 4) {
			v.fromArray(palms, m).transformDirection(inverse).toArray(sides, m)
			sides[m + 3] = palms[m + 3] * scale
		}
		v.copy(last.wind).transformDirection(inverse).multiplyScalar(last.wind.length()).toArray(wind)
		if (torso && body) now.torso.copy(body).invert().multiply(head)
		return true
	}

	const [p0, p1, s0, s1] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]
	const [q0, q1] = [new Quaternion(), new Quaternion()]

	/** `to` = everything at a share of the way from `from` to `now`. */
	function blend(share) {
		for (const key of torso ? ["head", "torso"] : ["head"]) {
			if (share > 0.9999) to[key].copy(now[key])
			else {
				from[key].decompose(p0, q0, s0)
				now[key].decompose(p1, q1, s1)
				to[key].compose(p0.lerp(p1, share), q0.slerp(q1, share), s0.lerp(s1, share))
			}
		}
		for (let i = 0; i < drive.hands * 8; i++) to.hand[i] = from.hand[i] + (now.hand[i] - from.hand[i]) * share
	}

	/** One frame of dt seconds, drivers already read. Whatever is left over after whole substeps waits for the next frame. */
	function advance(dt, changed) {
		const { h } = TIERS[tier]
		ahead += dt
		const n = Math.floor(ahead / h + 1e-6)
		follow.setHand(now.hand, drive.hands, drive.sides, drive.flat)
		if (!n) return changed
		if (fresh) {
			from.head.copy(now.head)
			from.torso.copy(now.torso)
			from.hand.set(now.hand)
			fresh = false
		}
		blend((n * h) / ahead)
		ahead = Math.max(0, ahead - n * h)
		drive.from = from.head.elements
		drive.to = to.head.elements
		drive.hand0 = from.hand
		drive.hand1 = to.hand
		drive.torso0 = torso ? from.torso.elements : null
		drive.torso1 = torso ? to.torso.elements : null
		const started = performance.now()
		solver.step(n, h, drive)
		solver.rotations()
		stats.last = performance.now() - started
		spent += stats.last
		follow.upload(solver)
		const passed = from
		from = to
		to = passed
		if (++frames === FRAMES_MEASURED) {
			stats.ms = spent / frames
			if (solver.count) pace = (stats.ms * h) / (solver.count * FRAME)
			frames = spent = 0
		}
		return true
	}

	const physics = {
		stats,
		/** The current factors; change them with tune(). */
		settings,

		/**
		 * Advances the hair by dt seconds. Returns whether anything moved, so that shadows have to be drawn again. All drivers are
		 * optional, and in the space of the world:
		 *
		 *   head      Matrix4 from hair space to world: the world matrix of the head that carries the hair
		 *   capsules  Float32Array, 8 numbers per capsule of a hand: one end, its radius, the other end, its radius
		 *   sides     Float32Array, 4 numbers for each of the first capsules: palm and fingers that press hair in one direction, a unit
		 *             vector, also hair that is up to that many cm behind the middle of the capsule. All others touch from all sides
		 *   wind      Vector3, cm/s
		 *   torso     Matrix4 like `head`, for the second body
		 */
		update(dt, drivers = NOTHING) {
			if (!solver) return false
			const changed = read(drivers)
			stats.awake = changed || !asleep
			if (!stats.awake) return false
			watch(dt, changed)
			const moved = advance(Math.min(dt, LONGEST_FRAME), changed)
			if (wanted === "auto" && !frames && stats.ms > TIERS[tier].limit) use(TIER_NAMES[TIER_NAMES.indexOf(tier) + 1])
			return moved
		},

		/**
		 * Simulates `seconds` in frames of 1/60 s, with the same result on every machine: for checks. `drivers` may be a function
		 * that gets the time since the start of this call. Unless you chose a tier, it runs in "high".
		 */
		step(seconds, drivers = NOTHING) {
			if (!solver) return
			if (wanted === "auto") use("high")
			const at = typeof drivers === "function" ? drivers : () => drivers
			if (fresh) {
				read(at(0))
				from.head.copy(now.head)
				from.torso.copy(now.torso)
				from.hand.set(now.hand)
				fresh = false
			}
			for (let f = 1; f <= Math.round(seconds / FRAME); f++) advance(FRAME, read(at(f * FRAME)))
			wake()
		},

		/** Puts all hair back into its style, at rest. */
		reset() {
			if (!solver) return
			solver.reset()
			ahead = 0
			fresh = true
			wake()
			show()
		},

		/** Changes the factors `stiffness`, `hold` and `memory` (0 = hair always returns to its style); no new hairstyle needed. */
		tune(changes) {
			Object.assign(settings, changes)
			solver?.tune(changes)
			wake()
		},

		get tier() {
			return wanted
		},
		set tier(name) {
			if (name !== "auto" && !TIERS[name]) throw new Error(`Unknown tier "${name}". Use one of: auto, ${TIER_NAMES.join(", ")}`)
			wanted = name
			if (name !== "auto") use(name)
		},

		/** Positions and speeds of the simulated points, see solver.js. */
		get solver() {
			return solver
		},

		/** Takes the physics off again. The next generateHair() makes hair that stands still. */
		dispose() {
			system.physics = null
			solver = null
			follow.setHand(null)
		},

		// ---- called by the hair system ----

		/** New guides: long hair falls into place, if asked to, and every card is tied to a strand. */
		arrange({ stiffness, hold }, mayDrape) {
			Object.assign(settings, { stiffness, hold })
			if (mayDrape) drape(system.blocks.filter(({ layer }) => isDraped(layer)))
			for (const { layer, line, position } of system.blocks) {
				if (!isSimulated(layer)) continue
				clearBody(line, field)
				clearBody(position, field)
			}
			if (wanted === "auto") tier = affordable(Math.min(pointsOf(createStrands(system.blocks)), mostPoints))
			fresh = true
			prepare()
		},

		/** The cards are built. Only now it is known how open each strand lies to the wind. */
		start() {
			strands.forEach(({ block, first }, s) => {
				let j = 0
				for (let i = solver.start[s]; i < solver.start[s + 1]; i++) {
					while (j < block.samples - 1 && block.bind[first + j + 1] <= i) j++
					solver.open[i] = block.open[first + j]
				}
			})
			show()
		},
	}
	physics.tier = wanted // refuses unknown names
	system.physics = physics
	return physics
}
