// The plain hand of the bust, drawn as rounded bones. It plays the same gestures as a character, only without an arm.
import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, Vector3 } from "three"
import { BALL, BEHIND, createHandPose, fingerBones, GRASP } from "./arm.js"
import { HAND } from "./gesture.js"

const UP = new Vector3(0, 1, 0)
const COUNT = 20 // capsules: 4 in the palm, 3 per finger, and the forearm

/**
 * Returns { object, pose, show(visible), writeCapsules(out, matrix), writeSides(out, matrix, grip), count, flat }. Fill `pose` (see
 * arm.js) and call show(true); the capsules and sides are what the physics wants, moved by `matrix`. The first `flat` capsules are palm
 * and fingers.
 */
export function createPlainHand(shape = HAND) {
	const object = new Group()
	object.visible = false
	const material = new MeshStandardMaterial({ color: 0xc89a7e, roughness: 0.65 })
	const pose = createHandPose()
	const capsules = new Float32Array(COUNT * 8)
	const insides = new Float32Array((COUNT - 1) * 3) // where every bone has its pad
	const [bones, pads] = [0, 1].map(() => Array.from({ length: 3 }, () => new Vector3()))
	const [thumb, at, end] = [new Vector3(), new Vector3(), new Vector3()]
	const thick = shape.radius

	/** One capsule: the bones run near the back of the hand, the flesh lies towards the palm. */
	function write(o, a, padA, deepA, radiusA, b, padB, deepB, radiusB) {
		at.copy(a)
			.addScaledVector(padA, deepA - radiusA)
			.toArray(capsules, o)
		capsules[o + 3] = radiusA
		at.copy(b)
			.addScaledVector(padB, deepB - radiusB)
			.toArray(capsules, o + 4)
		capsules[o + 7] = radiusB
	}

	function solve(side) {
		thumb.crossVectors(pose.palm, pose.along).multiplyScalar(side)
		let o = 0
		const joint = new Vector3()
		for (let f = 0; f < 5; f++) {
			const [x, y, z] = shape.knuckles[f]
			joint.copy(pose.wrist).addScaledVector(thumb, x).addScaledVector(pose.along, y).addScaledVector(pose.palm, z)
			if (f) {
				write(o, pose.wrist, pose.palm, shape.heel, 1.7, joint, pose.palm, shape.depth[f][0], 1.2)
				o += 8
			}
			fingerBones(pose, thumb, f, bones, pads)
			for (let i = 0; i < 3; i++) {
				end.copy(joint).addScaledVector(bones[i], shape.lengths[f][i] - (i === 2 ? 0.3 : 0))
				pads[i].toArray(insides, (4 + ((f + 4) % 5) * 3 + i) * 3)
				write((4 + ((f + 4) % 5) * 3 + i) * 8, joint, pads[i], shape.depth[f][i], thick[f][i], end, pads[i], shape.depth[f][i + 1], thick[f][i + 1])
				joint.addScaledVector(bones[i], shape.lengths[f][i])
			}
		}
		// The forearm, slanting out of the way
		o = (COUNT - 1) * 8
		end.copy(pose.along).multiplyScalar(-1).addScaledVector(pose.palm, -0.35).normalize()
		joint.copy(pose.wrist).addScaledVector(end, 24)
		write(o, pose.wrist, pose.palm, 0, 2.2, joint, pose.palm, 0, 3.6)
	}

	// The radii never change, so every bone gets its own cone of height 1 that is only stretched and turned.
	solve(1)
	const cones = Array.from({ length: COUNT }, (_, i) => {
		const [a, b] = [capsules[i * 8 + 3], capsules[i * 8 + 7]]
		const meshes = [new CylinderGeometry(b, a, 1, 14, 1, true), new SphereGeometry(a, 14, 10), new SphereGeometry(b, 14, 10)].map((geometry) => new Mesh(geometry, material))
		for (const mesh of meshes) mesh.castShadow = mesh.receiveShadow = true
		object.add(...meshes)
		return meshes
	})

	return {
		object,
		pose,
		count: COUNT,
		flat: COUNT - 1,

		show(visible, side = 1) {
			object.visible = visible
			if (!visible) return
			solve(side)
			cones.forEach(([cone, from, to], i) => {
				from.position.fromArray(capsules, i * 8)
				to.position.fromArray(capsules, i * 8 + 4)
				at.subVectors(to.position, from.position)
				cone.position.copy(from.position).addScaledVector(at, 0.5)
				cone.scale.y = at.length()
				cone.quaternion.setFromUnitVectors(UP, at.normalize())
			})
		},

		writeSides(out, matrix, grip) {
			for (let i = 0; i < COUNT - 1; i++) {
				const own = grip && i > 3 && i !== BALL
				if (own) at.fromArray(insides, i * 3)
				else at.copy(pose.palm)
				at.transformDirection(matrix).toArray(out, i * 4)
				out[i * 4 + 3] = own ? GRASP : BEHIND
			}
			return out
		},

		writeCapsules(out, matrix) {
			for (let o = 0; o < capsules.length; o += 4) {
				at.fromArray(capsules, o).applyMatrix4(matrix).toArray(out, o)
				out[o + 3] = capsules[o + 3]
			}
			return out
		},
	}
}
