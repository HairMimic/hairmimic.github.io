// Which way can fingers point while a hand goes from the forehead over the top to the nape? For places on that arc, the strain of the
// real arm for every direction of the fingers in the plane of the palm: 0 = along the way (to the back, then down), positive = towards
// the side of the hand, negative = across the head. Evaluated in hair.html?body=..., options: style, side, beside (cm from the middle),
// by (0 = palm, 1 = fingers touch there), off (degrees that the heel stands off).
;(async () => {
	const T = await import("/src/three.module.js")
	const { createHandPose } = await import("/src/hair/arm.js")
	const { feelHair } = await import("/src/hair/touch.js")
	const { system, body, field, renderer, generateHair } = window.__hair
	const O = Object.assign({ style: "short-curly", side: 1, beside: 3, by: 1, off: 10 }, window.__opt)
	renderer.setAnimationLoop(null)
	generateHair({ style: O.style })
	body.prepare(system.blocks)
	body.pose({})
	const touch = feelHair(system.blocks, field.body)
	const arm = body.arms[O.side > 0 ? 0 : 1]
	const angles = Array.from({ length: 13 }, (_, i) => -90 + i * 15)
	const out = ["  arc |      place x y z      |" + angles.map((a) => String(a).padStart(5)).join("") + " | easiest: flex aside twist elbow, elbow's place"]
	const [place, d, n, back, across] = Array.from({ length: 5 }, () => new T.Vector3())
	const g = [0, 0, 0]
	for (let arc = 30; arc <= 210; arc += 15) {
		const a = (arc * Math.PI) / 180
		d.set(0, Math.sin(a), Math.cos(a)) // from the head's centre outwards
		let far = 26
		do {
			place.copy(d).multiplyScalar(far).add(field.center)
			place.x += O.beside * O.side
			far -= Math.max(0.05, touch(place.x, place.y, place.z) * 0.8)
		} while (far > 2 && touch(place.x, place.y, place.z) > 0.05)
		touch(place.x, place.y, place.z, g)
		n.set(-g[0], -g[1], -g[2]).normalize()
		back.set(0, Math.cos(a), -Math.sin(a)).addScaledVector(n, -(Math.cos(a) * n.y - Math.sin(a) * n.z)).normalize()
		across.set(O.side, 0, 0).addScaledVector(n, -O.side * n.x).normalize()
		const row = angles.map((angle) => {
			const pose = createHandPose()
			const t = (angle * Math.PI) / 180
			pose.along.copy(back).multiplyScalar(Math.cos(t)).addScaledVector(across, Math.sin(t))
			pose.along.addScaledVector(n, Math.sin((O.off * Math.PI) / 180)).normalize()
			pose.palm.copy(n).addScaledVector(pose.along, -n.dot(pose.along)).normalize()
			pose.wrist.copy(place).addScaledVector(pose.along, -5 - 8 * O.by).addScaledVector(pose.palm, -1.2)
			return { angle, ...arm.reach(pose), at: arm.elbow.place.toArray().map((v) => v.toFixed(0)).join() }
		})
		const best = row.reduce((x, y) => (y.strain < x.strain ? y : x))
		out.push(`${String(arc).padStart(5)} |${place.toArray().map((v) => v.toFixed(1).padStart(7)).join("")}  |` + row.map((r) => (r.strain > 99 ? "  --" : r.strain.toFixed(1).padStart(4)) + (r === best ? "*" : " ")).join("") + ` | ${best.flex.toFixed(0)} ${best.aside.toFixed(0)} ${best.twist.toFixed(0)} ${best.elbow.toFixed(0)}, ${best.at}`)
	}
	return out.join("\n")
})()
