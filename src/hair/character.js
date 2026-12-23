// A woman or a man who carries the hair: a skinned upper body in place of the bust.
//
// Everything is measured in the skeleton's rest pose and moved by its bones. The solver never sees a skinned vertex: it gets two
// distance fields, one that moves with the head and one that moves with the chest.
import { BufferAttribute, BufferGeometry, Euler, Group, MathUtils, Matrix4, Mesh, Quaternion, Vector3 } from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { createArm, createHandPose, createJoint, settle } from "./arm.js"
import { createGesture } from "./gesture.js"
import { createHeadField } from "./head.js"
import { meshSdf } from "./sdf.js"
import { feelHair } from "./touch.js"

const { clamp, smoothstep } = MathUtils
const ease = (t) => smoothstep(t, 0, 1)

/** Which bones do what. `*` stands for the side, L or R. Another skeleton needs its own table and nothing else. */
export const BONES = {
	chest: "spine02", // carries neck and arms
	neck: ["neck01", "neck02", "neck03"], // from below; a turn of the head is shared between them and the head
	head: "head",
	shoulder: ["clavicle_*", "shoulder01_*"],
	upperArm: ["upperarm01_*", "upperarm02_*"],
	forearm: ["lowerarm01_*", "lowerarm02_*"],
	wrist: "wrist_*",
	fingers: [1, 2, 3, 4, 5].map((finger) => [1, 2, 3].map((bone) => `finger${finger}-${bone}_*`)), // the thumb first
}

/**
 * What differs from body to body. `origin` is the place in the file that becomes the origin of hair space: the skull then lies
 * where the bust has its own, and all hairstyles fit. The rest goes to createHeadField().
 */
export const BODIES = {
	woman: {
		url: "/model/woman.glb",
		origin: [0, 140.94, 9.6],
		hairline: [90.5, 90, 89, 88.5, 90.5, 97, 104, 108, 98, 79, 76, 86, 96, 99, 100, 100, 100],
	},
	man: {
		url: "/model/man.glb",
		origin: [0, 155.24, 10.3],
		hairline: [89, 88.5, 87.5, 87, 89, 95, 103, 107, 96, 78, 75, 86, 94, 97, 98, 98, 98],
	},
}

const RISE = 1.1 // s in which an arm comes up from hanging
const SINK = 1.15 // s in which it goes down again
const INTO = 0.25 // s of a take that happen while the arm is still coming, and again while it is already going

const UPRIGHT = [0, 0, 0]
const SHOULDER = 8 // cm around the joint that count as shoulder and not as arm
const NECK = [3, 7] // cm above its first joint: from here on it moves with the head, up to there with the trunk

/** Where the last bone of a finger ends: noted in the file, or the bone after it. */
function tipOf(bone) {
	const { tail } = bone.userData
	const next = bone.children.find((child) => child.isBone)
	if (!tail && !next) throw new Error(`The finger bone "${bone.name}" has no end: neither userData.tail nor a bone after it.`)
	return bone.localToWorld(tail ? new Vector3(...tail) : next.position.clone())
}

/** What a bone belongs to, by the bone itself or the nearest one above it that the table names. */
function regionOf(bone, bones) {
	const is = (names, name) => [names].flat().some((n) => ["L", "R"].some((side) => n.replace("*", side) === name))
	for (let b = bone; b?.isBone; b = b.parent) {
		if (is(bones.head, b.name)) return "head"
		if (is(bones.neck, b.name)) return "neck"
		if (is([bones.upperArm, bones.forearm, bones.wrist].flat(), b.name)) return "arm"
		if (is(bones.shoulder, b.name)) return "shoulder"
	}
	return "trunk"
}

/** Loads one of BODIES, or your own description of the same form, and makes a character of it. */
export async function loadCharacter(name, bones) {
	const description = typeof name === "string" ? BODIES[name] : name
	if (!description) throw new Error(`Unknown body "${name}". Use one of: ${Object.keys(BODIES).join(", ")}`)
	const { url, ...measures } = description
	const { scene } = await new GLTFLoader().loadAsync(url)
	return createCharacter(scene, measures, bones)
}

/**
 * Makes a character of a skinned figure in centimetres that looks along +Z. It is moved so that hair space at rest is the space of
 * the world. `bones` is a table like BONES.
 *
 *   object   add it to the scene
 *   anchor   add the hair to it: it moves with the head
 *   field    the head field for createHairSystem(), shoulders included
 *   arms     left and right, see arm.js
 *   pose()   moves the head and lets a hand play a gesture; fills `drivers` for physics.update()
 *
 * After every new hairstyle call prepare(system.blocks), so that hands feel the new hair. Then play(name, side) returns a gesture
 * for pose().
 */
