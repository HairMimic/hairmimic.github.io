// Which way should the fingers point? For every spot on the way of a gesture, the strain of the arm for each direction of the fingers
// in the plane of the palm: 0 = up, positive = towards the back of the head (at the side) or outwards (in front), negative = the other
// way. "*" marks the easiest, "<" the one the gesture uses now. Evaluated in hair.html?body=..., options: style, hand, side.
;(async () => {
	const { system, body, renderer, generateHair, field } = window.__hair
	const T = await import("/src/three.module.js")
	const { createHandPose } = await import("/src/hair/arm.js")
	const { feelHair } = await import("/src/hair/touch.js")
	const O = Object.assign({ style: "long-waves", hand: "stroke", side: 1 }, window.__opt)
	renderer.setAnimationLoop(null)
	generateHair({ style: O.style })
	body.prepare(system.blocks)
	const touch = feelHair(system.blocks, field.body)
	const { take, arm } = body.play(O.hand, O.side)
	body.pose({})
	const angles = Array.from({ length: 14 }, (_, i) => -75 + i * 15)
	const out = ["  cm |  touching at x y z       |" + angles.map((a) => String(a).padStart(6)).join("") + " | easiest: flex aside twist elbow"]
	const g = [0, 0, 0]
	const [n, up, across] = [new T.Vector3(), new T.Vector3(), new T.Vector3()]
	for (let cm = 0; cm <= take.way.length; cm += take.way.length / 12) {
		const { place, along, by, off } = take.way.at(cm)
		n.set(0, 0, 0)
		for (const [dx, dy, dz] of [[0, 0, 0], [0, 3, 0], [0, -3, 0], [2, 0, 2], [-2, 0, -2], [2, 0, -2], [-2, 0, 2]]) {
			touch(place.x + dx, place.y + dy, place.z + dz, g)
			n.x -= g[0]
			n.y -= g[1]
			n.z -= g[2]
		}
		n.normalize()
		up.set(0, 1, 0).addScaledVector(n, -n.y).normalize()
		across.crossVectors(n, up).multiplyScalar(-O.side) // towards the back for a palm that faces the head
		if (across.z * -1 < -0.2) across.negate()
		const now = Math.round((Math.atan2(along.dot(across), along.dot(up)) * 180) / Math.PI / 15) * 15
		const row = angles.map((angle) => {
			const pose = createHandPose()
			const a = (angle * Math.PI) / 180
			pose.palm.copy(n)
			pose.along.copy(up).multiplyScalar(Math.cos(a)).addScaledVector(across, Math.sin(a))
			const slant = Math.sin((off * Math.PI) / 180)
			pose.along.addScaledVector(n, slant).normalize()
			pose.palm.addScaledVector(pose.along, -pose.palm.dot(pose.along)).normalize()
			pose.wrist.copy(place).addScaledVector(pose.along, -5 - 8 * by).addScaledVector(n, -1.2)
			return { angle, ...arm.reach(pose) }
		})
		const best = row.reduce((a, b) => (b.strain < a.strain ? b : a))
		out.push(`${cm.toFixed(0).padStart(5)}|${[place.x, place.y, place.z].map((v) => v.toFixed(1).padStart(6)).join("")} by ${by.toFixed(1)}|` + row.map((r) => (r.strain > 99 ? "  --" : r.strain.toFixed(1).padStart(4)) + (r === best ? "*" : r.angle === now ? "<" : " ") + (r === best && r.angle === now ? "<" : " ")).join("") + ` | ${best.flex.toFixed(0)} ${best.aside.toFixed(0)} ${best.twist.toFixed(0)} ${best.elbow.toFixed(0)}`)
	}
	return out.join("\n")
})()
