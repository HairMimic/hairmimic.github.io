// Moves strands of hair: gravity, the style's own shape, constant length, contact with hand and body, friction.
//
// Everything lives in hair space: the head stands still and the world moves around it. Units are cm and seconds; every
// particle has mass 1. This file has no imports and keeps its state in typed arrays, so that it can move into a worker.
//
// The method is XPBD with many small steps of one iteration each, which makes stiffness independent of the step. All
// stiffness is given in Hz: how fast hair springs back if nothing else acts on it.

const GRAVITY = 981
const DOWN = [0, -1, 0]
const TAU = Math.PI * 2

// Grid on which strands feel each other: cells of 2.5 cm around head and shoulders
const CELL = 2.5
const [NX, NY, NZ] = [20, 28, 20]
const [OX, OY, OZ] = [-25, -46, -29]

const DEFAULTS = {
	stiffness: 1, // factor on the shape frequencies of all strands
	hold: 1, // factor on their hold frequencies
	memory: 0, // 0 to 1: how much of a strong push hair keeps for some seconds, staying a little ruffled
	air: 1.6, // per second: drag towards the wind; less, and a lone lock swings for too long
	follow: 1.5, // per second: drag towards the head's own motion
	visc: 25, // per second: neighbours on a strand share their velocity, which stops jitter but not swinging
	keep: 0.6, // share of its styled distance from the skin that hair keeps when pressed
	muSkin: 0.15, // friction on the head ...
	muCloth: 0.06, // ... and on the torso. With more, locks that a turn throws behind a shoulder stay there and flip back seconds later
	muAlong: 0.12, // friction of the hand along the hair ...
	muAcross: 0.5, // ... and across it
	grip: 150, // cm/s², how much a touching hand holds without pressing
	pushOut: 150, // cm/s, fastest way out of hand or body
	stretch: 1.049, // longest that contact may stretch a segment, just under the 5% that count as too long
	springStretch: 1.35, // the same for springy hair
	hairFriction: 4, // per second: strands nearby share their velocity
	hairPush: 60, // cm/s², pressure where hair is squeezed together
	crowd: 3, // strand points per cell at which that pressure counts fully
	maxTurn: 14, // rad/s: hair takes part rigidly in the rest of a faster turn
}

/**
 * strands   list of { points, shape, hold, spring, thick } from createStrands()
 * sdf       distance field from meshSdf(): the body that moves with the head
 * settings  any of DEFAULTS, and
 *             torso  a second such field, for a body that moves against the head
 *             free   true lets hair that starts inside the body come out: for draping
 */
