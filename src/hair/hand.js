// The hand of the demo, drawn from its joints as plain rounded bones. A character brings its own.
import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, Vector3 } from "three"
import { createJoints, HAND, handCapsules } from "./gesture.js"

const UP = new Vector3(0, 1, 0)

/** Returns { object, show(joints) }: add `object` to the head, call show() with new joints, or with nothing to hide it. */
export function createHandMesh(hand = HAND) {
	const object = new Group()
	object.visible = false
	const material = new MeshStandardMaterial({ color: 0xc89a7e, roughness: 0.65 })
	// The radii never change, so every bone gets its own cone of height 1 that is only stretched and turned.
	const capsules = handCapsules(createJoints(), hand)
	const bones = []
	for (let o = 0; o < capsules.length; o += 8) {
		const cone = new Mesh(new CylinderGeometry(capsules[o + 7], capsules[o + 3], 1, 14, 1, true), material)
		const ends = [capsules[o + 3], capsules[o + 7]].map((radius) => new Mesh(new SphereGeometry(radius, 14, 10), material))
		bones.push([cone, ...ends])
		for (const mesh of [cone, ...ends]) {
			mesh.castShadow = mesh.receiveShadow = true
			object.add(mesh)
		}
	}
	const along = new Vector3()

	return {
		object,
		show(joints) {
			object.visible = Boolean(joints)
			if (!joints) return
			handCapsules(joints, hand, capsules)
			for (let i = 0; i < bones.length; i++) {
				const [cone, from, to] = bones[i]
				from.position.fromArray(capsules, i * 8)
				to.position.fromArray(capsules, i * 8 + 4)
				along.subVectors(to.position, from.position)
				cone.position.copy(from.position).addScaledVector(along, 0.5)
				cone.scale.y = along.length()
				cone.quaternion.setFromUnitVectors(UP, along.normalize())
			}
		},
	}
}