export function createCharacter(object, { origin = [0, 0, 0], ...measures } = {}, bones = BONES) {
	object.position.set(...origin).negate()
	object.updateMatrixWorld(true)

	const parts = []
	object.traverse((o) => {
		if (!o.isSkinnedMesh) return
		o.castShadow = o.receiveShadow = true
		o.frustumCulled = false // three.js would cull by the pose at rest
		parts.push(o)
	})

	const joint = (name, above, side = "") => {
		const bone = object.getObjectByName(name.replace("*", side))
		if (!bone) throw new Error(`The figure has no bone "${name.replace("*", side)}". Pass a table like BONES that fits this skeleton.`)
		return createJoint(bone, above)
	}
	/** Joints that follow each other from the first name to the last. */
	const chain = (names, above, side) => names.map((name) => (above = joint(name, above, side)))
	const chest = joint(bones.chest, null)
	const neck = chain([...bones.neck, bones.head], chest)
	const head = neck.at(-1)
	const arms = [1, -1].map((side) => {
		const letter = side > 0 ? "L" : "R"
		const shoulder = chain(bones.shoulder, chest, letter)
		const upperArm = chain(bones.upperArm, shoulder.at(-1), letter)
		const forearm = chain(bones.forearm, upperArm.at(-1), letter)
		const wrist = joint(bones.wrist, forearm.at(-1), letter)
		const fingers = bones.fingers.map((finger) => chain(finger, wrist, letter))
		return createArm({
			side,
			chest,
			joints: { shoulder, upperArm, forearm, wrist, fingers },
			tips: fingers.map(([, , last]) => tipOf(last.bone)),
			trunk: (x, y, z) => field.torso(x, y, z),
		})
	})

	const anchor = new Group()
	head.bone.attach(anchor)

	// The two bodies that hair collides with, both in hair space, measured with hanging arms. The head has the upper neck and the
	// trunk the lower one, with a stretch in both: so neither sticks out of the real neck when the head nods. The trunk ends at the
	// round of the shoulders; what an arm takes along when it is lifted comes from its capsules.
	for (const arm of arms) arm.hang()
	object.updateMatrixWorld(true)
	const regions = new Map(parts.map(({ skeleton }) => [skeleton, skeleton.bones.map((bone) => regionOf(bone, bones))]))
	for (const arm of arms) arm.fit(skinOf(arm, parts))
	const upwards = new Vector3().subVectors(head.at, neck[0].at).normalize()
	const height = (place) => upwards.dot(place) - upwards.dot(neck[0].at) // cm along the neck, from its first joint
	const skull = solid(parts, regions, (region, place) => (region === "head" || region === "neck") && height(place) > NECK[0])
	const trunk = solid(parts, regions, (region, place) => {
		if (region === "arm") return arms.some(({ socket }) => socket.distanceTo(place) < SHOULDER)
		if (region === "head") return height(place) < NECK[0] + 1 // the throat; the chin stays out
		return region !== "neck" || height(place) < NECK[1]
	})
	const field = createHeadField(new Mesh(skull), { ...measures, distance: meshSdf(skull, undefined, true), torso: meshSdf(trunk, undefined, true) })
	bindScalp(parts, head.bone, field)

	const atRest = chest.bone.matrixWorld.clone().invert()
	const capsules = new Float32Array(arms[0].count * 8)
	const sides = new Float32Array(arms[0].flat * 4)
	const drivers = { head: anchor.matrixWorld, torso: new Matrix4(), capsules: null, sides: null }
	const [whole, part] = [new Quaternion(), new Quaternion()]
	const euler = new Euler()
	const lean = [0, 0, 0]
	const hand = createHandPose()
	let blocks = []
	let touch = null
	let moving = null // the arm that does not hang
	const gestures = new Map()

	/** Takes a hand pose along with the head, like the hair below its fingers: wholly beside the face, not at all where it lies on the chest. */
	function carry({ wrist, along, palm }) {
		const share = smoothstep(wrist.y + 12 * along.y, -14, -4)
		part.identity().slerp(head.turn, share)
		along.applyQuaternion(part)
		palm.applyQuaternion(part)
		const { x, y, z } = wrist
		wrist.sub(head.at).applyQuaternion(head.turn).add(head.place)
		wrist.set(x + (wrist.x - x) * share, y + (wrist.y - y) * share, z + (wrist.z - z) * share)
	}

	/** Lets an arm play its gesture at t seconds: up from hanging, over the hair, and down again. */
	function perform({ take, arm, swivels, duration }, t) {
		const at = clamp(t - RISE + INTO, 0, take.duration)
		take.at(at, hand)
		carry(hand)
		const n = Math.min((at / take.duration) * (swivels.length - 1), swivels.length - 1.001)
		arm.reach(hand, swivels[Math.floor(n)] * (1 - (n % 1)) + swivels[Math.floor(n) + 1] * (n % 1))
		// On the way up the elbow folds first, then the upper arm rises, and the hand opens last: so it stays close to the body instead
		// of reaching out. On the way down the hand lets go as soon as it leaves the hair; then the elbow opens, or the hand would brush
		// the own shoulder.
		const left = duration - t
		const upper = 1 - Math.min(ease((t - 0.2 * RISE) / (0.8 * RISE)), ease(left / (0.85 * SINK)))
		const lower = 1 - Math.min(ease(t / (0.7 * RISE)), ease((left - 0.1 * SINK) / (0.9 * SINK)))
		const open = 1 - Math.min(ease((t - 0.3 * RISE) / (0.7 * RISE)), ease((left - 0.45) / 0.9))
		if (upper > 0 || lower > 0 || open > 0) arm.relax(upper, lower, open)
		arm.writeCapsules(capsules)
		// A resting arm touches nothing, so it grows into the world of the hair and out of it again
		const thick = Math.min(ease(t / 0.4), ease((duration - t) / 0.4))
		for (let o = 3; o < capsules.length; o += 4) capsules[o] *= thick
		drivers.capsules = capsules
		drivers.sides = take.flat || take.grip ? arm.writeSides(sides, take.grip) : null
	}

	const character = {
		object,
		anchor,
		field,
		parts,
		arms,
		drivers,

		/** The hairstyle that hands are going to feel: the blocks of a hair system. */
		prepare(next) {
			blocks = next
			touch = null
			gestures.clear()
		},

		/** A gesture of gesture.js with the left (1) or the right (-1) hand, from the hanging arm and back: { duration, take, ... }. */
		play(name, side = 1) {
			const key = `${name} ${side}`
			if (!gestures.has(key)) {
				touch ??= feelHair(blocks, field.body)
				const arm = arms[side > 0 ? 0 : 1]
				const take = createGesture(name, { touch, center: field.center, side, shape: arm.shape, arm })
				gestures.set(key, { take, arm, swivels: arm.plan(take.poses), duration: RISE + take.duration + SINK - 2 * INTO })
				arm.relax(1, 1, 1) // it went through all of that; until it plays, it hangs
			}
			return gestures.get(key)
		},

		/**
		 * The whole figure at one moment. The head is turned by `angles`, [yaw, pitch, roll] in radians, shared between neck and head. A
		 * `gesture` from play() is shown at its second `t`; the head then leans towards the hand by itself.
		 */
		pose({ angles = UPRIGHT, gesture = null, t = 0 } = {}) {
			const playing = gesture && t > 0 && t < gesture.duration
			if (playing) gesture.take.lean(t - RISE + INTO, lean)
			else lean.fill(0)
			whole.setFromEuler(euler.set(angles[1] + lean[1], angles[0] + lean[0], angles[2] + lean[2], "YXZ"))
			settle(chest)
			for (const joint of neck) {
				joint.q.identity().slerp(whole, 1 / neck.length)
				settle(joint)
			}
			if (moving && !(playing && gesture.arm === moving)) {
				moving.relax(1, 1, 1)
				moving = null
			}
			drivers.capsules = drivers.sides = null
			if (playing) {
				moving = gesture.arm
				perform(gesture, t)
			}
			object.updateMatrixWorld(true)
			drivers.torso.multiplyMatrices(chest.bone.matrixWorld, atRest)
			return character
		},
	}
	return character.pose()
}

