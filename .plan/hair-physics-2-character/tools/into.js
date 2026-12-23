// Which way can fingers point INTO hair at the side of the head? For places down the side, all directions of the fingers (slant to the
// back, rise) and all rolls of the hand are tried on the real arm; printed are the most comfortable ones whose fingers point in and
// whose knuckles lie across the strands. Evaluated in hair.html?body=..., options: heights, forward (cm in front of the head's centre),
// side, deep.
;(async () => {
	const T = await import("/src/three.module.js")
	const { createHandPose, fingerBones } = await import("/src/hair/arm.js")
	const { feelHair } = await import("/src/hair/touch.js")
	const { system, body, field, renderer, generateHair } = window.__hair
	const O = Object.assign({ style: "long-waves", side: 1, heights: [6, 3, 0, -4, -8, -12], forward: -1, deep: 3, palmUp: false }, window.__opt)
	renderer.setAnimationLoop(null)
	generateHair({ style: O.style })
	body.prepare(system.blocks)
	body.pose({})
	const touch = feelHair(system.blocks, field.body)
	const arm = body.arms[O.side > 0 ? 0 : 1]
	const { shape } = arm
	const bends = [16, 14, 8].map((a) => (a * Math.PI) / 180)
	const [bones, pads] = [0, 1].map(() => Array.from({ length: 3 }, () => new T.Vector3()))
	const [thumb, tip, p, place] = Array.from({ length: 4 }, () => new T.Vector3())
	const out = []
	const deg = Math.PI / 180
	for (const u of O.heights) {
		place.set(30 * O.side, field.center.y + u, field.center.z + O.forward)
		while (touch(place.x, place.y, place.z) > 0.05) place.x -= O.side * Math.max(0.05, touch(place.x, place.y, place.z) * 0.8)
		const found = []
		for (let slant = 0; slant <= 80; slant += 10)
			for (let rise = -40; rise <= 60; rise += 10)
				for (let roll = -40; roll <= 40; roll += 10) {
					const pose = createHandPose()
					pose.along.set(-O.side * Math.cos(slant * deg) * Math.cos(rise * deg), Math.sin(rise * deg), -Math.sin(slant * deg) * Math.cos(rise * deg))
					// The knuckles run level, rolled by some degrees; the palm looks down
					pose.palm.set(0, O.palmUp ? 1 : -1, 0).addScaledVector(pose.along, O.palmUp ? -pose.along.y : pose.along.y).normalize().applyAxisAngle(pose.along, roll * deg)
					pose.bends.forEach((finger, f) => finger.forEach((_, i) => (finger[i] = f ? bends[i] : 0.1)))
					thumb.crossVectors(pose.palm, pose.along).multiplyScalar(O.side)
					tip.set(0, 0, 0)
					for (let f = 1; f < 5; f++) {
						p.copy(thumb).multiplyScalar(shape.knuckles[f][0]).addScaledVector(pose.along, shape.knuckles[f][1]).addScaledVector(pose.palm, shape.knuckles[f][2])
						fingerBones(pose, thumb, f, bones, pads)
						bones.forEach((b, i) => p.addScaledVector(b, shape.lengths[f][i]))
						tip.addScaledVector(p, 0.25)
					}
					pose.wrist.copy(place).addScaledVector(pose.along, O.deep).sub(tip)
					const a = { ...arm.reach(pose) }
					found.push({ slant, rise, roll, ...a, wrist: pose.wrist.toArray().map((v) => v.toFixed(0)).join() })
				}
		found.sort((a, b) => a.strain - b.strain)
		out.push(`height ${u}: surface at x ${place.x.toFixed(1)}`)
		for (const f of found.slice(0, 3)) out.push(`   strain ${f.strain.toFixed(1)}: slant ${f.slant} rise ${f.rise} roll ${f.roll} | flex ${f.flex.toFixed(0)} aside ${f.aside.toFixed(0)} twist ${f.twist.toFixed(0)} elbow ${f.elbow.toFixed(0)} | wrist ${f.wrist}`)
		for (const s of [0, 20, 40, 60]) {
			const f = found.find((x) => x.slant === s)
			out.push(`     slant ${s}: ${f.strain.toFixed(1)} rise ${f.rise} roll ${f.roll} | flex ${f.flex.toFixed(0)} aside ${f.aside.toFixed(0)} twist ${f.twist.toFixed(0)} elbow ${f.elbow.toFixed(0)}`)
		}
	}
	return out.join("\n")
})()
