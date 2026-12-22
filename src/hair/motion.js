// What moves the hair of the demo: the head and the wind, as functions of time. Page, checks and filmstrips all use these, so
// they all see the same motion.
import { MathUtils, Matrix4, Quaternion, Euler, Vector3 } from "three"

const { clamp, degToRad, lerp } = MathUtils

/** 0 to 1 with a soft start and end. */
export const ease = (t) => MathUtils.smoothstep(t, 0, 1)

/** Seconds after which turn and nod start again. The second half is rest, in which hair settles. */
const PERIOD = 5

// Swings up in a third of a second, stops softly between 2 and 2.5 s
const burst = (t) => Math.min(1, t * 3) * (1 - ease((t - 2) / 0.5))

/** Head motions by name: (seconds, out) => out = [yaw, pitch, roll] in radians. */
export const MOTIONS = {
	still: (t, out) => set(out, 0, 0, 0),
	idle(t, out) {
		const start = ease(t) // begins upright
		return set(out, start * (0.07 * Math.sin(t * 0.63) + 0.03 * Math.sin(t * 1.37 + 1)), start * 0.035 * Math.sin(t * 0.83 + 0.5), start * 0.025 * Math.sin(t * 0.47 + 2))
	},
	turn: (t, out) => set(out, 0.75 * burst(t % PERIOD) * Math.sin(2 * Math.PI * 0.75 * (t % PERIOD)), 0, 0),
	nod: (t, out) => set(out, 0, 0.4 * burst(t % PERIOD) * Math.sin(2 * Math.PI * 0.8 * (t % PERIOD)), 0),
}

function set(out, yaw, pitch, roll) {
	out[0] = yaw
	out[1] = pitch
	out[2] = roll
	return out
}

const NECK = new Vector3(0, -8, -6) // about which the bust turns, in hair space
const ONE = new Vector3(1, 1, 1)
const [place, euler, quaternion] = [new Vector3(), new Euler(), new Quaternion()]

/** The matrix of a head that is turned about its neck by [yaw, pitch, roll]. */
export function poseHead([yaw, pitch, roll], out = new Matrix4()) {
	quaternion.setFromEuler(euler.set(pitch, yaw, roll, "YXZ"))
	place.copy(NECK).applyQuaternion(quaternion).negate().add(NECK)
	return out.compose(place, quaternion, ONE)
}

/**
 * Wind at a time: `speed` in m/s, `from` in degrees around the head (0 = in the face, 90 = from +X). It comes in gusts
 * between 20 and 100 percent of the speed and rises a little. Returns `out` in cm/s, as the physics wants it.
 */
export function windAt(t, speed, from, out = new Vector3()) {
	const gust = 0.6 + 0.4 * Math.sin(t * 1.9) * Math.sin(t * 0.7 + 1)
	const angle = degToRad(from)
	return out.set(-Math.sin(angle), 0.13, -Math.cos(angle)).multiplyScalar(speed * 100 * gust)
}

const REACH = [1.2, 0.6, 0.6] // rad, as far as a pointer can turn and tilt the head

/**
 * Lets a pointer drag the head: call `drag(dx, dy, azimuth)` with pixels and the camera's angle around the head while it is
 * held, `release()` afterwards, and `update(dt)` in every frame, which returns [yaw, pitch, roll]. The side of the head that
 * faces the camera follows the pointer, softly, and the head swings back when released.
 */
export function createHeadDrag() {
	const wanted = [0, 0, 0]
	const now = [0, 0, 0]
	let held = false
	return {
		drag(dx, dy, azimuth = 0) {
			held = true
			wanted[0] += dx * 0.008
			wanted[1] += dy * 0.006 * Math.cos(azimuth)
			wanted[2] -= dy * 0.006 * Math.sin(azimuth)
			for (let i = 0; i < 3; i++) wanted[i] = clamp(wanted[i], -REACH[i], REACH[i])
		},
		release() {
			held = false
			wanted.fill(0)
		},
		update(dt) {
			const share = 1 - Math.exp(-dt * (held ? 14 : 5))
			for (let i = 0; i < 3; i++) now[i] = Math.abs(wanted[i] - now[i]) < 1e-5 ? wanted[i] : lerp(now[i], wanted[i], share)
			return now
		},
	}
}