export function createSolver(strands, sdf, { torso = null, free = false, ...settings } = {}) {
	const P = { ...DEFAULTS, ...settings }
	const start = new Uint32Array(strands.length + 1) // first particle of every strand
	strands.forEach(({ points }, s) => (start[s + 1] = start[s] + points.length / 3))
	const count = start[strands.length]
	const floats = (n) => new Float32Array(count * n)

	const y = floats(3) // the styled pose
	const x = floats(3)
	const v = floats(3) // velocity in the world, along the head's axes
	const xo = floats(3) // where a point was before the substep
	const xp = floats(3) // the same point, moved by the head's motion
	const q = floats(4) // rotation from the styled to the current pose
	const E = floats(3) // styled segment that starts at a point
	const L = floats(1) // its length,
	const fromRoot = floats(1) // cm along the strand
	const kept = floats(3) // what memory adds to the styled pose
	const bent = floats(3) // the segments of that remembered pose; without memory the same as E
	const rest = floats(1) // the length at which it does not pull,
	const longest = floats(1) // and the most it may be stretched to
	const support = floats(3) // what the style itself carries against gravity
	const kShape = floats(1)
	const kHold = floats(1)
	const thick = floats(1)
	const clear = floats(1) // distance that is kept from head ...
	const clearTorso = floats(1) // ... and torso
	const open = floats(1).fill(1) // how much wind arrives
	const seen = floats(3) // where everything was when travelled() was last asked
	const near = new Uint8Array(count) // bit 0: close to the head this frame, bit 1: to the torso
	const touched = new Uint8Array(count)
	const pulled = new Uint8Array(strands.length) // strands that a hand may touch during this step
	const moved = floats(1) // cm that the hand has pushed each segment during this substep
	const strandOf = new Uint32Array(count)
	const soft = new Float64Array(strands.length) // compliance of springy strands
	const hit = new Float64Array(5) // answer of a distance field: direction away from the surface, distance, slope

	strands.forEach(({ points }, s) => {
		y.set(points, start[s] * 3)
		strandOf.fill(s, start[s], start[s + 1])
	})
	bake()
	forget()
	x.set(y)
	xo.set(y)
	xp.set(y)

	/** Everything that follows from the styled pose. */
	function bake() {
		const distance = (field, o) => {
			field.probe(y, o, hit, false)
			const d = hit[3]
			const wanted = Math.min(P.keep * d, 1.2)
			// Never more than the styled distance, or hair that starts deep would be thrown out; unless it is meant to come out.
			return free ? Math.max(0.15, wanted) : Math.min(d, Math.max(0.05, wanted))
		}
		strands.forEach((strand, s) => {
			const a = start[s]
			const n = start[s + 1] - a
			for (let i = 0; i < n; i++) {
				const o = (a + i) * 3
				thick[a + i] = strand.thick * Math.min(1, (i / (n - 1)) * 5)
				clear[a + i] = distance(sdf, o)
				if (torso) clearTorso[a + i] = distance(torso, o)
				if (i) fromRoot[a + i] = fromRoot[a + i - 1] + L[a + i - 1]
				if (i === n - 1) continue
				for (let c = 0; c < 3; c++) E[o + c] = y[o + 3 + c] - y[o + c]
				L[a + i] = Math.sqrt(E[o] ** 2 + E[o + 1] ** 2 + E[o + 2] ** 2) || 1e-3 // where a strand folds back onto itself
				longest[a + i] = L[a + i] * (strand.spring ? P.springStretch : P.stretch)
			}
			// So that nothing sags at the start: from tip to root, tension carries what it can and the style carries the rest.
			let tx = 0
			let ty = 0
			let tz = 0
			for (let i = n - 1; i > 0; i--) {
				const o = (a + i) * 3
				const l = 1 / L[a + i - 1]
				const ex = E[o - 3] * l
				const ey = E[o - 2] * l
				const ez = E[o - 1] * l
				const loadX = tx
				const loadY = ty - GRAVITY
				const loadZ = tz
				const tension = Math.max(0, loadX * ex + loadY * ey + loadZ * ez)
				tx = tension * ex
				ty = tension * ey
				tz = tension * ez
				support[o] = tx - loadX
				support[o + 1] = ty - loadY
				support[o + 2] = tz - loadZ
				// A spring only pulls when it is longer than at rest.
				const give = strand.spring ? tension / (TAU * strand.spring) ** 2 : 0
				rest[a + i - 1] = L[a + i - 1] - Math.min(give, 0.6 * L[a + i - 1])
			}
		})
	}

	/** Turns frequencies into the share of an error that one substep of h seconds corrects. */
	let preparedFor = 0
	function prepare(h) {
		if (h === preparedFor) return
		preparedFor = h
		const compliance = (hz) => 1 / (TAU * hz * h) ** 2
		strands.forEach(({ shape, hold, spring }, s) => {
			const a = start[s]
			const n = start[s + 1] - a
			for (let i = 0; i < n; i++) {
				const u = i / (n - 1)
				const bend = shape[0] + (shape[1] - shape[0]) * Math.min(1, u * 2)
				kShape[a + i] = 1 / ((i ? 2 : 1) + compliance(bend * P.stiffness))
				kHold[a + i] = 1 / (1 + compliance((hold[0] + (hold[1] - hold[0]) * u) * P.hold))
			}
			soft[s] = spring ? compliance(spring) : 0
		})
	}

	// ---- the head's motion ----

	// During one substep, the world seen from the head turns by D and shifts by S. Gravity turns with it.
	const D = new Float64Array(9)
	const S = new Float64Array(3)
	const down0 = new Float64Array(3)
	const down1 = new Float64Array(3)
	let moving = false

	/** Splits the head's way between two poses into n equal turns around one axis. Returns false after a jump. */
	function moveHead(from, to, n, h) {
		moving = false
		direction(from, down0)
		direction(to, down1)
		if (!from) return true
		// R = to^T from, t = to^T (from.position - to.position), without the scale of the head
		const scale = 1 / (to[0] ** 2 + to[1] ** 2 + to[2] ** 2)
		const dx = from[12] - to[12]
		const dy = from[13] - to[13]
		const dz = from[14] - to[14]
		for (let i = 0; i < 3; i++) {
			const a = to[i * 4]
			const b = to[i * 4 + 1]
			const c = to[i * 4 + 2]
			for (let j = 0; j < 3; j++) D[i * 3 + j] = (a * from[j * 4] + b * from[j * 4 + 1] + c * from[j * 4 + 2]) * scale
			S[i] = (a * dx + b * dy + c * dz) * scale
		}
		const shift = Math.sqrt(S[0] ** 2 + S[1] ** 2 + S[2] ** 2)
		let ax = D[7] - D[5]
		let ay = D[2] - D[6]
		let az = D[3] - D[1]
		const sin2 = Math.sqrt(ax * ax + ay * ay + az * az)
		const angle = Math.atan2(sin2, D[0] + D[4] + D[8] - 1)
		if (angle > 1 || shift > 30) return false
		if (angle < 1e-7 && shift < 1e-7) return true
		moving = true
		let px = 0
		let py = 0
		let pz = 0
		let along = 0
		if (angle > 1e-6) {
			// The axis runs along (ax, ay, az) through (px, py, pz); what remains is a shift along it.
			ax /= sin2
			ay /= sin2
			az /= sin2
			along = (S[0] * ax + S[1] * ay + S[2] * az) / n
			const sx = S[0] - along * n * ax
			const sy = S[1] - along * n * ay
			const sz = S[2] - along * n * az
			const cot = 1 / Math.tan(angle / 2)
			px = (sx + cot * (ay * sz - az * sy)) / 2
			py = (sy + cot * (az * sx - ax * sz)) / 2
			pz = (sz + cot * (ax * sy - ay * sx)) / 2
		}
		const turn = Math.min(angle / n, P.maxTurn * h)
		const cos = Math.cos(turn)
		const sin = Math.sin(turn)
		const k = 1 - cos
		if (angle <= 1e-6) ax = ay = az = 0
		D[0] = cos + ax * ax * k
		D[1] = ax * ay * k - az * sin
		D[2] = ax * az * k + ay * sin
		D[3] = ay * ax * k + az * sin
		D[4] = cos + ay * ay * k
		D[5] = ay * az * k - ax * sin
		D[6] = az * ax * k - ay * sin
		D[7] = az * ay * k + ax * sin
		D[8] = cos + az * az * k
		if (angle <= 1e-6) for (let i = 0; i < 3; i++) S[i] /= n
		else {
			S[0] = px - (D[0] * px + D[1] * py + D[2] * pz) + along * ax
			S[1] = py - (D[3] * px + D[4] * py + D[5] * pz) + along * ay
			S[2] = pz - (D[6] * px + D[7] * py + D[8] * pz) + along * az
		}
		return true
	}

	/** Where the world's "down" points for a head in this pose. */
	function direction(pose, out) {
		if (!pose) return out.set(DOWN)
		const l = -1 / Math.sqrt(pose[0] ** 2 + pose[1] ** 2 + pose[2] ** 2)
		for (let i = 0; i < 3; i++) out[i] = pose[i * 4 + 1] * l
	}

	// ---- stepping ----

	let hand0 = null
	let hand1 = null
	let sides = null
	let flat = 0
	let torso0 = null
	let torso1 = null
	let leave = 0 // cm/s, the most at which touched hair may come out of a hand
	const still = new Float64Array(3)

	/**
	 * Advances n substeps of h seconds. `drive` says what moves, in hair space, at the start and at the end of this time:
	 *
	 *   from, to          the head: hair space to world, as 16 numbers in columns. Left out: upright and still
	 *   hand0, hand1      capsules, 8 numbers each: one end, its radius, the other end, its radius
	 *   hands             how many of them
	 *   sides, flat       the first `flat` capsules press to one side: `sides` has 4 numbers for each, a unit vector and from how far
	 *                     behind the middle of the capsule hair is still taken to that side. What is farther behind stays there
	 *   wind              cm/s
	 *   torso0, torso1    hair space to the space of the torso, like `from` and `to`
	 */
	function step(n, h, drive = {}) {
		prepare(h)
		if (!moveHead(drive.from, drive.to, n, h)) return reset()
		;({ hand0 = null, hand1 = null, sides = null, flat = 0, torso0 = null, torso1 = null } = drive)
		const hands = hand1 ? (drive.hands ?? hand1.length / 8) : 0
		let fastest = 0
		for (let m = 0; m < hands * 8; m += 4) {
			const way = (hand1[m] - hand0[m]) ** 2 + (hand1[m + 1] - hand0[m + 1]) ** 2 + (hand1[m + 2] - hand0[m + 2]) ** 2
			fastest = Math.max(fastest, Math.sqrt(way) / (n * h))
		}
		leave = 40 + 1.2 * fastest
		findPairs(hands)
		pulled.fill(0)
		for (let e = 0; e < pairCount; e += 2) pulled[strandOf[pairs[e]]] = 1
		findNear(n, h)
		touched.fill(0)
		share(n * h)
		for (let s = 0; s < n; s++) substep(h, s, n, drive.wind ?? still)
		if (P.memory) remember(n * h)
	}

	/** Hair that is moved far enough takes a little of that into its style, up to 3 cm, and forgets it again over seconds. */
	function remember(dt) {
		const learn = 1 - Math.exp(-6 * dt)
		const fade = Math.exp(-dt / 8)
		const most = 3 * P.memory
		for (let i = 0, o = 0; i < count; i++, o += 3) {
			const dx = x[o] - y[o] - kept[o]
			const dy = x[o + 1] - y[o + 1] - kept[o + 1]
			const dz = x[o + 2] - y[o + 2] - kept[o + 2]
			const away = Math.sqrt(dx * dx + dy * dy + dz * dz)
			const free = 0.05 * fromRoot[i]
			const share = away > free && away > 0 ? (1 - free / away) * learn : 0
			const kx = (kept[o] + dx * share) * fade
			const ky = (kept[o + 1] + dy * share) * fade
			const kz = (kept[o + 2] + dz * share) * fade
			const l = Math.sqrt(kx * kx + ky * ky + kz * kz)
			const limit = l > most ? most / l : 1
			kept[o] = kx * limit
			kept[o + 1] = ky * limit
			kept[o + 2] = kz * limit
		}
		for (let s = 0; s < strands.length; s++)
			for (let i = start[s], o = i * 3; i < start[s + 1] - 1; i++, o += 3) {
				const dx = E[o] + kept[o + 3] - kept[o]
				const dy = E[o + 1] + kept[o + 4] - kept[o + 1]
				const dz = E[o + 2] + kept[o + 5] - kept[o + 2]
				const l = L[i] / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1)
				bent[o] = dx * l
				bent[o + 1] = dy * l
				bent[o + 2] = dz * l
			}
	}

	function forget() {
		kept.fill(0)
		bent.set(E)
	}

	/**
	 * Points that may touch the body during the coming n substeps of h seconds: those that get there at one and a half times their
	 * speed. A hand can jerk a whole strand by some centimetres, even the points it does not touch.
	 */
	function findNear(n, h) {
		const time = 1.5 * n * h
		for (let i = 0, o = 0; i < count; i++, o += 3) {
			const most = pulled[strandOf[i]] ? 6 : 3
			let vx = v[o]
			let vy = v[o + 1]
			let vz = v[o + 2]
			const way = (pulled[strandOf[i]] ? 3 : 0.5) + Math.sqrt(vx * vx + vy * vy + vz * vz) * time
			if (torso1) {
				intoTorso(torso1, o)
				torso.probe(spot, 0, hit, false)
				near[i] = hit[3] < Math.min(most, clearTorso[i] + way) ? 2 : 0
			} else near[i] = 0
			sdf.probe(x, o, hit, false)
			if (hit[3] >= most) continue
			if (moving && !pulled[strandOf[i]]) {
				// Seen from the head: what moves along with it stands still
				const a = x[o]
				const b = x[o + 1]
				const c = x[o + 2]
				vx += (D[0] * a + D[1] * b + D[2] * c + S[0] - a) / h
				vy += (D[3] * a + D[4] * b + D[5] * c + S[1] - b) / h
				vz += (D[6] * a + D[7] * b + D[8] * c + S[2] - c) / h
				if (hit[3] < clear[i] + 0.5 + Math.sqrt(vx * vx + vy * vy + vz * vz) * time) near[i] |= 1
			} else if (hit[3] < clear[i] + way) near[i] |= 1
		}
	}

	function substep(h, s, n, wind) {
		xo.set(x)
		if (moving) turnWorld()
		const t = (s + 1) / n
		const gx = (down0[0] + (down1[0] - down0[0]) * t) * GRAVITY
		const gy = (down0[1] + (down1[1] - down0[1]) * t) * GRAVITY
		const gz = (down0[2] + (down1[2] - down0[2]) * t) * GRAVITY
		const drag = 1 - Math.exp(-P.air * h)
		for (let k = 0; k < strands.length; k++) {
			const a = start[k]
			const end = start[k + 1]
			for (let o = a * 3; o < a * 3 + 3; o++) x[o] = xp[o] = y[o]
			for (let i = a + 1, o = i * 3; i < end; i++, o += 3) {
				xp[o] = x[o]
				xp[o + 1] = x[o + 1]
				xp[o + 2] = x[o + 2]
				const vx = v[o] + h * (gx + support[o])
				const vy = v[o + 1] + h * (gy + support[o + 1])
				const vz = v[o + 2] + h * (gz + support[o + 2])
				x[o] += h * (vx + (wind[0] * open[i] - vx) * drag)
				x[o + 1] += h * (vy + (wind[1] * open[i] - vy) * drag)
				x[o + 2] += h * (vz + (wind[2] * open[i] - vz) * drag)
			}
			keepShape(a, end)
			for (let i = a + 1, o = i * 3; i < end; i++, o += 3) {
				x[o] += (y[o] + kept[o] - x[o]) * kHold[i]
				x[o + 1] += (y[o + 1] + kept[o + 1] - x[o + 1]) * kHold[i]
				x[o + 2] += (y[o + 2] + kept[o + 2] - x[o + 2]) * kHold[i]
			}
			keepLength(a, end, soft[k])
		}
		if (pairCount) {
			for (let m = 0; m < handNow.length; m++) handNow[m] = hand0[m] + (hand1[m] - hand0[m]) * t
			moved.fill(0)
			for (let e = 0; e < pairCount; e += 2) touchHand(pairs[e], pairs[e + 1] * 8, h, 1 / n)
		}
		touchHead(h)
		if (torso1) touchTorso(h, s, n)
		limitStretch()
		findVelocity(h)
	}

	function turnWorld() {
		for (let o = 0; o < count * 3; o += 3) {
			let a = x[o]
			let b = x[o + 1]
			let c = x[o + 2]
			x[o] = D[0] * a + D[1] * b + D[2] * c + S[0]
			x[o + 1] = D[3] * a + D[4] * b + D[5] * c + S[1]
			x[o + 2] = D[6] * a + D[7] * b + D[8] * c + S[2]
			a = v[o]
			b = v[o + 1]
			c = v[o + 2]
			v[o] = D[0] * a + D[1] * b + D[2] * c
			v[o + 1] = D[3] * a + D[4] * b + D[5] * c
			v[o + 2] = D[6] * a + D[7] * b + D[8] * c
		}
	}

	/** From root to tip, every segment wants its styled direction in the frame carried along from the segment before. */
	function keepShape(a, end) {
		let qx = 0
		let qy = 0
		let qz = 0
		let qw = 1
		for (let i = a, o = a * 3; i < end - 1; i++, o += 3) {
			const ex = bent[o]
			const ey = bent[o + 1]
			const ez = bent[o + 2]
			const ux = 2 * (qy * ez - qz * ey)
			const uy = 2 * (qz * ex - qx * ez)
			const uz = 2 * (qx * ey - qy * ex)
			const tx = ex + qw * ux + qy * uz - qz * uy
			const ty = ey + qw * uy + qz * ux - qx * uz
			const tz = ez + qw * uz + qx * uy - qy * ux
			const w = i === a ? 0 : 1
			const k = kShape[i]
			let dx = x[o + 3] - x[o]
			let dy = x[o + 4] - x[o + 1]
			let dz = x[o + 5] - x[o + 2]
			const cx = (tx - dx) * k
			const cy = (ty - dy) * k
			const cz = (tz - dz) * k
			x[o + 3] += cx
			x[o + 4] += cy
			x[o + 5] += cz
			if (w) {
				x[o] -= cx
				x[o + 1] -= cy
				x[o + 2] -= cz
			}
			dx += cx * (1 + w)
			dy += cy * (1 + w)
			dz += cz * (1 + w)
			// Shortest rotation from the wanted to the actual direction, on top of the one so far
			const l = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) * L[i] + 1e-12)
			let rw = 1 + (tx * dx + ty * dy + tz * dz) * l
			let rx = (ty * dz - tz * dy) * l
			let ry = (tz * dx - tx * dz) * l
			let rz = (tx * dy - ty * dx) * l
			if (rw < 1e-4) {
				rw = 0 // folded back completely: any axis will do
				rx = 1
				ry = 0
				rz = 0
			}
			const u = 1 / Math.sqrt(rx * rx + ry * ry + rz * rz + rw * rw)
			rx *= u
			ry *= u
			rz *= u
			rw *= u
			const nx = rw * qx + rx * qw + ry * qz - rz * qy
			const ny = rw * qy - rx * qz + ry * qw + rz * qx
			const nz = rw * qz + rx * qy - ry * qx + rz * qw
			qw = rw * qw - rx * qx - ry * qy - rz * qz
			qx = nx
			qy = ny
			qz = nz
		}
	}

	const [dirX, dirY, dirZ, upper, right] = Array.from({ length: 5 }, () => new Float64Array(64))

	/** All segments of a strand get their length back at once: a tridiagonal system, solved directly (Thomas). */
	function keepLength(a, end, give) {
		const last = end - a - 2
		let c = 0
		let d = 0
		let nx = 0
		let ny = 0
		let nz = 0
		for (let i = 0, o = a * 3; i <= last; i++, o += 3) {
			const dx = x[o + 3] - x[o]
			const dy = x[o + 4] - x[o + 1]
			const dz = x[o + 5] - x[o + 2]
			const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9
			const r = 1 / l
			const mx = dx * r
			const my = dy * r
			const mz = dz * r
			const most = 0.3 * L[a + i]
			const slack = rest[a + i] - L[a + i] // a spring at its styled length already pulls by that much; it must not count as an error
			const error = Math.max(slack - most, Math.min(most, rest[a + i] - l))
			const lower = i ? -(nx * mx + ny * my + nz * mz) : 0
			if (i) upper[i - 1] = c = lower * d // row i-1, whose divisor is still in d
			const divisor = 1 / ((i ? 2 : 1) + give - lower * c)
			right[i] = (error - lower * (i ? right[i - 1] : 0)) * divisor
			d = divisor
			dirX[i] = nx = mx
			dirY[i] = ny = my
			dirZ[i] = nz = mz
		}
		let force = 0
		for (let i = last, o = (a + last) * 3; i >= 0; i--, o -= 3) {
			force = i === last ? right[i] : right[i] - upper[i] * force
			x[o + 3] += dirX[i] * force
			x[o + 4] += dirY[i] * force
			x[o + 5] += dirZ[i] * force
			if (!i) break
			x[o] -= dirX[i] * force
			x[o + 1] -= dirY[i] * force
			x[o + 2] -= dirZ[i] * force
		}
	}

	/** Contact may have stretched hair; what is too long is let out from root to tip, so that it never looks like rubber. */
	function limitStretch() {
		for (let k = 0; k < strands.length; k++)
			for (let i = start[k], o = i * 3; i < start[k + 1] - 1; i++, o += 3) {
				const dx = x[o + 3] - x[o]
				const dy = x[o + 4] - x[o + 1]
				const dz = x[o + 5] - x[o + 2]
				const l2 = dx * dx + dy * dy + dz * dz
				if (l2 <= longest[i] * longest[i]) continue
				const r = longest[i] / Math.sqrt(l2)
				x[o + 3] = x[o] + dx * r
				x[o + 4] = x[o + 1] + dy * r
				x[o + 5] = x[o + 2] + dz * r
			}
	}

	/** Velocity from what really happened: dragged along by the head, limited after a squeeze, shared with neighbours. */
	function findVelocity(h) {
		const rate = 1 / h
		const mix = (1 - Math.exp(-P.visc * h)) * 0.5
		for (let k = 0; k < strands.length; k++) {
			let px = 0
			let py = 0
			let pz = 0
			const first = start[k] + 1
			const free = 1.6 * leave // the loose end of a lock that a hand moves swings faster, but does not crack
			for (let i = first, o = i * 3; i < start[k + 1]; i++, o += 3) {
				let vx = (x[o] - xp[o]) * rate - (x[o] - xo[o]) * P.follow
				let vy = (x[o + 1] - xp[o + 1]) * rate - (x[o + 1] - xo[o + 1]) * P.follow
				let vz = (x[o + 2] - xp[o + 2]) * rate - (x[o + 2] - xo[o + 2]) * P.follow
				if (pulled[k]) {
					const most = touched[i] ? leave : free
					const speed = Math.sqrt(vx * vx + vy * vy + vz * vz)
					if (speed > most) {
						vx *= most / speed
						vy *= most / speed
						vz *= most / speed
					}
				}
				if (i > first) {
					const mx = (vx - px) * mix
					const my = (vy - py) * mix
					const mz = (vz - pz) * mix
					vx -= mx
					vy -= my
					vz -= mz
					v[o - 3] = px + mx
					v[o - 2] = py + my
					v[o - 1] = pz + mz
				}
				v[o] = px = vx
				v[o + 1] = py = vy
				v[o + 2] = pz = vz
			}
		}
	}

	// ---- head and torso ----

	// How far this point of the skin moved during the substep. Handed over like `hit`, because numbers as arguments make garbage.
	const skin = new Float64Array(3)
	let friction = 0 // of the body that is being touched

	function touchHead(h) {
		skin.fill(0)
		friction = P.muSkin
		for (let k = 0; k < strands.length; k++)
			for (let i = start[k] + 1, o = i * 3; i < start[k + 1]; i++, o += 3) {
				if (!(near[i] & 1)) continue
				sdf.probe(x, o, hit, false)
				if (hit[3] >= clear[i]) continue
				sdf.probe(x, o, hit, true) // the direction costs more, so only where something touches
				press(o, clear, i, h)
			}
	}

	const spot = new Float32Array(3) // a particle, seen from the torso
	const now = new Float64Array(16)

	function intoTorso(m, o) {
		for (let c = 0; c < 3; c++) spot[c] = m[c] * x[o] + m[c + 4] * x[o + 1] + m[c + 8] * x[o + 2] + m[c + 12]
	}

	/** The same for a body that turns against the head: friction then drags hair along with it. */
	function touchTorso(h, s, n) {
		for (let m = 0; m < 16; m++) now[m] = torso0[m] + ((torso1[m] - torso0[m]) * (s + 1)) / n
		friction = P.muCloth
		for (let k = 0; k < strands.length; k++)
			for (let i = start[k] + 1, o = i * 3; i < start[k + 1]; i++, o += 3) {
				if (!(near[i] & 2)) continue
				intoTorso(now, o)
				torso.probe(spot, 0, hit, false)
				if (hit[3] >= clearTorso[i]) continue
				torso.probe(spot, 0, hit, true)
				const ax = hit[0]
				const ay = hit[1]
				const az = hit[2]
				hit[0] = now[0] * ax + now[1] * ay + now[2] * az
				hit[1] = now[4] * ax + now[5] * ay + now[6] * az
				hit[2] = now[8] * ax + now[9] * ay + now[10] * az
				// How far this point of the torso moves in one substep, from d(now * x) = 0
				const mx = -((torso1[0] - torso0[0]) * x[o] + (torso1[4] - torso0[4]) * x[o + 1] + (torso1[8] - torso0[8]) * x[o + 2] + torso1[12] - torso0[12]) / n
				const my = -((torso1[1] - torso0[1]) * x[o] + (torso1[5] - torso0[5]) * x[o + 1] + (torso1[9] - torso0[9]) * x[o + 2] + torso1[13] - torso0[13]) / n
				const mz = -((torso1[2] - torso0[2]) * x[o] + (torso1[6] - torso0[6]) * x[o + 1] + (torso1[10] - torso0[10]) * x[o + 2] + torso1[14] - torso0[14]) / n
				skin[0] = now[0] * mx + now[1] * my + now[2] * mz
				skin[1] = now[4] * mx + now[5] * my + now[6] * mz
				skin[2] = now[8] * mx + now[9] * my + now[10] * mz
				press(o, clearTorso, i, h)
			}
	}

	/** Moves a point that came too close out along the direction in `hit`, and takes back sliding over the skin. */
	function press(o, wanted, i, h) {
		// Where an open surface ends, the way out is shorter than the distance says; and a gentle push keeps hair from chattering.
		const depth = Math.min((wanted[i] - hit[3]) / Math.max(1, hit[4] * hit[4]), P.pushOut * h)
		// The body stops hair but must not throw it: what the push does beyond ending the approach is hidden from the velocity by
		// moving the starting point along. Otherwise hair at a sharp edge, pulled back by its hold, would tremble for ever.
		const approach = (x[o] - xp[o] - skin[0]) * hit[0] + (x[o + 1] - xp[o + 1] - skin[1]) * hit[1] + (x[o + 2] - xp[o + 2] - skin[2]) * hit[2]
		const thrown = Math.max(0, depth + Math.min(0, approach))
		for (let c = 0; c < 3; c++) {
			x[o + c] += hit[c] * depth
			xp[o + c] += hit[c] * thrown
		}
		let dx = x[o] - xo[o] - skin[0]
		let dy = x[o + 1] - xo[o + 1] - skin[1]
		let dz = x[o + 2] - xo[o + 2] - skin[2]
		const d = dx * hit[0] + dy * hit[1] + dz * hit[2]
		dx -= d * hit[0]
		dy -= d * hit[1]
		dz -= d * hit[2]
		const slip = Math.sqrt(dx * dx + dy * dy + dz * dz)
		if (slip < 1e-9) return
		const back = Math.min(1, (friction * depth) / slip)
		x[o] -= dx * back
		x[o + 1] -= dy * back
		x[o + 2] -= dz * back
	}

	// ---- hand ----

	let pairs = new Uint32Array(8192) // segment, capsule, segment, capsule, ...
	let pairCount = 0
	let handNow = new Float64Array(0)
	let balls = new Float64Array(0) // per capsule: middle and reach

	/** Which hair segments may touch which capsules during the coming substeps. */
	function findPairs(hands) {
		pairCount = 0
		if (!hands) return
		if (handNow.length !== hands * 8) {
			handNow = new Float64Array(hands * 8)
			balls = new Float64Array(hands * 4)
		}
		for (let m = 0; m < hands; m++) {
			// A ball around each capsule: most hair in the box is not even near it.
			const b = m * 8
			const long = (hand1[b + 4] - hand1[b]) ** 2 + (hand1[b + 5] - hand1[b + 1]) ** 2 + (hand1[b + 6] - hand1[b + 2]) ** 2
			for (let c = 0; c < 3; c++) balls[m * 4 + c] = (hand1[b + c] + hand1[b + 4 + c]) / 2
			balls[m * 4 + 3] = Math.sqrt(long) / 2 + Math.max(hand1[b + 3], hand1[b + 7]) + 2.5
		}
		let x0 = Infinity
		let y0 = Infinity
		let z0 = Infinity
		let x1 = -Infinity
		let y1 = -Infinity
		let z1 = -Infinity
		for (let m = 0; m < hands * 8; m += 4) {
			const r = hand1[m + 3] + 4
			x0 = Math.min(x0, hand0[m] - r, hand1[m] - r)
			y0 = Math.min(y0, hand0[m + 1] - r, hand1[m + 1] - r)
			z0 = Math.min(z0, hand0[m + 2] - r, hand1[m + 2] - r)
			x1 = Math.max(x1, hand0[m] + r, hand1[m] + r)
			y1 = Math.max(y1, hand0[m + 1] + r, hand1[m + 1] + r)
			z1 = Math.max(z1, hand0[m + 2] + r, hand1[m + 2] + r)
		}
		for (let k = 0; k < strands.length; k++)
			for (let i = start[k], o = i * 3; i < start[k + 1] - 1; i++, o += 3) {
				const mx = (x[o] + x[o + 3]) / 2
				const my = (x[o + 1] + x[o + 4]) / 2
				const mz = (x[o + 2] + x[o + 5]) / 2
				if (mx < x0 || my < y0 || mz < z0 || mx > x1 || my > y1 || mz > z1) continue
				const own = L[i] / 2 + thick[i]
				for (let m = 0; m < hands; m++) {
					const near = balls[m * 4 + 3] + own
					if ((mx - balls[m * 4]) ** 2 + (my - balls[m * 4 + 1]) ** 2 + (mz - balls[m * 4 + 2]) ** 2 > near * near) continue
					const b = m * 8
					const dx = hand1[b + 4] - hand1[b]
					const dy = hand1[b + 5] - hand1[b + 1]
					const dz = hand1[b + 6] - hand1[b + 2]
					const ax = mx - hand1[b]
					const ay = my - hand1[b + 1]
					const az = mz - hand1[b + 2]
					const t = Math.max(0, Math.min(1, (ax * dx + ay * dy + az * dz) / (dx * dx + dy * dy + dz * dz)))
					const r = Math.max(hand1[b + 3], hand1[b + 7]) + own + 2.5
					if ((ax - dx * t) ** 2 + (ay - dy * t) ** 2 + (az - dz * t) ** 2 >= r * r) continue
					if (pairCount === pairs.length) {
						const more = new Uint32Array(pairs.length * 2)
						more.set(pairs)
						pairs = more
					}
					pairs[pairCount++] = i
					pairs[pairCount++] = m
				}
			}
	}

	/** One hair segment (from particle i) against one capsule (b: where it starts in the list). */
	function touchHand(i, b, h, part) {
		const o = i * 3
		const w = i === start[strandOf[i]] ? 0 : 1
		const ax = handNow[b]
		const ay = handNow[b + 1]
		const az = handNow[b + 2]
		// Closest points of the two segments: s on the hair, t on the capsule
		const ux = x[o + 3] - x[o]
		const uy = x[o + 4] - x[o + 1]
		const uz = x[o + 5] - x[o + 2]
		const vx = handNow[b + 4] - ax
		const vy = handNow[b + 5] - ay
		const vz = handNow[b + 6] - az
		const rx = x[o] - ax
		const ry = x[o + 1] - ay
		const rz = x[o + 2] - az
		const A = ux * ux + uy * uy + uz * uz
		const B = ux * vx + uy * vy + uz * vz
		const C = ux * rx + uy * ry + uz * rz
		const F = vx * rx + vy * ry + vz * rz
		const V = vx * vx + vy * vy + vz * vz
		const den = A * V - B * B
		let s = den > 1e-6 * A * V ? Math.max(0, Math.min(1, (B * F - C * V) / den)) : 0.5
		let t = (B * s + F) / V
		if (t < 0) {
			t = 0
			s = Math.max(0, Math.min(1, -C / A))
		} else if (t > 1) {
			t = 1
			s = Math.max(0, Math.min(1, (B - C) / A))
		}
		let nx = rx + ux * s - vx * t
		let ny = ry + uy * s - vy * t
		let nz = rz + uz * s - vz * t
		const R = hand1[b + 3] + (hand1[b + 7] - hand1[b + 3]) * t + thick[i]
		let depth = 0
		if (sides && b < flat * 8) {
			// The inside of a hand presses hair to its own side, and closed fingers leave no gap.
			const c = b >> 1
			const sx = sides[c]
			const sy = sides[c + 1]
			const sz = sides[c + 2]
			const a = nx * sx + ny * sy + nz * sz
			if (a >= -sides[c + 3]) {
				const f = ((nx - a * sx) ** 2 + (ny - a * sy) ** 2 + (nz - a * sz) ** 2) / (R * R * 1.7)
				if (f >= 1) return
				depth = R * Math.sqrt(1 - f) - a
				if (depth <= 0) return
				nx = sx
				ny = sy
				nz = sz
			}
		}
		if (!depth) {
			const l = Math.sqrt(nx * nx + ny * ny + nz * nz)
			if (l >= R || l < 1e-6) return
			depth = R - l
			nx /= l
			ny /= l
			nz /= l
		}
		touched[i] = touched[i + 1] = 1
		const p = 1 - s
		const m = Math.max(0.25, w * p * p + s * s) // beside a pinned root the lever would become endless
		// Several fingers together push no faster than one, or they would fling hair away
		const push = Math.min(depth, leave * h - moved[i])
		if (push <= 0) return
		moved[i] += push
		const f0 = (w * p * push) / m
		const f1 = (s * push) / m
		x[o] += nx * f0
		x[o + 1] += ny * f0
		x[o + 2] += nz * f0
		x[o + 3] += nx * f1
		x[o + 4] += ny * f1
		x[o + 5] += nz * f1

		// Friction: how the touched point of the hair moved against the skin during this substep, split along and across the hair
		let dx = (x[o] - xo[o]) * p + (x[o + 3] - xo[o + 3]) * s - ((hand1[b] - hand0[b]) * (1 - t) + (hand1[b + 4] - hand0[b + 4]) * t) * part
		let dy = (x[o + 1] - xo[o + 1]) * p + (x[o + 4] - xo[o + 4]) * s - ((hand1[b + 1] - hand0[b + 1]) * (1 - t) + (hand1[b + 5] - hand0[b + 5]) * t) * part
		let dz = (x[o + 2] - xo[o + 2]) * p + (x[o + 5] - xo[o + 5]) * s - ((hand1[b + 2] - hand0[b + 2]) * (1 - t) + (hand1[b + 6] - hand0[b + 6]) * t) * part
		const dn = dx * nx + dy * ny + dz * nz
		dx -= dn * nx
		dy -= dn * ny
		dz -= dn * nz
		const l = 1 / Math.sqrt(A)
		const hx = ux * l
		const hy = uy * l
		const hz = uz * l
		const along = dx * hx + dy * hy + dz * hz
		dx -= along * hx
		dy -= along * hy
		dz -= along * hz
		const across = Math.sqrt(dx * dx + dy * dy + dz * dz)
		const load = push + P.grip * h * h
		const backAlong = (along * Math.min(1, (P.muAlong * load) / (Math.abs(along) + 1e-9))) / m
		const backAcross = Math.min(1, (P.muAcross * load) / (across + 1e-9)) / m
		dx = dx * backAcross + hx * backAlong
		dy = dy * backAcross + hy * backAlong
		dz = dz * backAcross + hz * backAlong
		x[o] -= dx * p * w
		x[o + 1] -= dy * p * w
		x[o + 2] -= dz * p * w
		x[o + 3] -= dx * s
		x[o + 4] -= dy * s
		x[o + 5] -= dz * s
	}

	// ---- hair against hair ----

	const grid = new Float32Array(NX * NY * NZ * 4) // mass and momentum
	const styledMass = new Float32Array(NX * NY * NZ)
	const cell = new Int32Array(8)
	const weight = new Float64Array(8)
	spread()
	for (let i = 0; i < styledMass.length; i++) styledMass[i] = grid[i * 4]

	/** The eight cells around a point and its share in each; false outside the grid. */
	function locate(o) {
		const a = (x[o] - OX) / CELL
		const b = (x[o + 1] - OY) / CELL
		const c = (x[o + 2] - OZ) / CELL
		const i = Math.floor(a)
		const j = Math.floor(b)
		const k = Math.floor(c)
		if (i < 0 || j < 0 || k < 0 || i > NX - 2 || j > NY - 2 || k > NZ - 2) return false
		const fx = a - i
		const fy = b - j
		const fz = c - k
		const base = i + NX * (j + NY * k)
		for (let n = 0; n < 8; n++) {
			cell[n] = base + (n & 1) + (n & 2 ? NX : 0) + (n & 4 ? NX * NY : 0)
			weight[n] = (n & 1 ? fx : 1 - fx) * (n & 2 ? fy : 1 - fy) * (n & 4 ? fz : 1 - fz)
		}
		return true
	}

	function spread() {
		grid.fill(0)
		for (let i = 0, o = 0; i < count; i++, o += 3) {
			if (!locate(o)) continue
			for (let n = 0; n < 8; n++) {
				const w = weight[n]
				const g = cell[n] * 4
				grid[g] += w
				grid[g + 1] += w * v[o]
				grid[g + 2] += w * v[o + 1]
				grid[g + 3] += w * v[o + 2]
			}
		}
	}

	/** Strands nearby share velocity, and where more hair gathers than in the styled pose it pushes apart. Once per frame. */
	function share(dt) {
		spread()
		const friction = 1 - Math.exp(-P.hairFriction * dt)
		const pressure = (P.hairPush * dt) / CELL
		for (let k = 0; k < strands.length; k++)
			for (let i = start[k] + 1, o = i * 3; i < start[k + 1]; i++, o += 3) {
				if (!locate(o)) continue
				let mass = 0
				let vx = 0
				let vy = 0
				let vz = 0
				let gx = 0
				let gy = 0
				let gz = 0
				for (let n = 0; n < 8; n++) {
					const g = cell[n] * 4
					const w = weight[n]
					mass += w * grid[g]
					vx += w * grid[g + 1]
					vy += w * grid[g + 2]
					vz += w * grid[g + 3]
					const over = Math.min(3, Math.max(0, grid[g] - 1.3 * styledMass[cell[n]] - 1) / P.crowd)
					gx += n & 1 ? over : -over
					gy += n & 2 ? over : -over
					gz += n & 4 ? over : -over
				}
				if (mass < 1e-3) continue
				v[o] += (vx / mass - v[o]) * friction - gx * pressure
				v[o + 1] += (vy / mass - v[o + 1]) * friction - gy * pressure
				v[o + 2] += (vz / mass - v[o + 2]) * friction - gz * pressure
			}
	}

	// ---- results ----

	function reset() {
		x.set(y)
		v.fill(0)
		forget()
	}

	/** Fills `rotation`: how the hair around each particle has turned against the styled pose. Once per frame, for drawing. */
	function rotations() {
		for (let k = 0; k < strands.length; k++) {
			let qx = 0
			let qy = 0
			let qz = 0
			let qw = 1
			const a = start[k]
			const end = start[k + 1]
			for (let i = a, o = a * 3; i < end; i++, o += 3) {
				const px = qx
				const py = qy
				const pz = qz
				const pw = qw
				if (i < end - 1) {
					const ex = E[o]
					const ey = E[o + 1]
					const ez = E[o + 2]
					const ux = 2 * (qy * ez - qz * ey)
					const uy = 2 * (qz * ex - qx * ez)
					const uz = 2 * (qx * ey - qy * ex)
					const tx = ex + qw * ux + qy * uz - qz * uy
					const ty = ey + qw * uy + qz * ux - qx * uz
					const tz = ez + qw * uz + qx * uy - qy * ux
					const dx = x[o + 3] - x[o]
					const dy = x[o + 4] - x[o + 1]
					const dz = x[o + 5] - x[o + 2]
					const l = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) * L[i] + 1e-12)
					let rw = 1 + (tx * dx + ty * dy + tz * dz) * l
					let rx = (ty * dz - tz * dy) * l
					let ry = (tz * dx - tx * dz) * l
					let rz = (tx * dy - ty * dx) * l
					if (rw < 1e-4) {
						rw = 0
						rx = 1
						ry = 0
						rz = 0
					}
					const u = 1 / Math.sqrt(rx * rx + ry * ry + rz * rz + rw * rw)
					rx *= u
					ry *= u
					rz *= u
					rw *= u
					const nx = rw * qx + rx * qw + ry * qz - rz * qy
					const ny = rw * qy - rx * qz + ry * qw + rz * qx
					const nz = rw * qz + rx * qy - ry * qx + rz * qw
					qw = rw * qw - rx * qx - ry * qy - rz * qz
					qx = nx
					qy = ny
					qz = nz
				}
				// Halfway between the segment before and the one after
				const inner = i === a ? 0 : 1
				const mx = px * inner + qx
				const my = py * inner + qy
				const mz = pz * inner + qz
				const mw = pw * inner + qw
				const s = 1 / Math.sqrt(mx * mx + my * my + mz * mz + mw * mw)
				q[i * 4] = mx * s
				q[i * 4 + 1] = my * s
				q[i * 4 + 2] = mz * s
				q[i * 4 + 3] = mw * s
			}
		}
	}

	return {
		count,
		start,
		position: x,
		styled: y,
		velocity: v,
		rotation: q,
		lengths: L,
		springy: Uint8Array.from(strands, ({ spring }) => (spring ? 1 : 0)), // per strand: whether it may get longer
		/** Per particle, 0 to 1: the share of the wind that arrives there. */
		open,
		step,
		rotations,
		reset,

		/** Changes settings without starting over, for example `stiffness` or `hold`. */
		tune(changes) {
			Object.assign(P, changes)
			preparedFor = 0
			if (!P.memory) forget()
		},

		/** Takes speed out of everything, for hair that is to settle quickly. */
		slow(factor) {
			for (let i = 0; i < v.length; i++) v[i] *= factor
		},

		/** The most that memory still holds anywhere, in cm. */
		ruffled() {
			let most = 0
			for (let o = 0; o < kept.length; o += 3) most = Math.max(most, kept[o] * kept[o] + kept[o + 1] * kept[o + 1] + kept[o + 2] * kept[o + 2])
			return Math.sqrt(most)
		},

		/** How far any particle has come since the last call, in cm. */
		travelled() {
			let most = 0
			for (let o = 0; o < x.length; o += 3) most = Math.max(most, (x[o] - seen[o]) ** 2 + (x[o + 1] - seen[o + 1]) ** 2 + (x[o + 2] - seen[o + 2]) ** 2)
			seen.set(x)
			return Math.sqrt(most)
		},

		/** cm/s of the fastest particle. */
		speed() {
			let most = 0
			for (let o = 0; o < v.length; o += 3) most = Math.max(most, v[o] * v[o] + v[o + 1] * v[o + 1] + v[o + 2] * v[o + 2])
			return Math.sqrt(most)
		},
	}
}