/**
 * Skin that carries hair belongs to the skull, also at the nape, where figures give it to the neck: or it would slide away under its
 * hair whenever the head moves. Below the hairline the neck takes over within some centimetres.
 */
function bindScalp(parts, bone, { center, hairline }) {
	const v = new Vector3()
	for (const part of parts) {
		const { position, skinIndex, skinWeight } = part.geometry.attributes
		const own = part.skeleton.bones.indexOf(bone)
		for (let i = 0; i < position.count; i++) {
			part.getVertexPosition(i, v).applyMatrix4(part.matrixWorld).sub(center)
			// The hairline is an angle seen from the centre of the head, so arms and collar have to be kept out by their distance
			const share = smoothstep(hairline(v.x, v.y, v.z), -2, 0) * (1 - smoothstep(v.length(), 11, 15))
			if (!share) continue
			const weights = [0, 1, 2, 3].map((k) => (skinIndex.getComponent(i, k) === own ? -1 : 1) * skinWeight.getComponent(i, k))
			const slot = weights.indexOf(Math.min(...weights)) // of the head, or else of the bone that matters least
			for (let k = 0; k < 4; k++) skinWeight.setComponent(i, k, k === slot ? share + Math.max(0, -weights[k]) * (1 - share) : weights[k] * (1 - share))
			skinIndex.setComponent(i, slot, own)
		}
		part.normalizeSkinWeights()
	}
}

