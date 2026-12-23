// A gesture in numbers: every 0.15 s where the hand is, how the arm is bent, and how far heel, knuckles and pads of the fingers are
// above the surface of the hair. Evaluated in hair.html?body=...; options in window.__opt: style, hand, side.
;(async () => {
	const { system, body, field, renderer, generateHair } = window.__hair
	const T = await import("/src/three.module.js")
	const { createHandPose, fingerBones } = await import("/src/hair/arm.js")
	const { feelHair } = await import("/src/hair/touch.js")
	const O = Object.assign({ style: "long-waves", hand: "stroke", side: 1 }, window.__opt)
	renderer.setAnimationLoop(null)
	generateHair({ style: O.style })
	body.prepare(system.blocks)
	const touch = feelHair(system.blocks, field.body)
	const { take, arm, swivels, duration } = body.play(O.hand, O.side)
	const f = (v, d = 1, w = 6) => v.toFixed(d).padStart(w)
	const out = [`${O.style} ${O.hand}: take ${take.duration.toFixed(2)} s, whole ${duration.toFixed(2)} s, way ${take.way.length.toFixed(0)} cm`, "   t |  middle knuckle x y z | flex aside twist elbow swivel | upper arm      | heel  knuckles 2-5            | pads of the tips 1-5            | bends of finger 3"]
	const pose = createHandPose()
	const [thumb, p, q] = [new T.Vector3(), new T.Vector3(), new T.Vector3()]
	const [bones, pads] = [0, 1].map(() => Array.from({ length: 3 }, () => new T.Vector3()))
	const { shape } = arm
	body.pose({})
	for (let t = 0; t < take.duration; t += 0.15) {
		take.at(t, pose)
		thumb.crossVectors(pose.palm, pose.along).multiplyScalar(O.side)
		const at = (x, y, z) => p.copy(pose.wrist).addScaledVector(thumb, x).addScaledVector(pose.along, y).addScaledVector(pose.palm, z)
		const heel = touch(...at(0, 1.2, shape.heel))
		const knuckles = [1, 2, 3, 4].map((k) => touch(...at(shape.knuckles[k][0], shape.knuckles[k][1], shape.knuckles[k][2] + shape.depth[k][0])))
		const tips = [0, 1, 2, 3, 4].map((k) => {
			q.copy(at(...shape.knuckles[k]))
			fingerBones(pose, thumb, k, bones, pads)
			bones.forEach((b, i) => q.addScaledVector(b, shape.lengths[k][i]))
			return touch(...q.addScaledVector(pads[2], shape.depth[k][3]))
		})
		const n = Math.min(Math.round(t * 60), swivels.length - 1)
		const a = arm.reach(pose, swivels[n])
		const d = arm.elbow.place.clone().sub(arm.socket).normalize()
		const m = at(...shape.knuckles[2])
		out.push(`${f(t, 2, 5)}|${f(m.x)}${f(m.y)}${f(m.z)}     |${f(a.flex, 0, 5)}${f(a.aside, 0, 5)}${f(a.twist, 0, 6)}${f(a.elbow, 0, 6)}${f(a.swivel, 2, 7)} |${f(d.x, 1, 5)}${f(d.y, 1, 5)}${f(d.z, 1, 5)} |${f(heel)} ${knuckles.map((h) => f(h)).join("")} | ${tips.map((h) => f(h)).join("")} | ${pose.bends[2].map((b) => f((b * 180) / Math.PI, 0, 4)).join("")}`)
	}
	return out.join("\n")
})()
