// Time per frame of the hair on a body whose left hand moves up and down through it while the head nods: steps and rotations of the
// solver, and what posing the body costs. Evaluated in hair.html?body=...&tier=..., with shot.mjs --throttle. Run it alone.
;(async () => {
	const { body, system, renderer, generateHair } = window.__hair
	const { createHandPose } = await import("/src/hair/arm.js")
	const { MOTIONS } = await import("/src/hair/motion.js")
	renderer.setAnimationLoop(null)
	generateHair({ style: window.__opt?.style ?? "long-waves" })
	const arm = body.arms[0]
	const pose = createHandPose()
	const capsules = new Float32Array(arm.count * 8)
	const drivers = { ...body.drivers, capsules, side: null, flat: 0 }
	const hair = []
	const posing = []
	const angles = [0, 0, 0]
	for (let f = 0; f < 400; f++) {
		const t = f / 60
		const u = Math.sin(t * 2)
		const before = performance.now()
		pose.wrist.set(14 + Math.max(0, -u) * 2, -4 + 9 * u, 4)
		pose.along.set(-0.1, 0.8, -0.6).normalize()
		pose.palm.set(-1, 0, 0).addScaledVector(pose.along, pose.along.x).normalize()
		arm.reach(pose)
		body.pose({ angles: MOTIONS.nod(t, angles) })
		arm.writeCapsules(capsules)
		posing.push(performance.now() - before)
		system.physics.update(1 / 60, drivers)
		if (f >= 100) hair.push(system.physics.stats.last)
	}
	const p = (list, share) => [...list].sort((a, b) => a - b)[Math.floor(list.length * share)].toFixed(1)
	const { tier, particles, strands } = system.physics.stats
	return `${new URLSearchParams(location.search).get("body")}: ${strands} strands, ${particles} points, tier ${tier}: median ${p(hair, 0.5)} ms, 95% under ${p(hair, 0.95)} ms; posing the body ${p(posing, 0.5)} ms, 95% under ${p(posing, 0.95)}`
})()