/** The outer surface of an arm as it is now: for every vertex the joint it follows most and its place. */
function skinOf({ joints }, parts) {
	const owner = new Map(joints.map((joint) => [joint.bone, joint]))
	const jointOf = (bone) => {
		while (bone?.isBone && !owner.has(bone)) bone = bone.parent
		return owner.get(bone)
	}
	const skin = []
	for (const part of parts) {
		const { geometry, matrixWorld, skeleton } = part
		const seen = new Set(geometry.index.array.slice(0, 3 * (geometry.userData.bare ?? geometry.index.count / 3)))
		for (const i of seen) {
			const joint = jointOf(skeleton.bones[strongest(geometry, i)])
			if (joint) skin.push([joint, part.getVertexPosition(i, new Vector3()).applyMatrix4(matrixWorld)])
		}
	}
	return skin
}

/** The bone that a vertex follows most. */
function strongest({ attributes: { skinIndex, skinWeight } }, i) {
	let best = 0
	for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k
	return skinIndex.getComponent(i, best)
}

/**
 * A piece of the body as a solid, in the space of the world and in the pose the skeleton is in: the triangles of the outer surface
 * whose corners are all wanted, with a lid on every cut. `wanted(region, place)` gets what the strongest bone of a corner belongs to.
 */
function solid(parts, regions, wanted) {
	const position = []
	const normal = []
	const index = []
	const cuts = []
	const v = new Vector3()
	for (const part of parts) {
		const { geometry, matrixWorld, skeleton } = part
		const number = new Map() // vertex -> its number in the new geometry, or -1
		const take = (i) => {
			part.getVertexPosition(i, v).applyMatrix4(matrixWorld)
			if (!wanted(regions.get(skeleton)[strongest(geometry, i)], v)) return -1
			position.push(v.x, v.y, v.z)
			v.fromBufferAttribute(geometry.attributes.normal, i).transformDirection(matrixWorld)
			normal.push(v.x, v.y, v.z)
			return position.length / 3 - 1
		}
		const count = 3 * (geometry.userData.bare ?? geometry.index.count / 3) // covered skin would leave a gap below the clothing
		for (let t = 0; t < count; t += 3) {
			const corners = [0, 1, 2].map((k) => {
				const i = geometry.index.getX(t + k)
				if (!number.has(i)) number.set(i, take(i))
				return number.get(i)
			})
			if (corners.every((i) => i >= 0)) index.push(...corners)
			// A triangle that is left out shares its edge with one that stays: that is where the piece is cut.
			else for (let k = 0; k < 3; k++) if (corners[k] >= 0 && corners[(k + 1) % 3] >= 0) cuts.push([corners[k], corners[(k + 1) % 3]])
		}
	}
	for (const cut of loops(cuts)) {
		const corners = cut.flat()
		const middle = position.length / 3
		for (let c = 0; c < 3; c++) position.push(corners.reduce((sum, i) => sum + position[i * 3 + c], 0) / corners.length)
		normal.push(0, 0, 0)
		for (const [a, b] of cut) index.push(a, b, middle)
	}
	const geometry = new BufferGeometry()
	geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3))
	geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3))
	geometry.setIndex(index)
	return geometry
}

/** Sorts edges into groups that hang together. */
function loops(edges) {
	const groups = []
	const left = new Set(edges)
	for (const first of edges) {
		if (!left.delete(first)) continue
		const group = [first]
		const seen = new Set(first)
		for (let grown = true; grown; ) {
			grown = false
			for (const edge of left)
				if (seen.has(edge[0]) || seen.has(edge[1])) {
					left.delete(edge)
					group.push(edge)
					edge.forEach((i) => seen.add(i))
					grown = true
				}
		}
		groups.push(group)
	}
	return groups
}
