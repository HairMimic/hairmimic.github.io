// Is hair thrown about by a hand? Every 0.1 s the farthest that any point has risen above its resting place, the fastest point, and
// the capsule nearest to the point that has risen most. Evaluated in hair.html?body=..., options: style, hand, side, short.
;(async () => {
	const T = await import("/src/three.module.js")
	const { body, system, renderer, generateHair } = window.__hair
	const O = Object.assign({ style: "ponytail", hand: "tail", side: 1 }, window.__opt)
	renderer.setAnimationLoop(null)
	const { physics } = system
	physics.tier = "high"
	physics.tune({ memory: 0 })
	generateHair({ style: O.style })
	const gesture = body.play(O.hand, O.side)
	const NAMES = ["palm 2", "palm 3", "palm 4", "palm 5", ...["index", "middle", "ring", "little", "thumb"].flatMap((f) => [1, 2, 3].map((i) => `${f} ${i}`)), "forearm 1", "forearm 2", "upper arm 1", "upper arm 2", "shoulder"]
	const s = physics.solver
	const [p, a, b, n] = Array.from({ length: 4 }, () => new T.Vector3())
	body.pose({})
	physics.reset()
	const out = [`${O.style}, ${O.hand}, side ${O.side}`]
	let [most, quick] = [0, 0]
	for (let f = 1; f <= gesture.duration * 60; f++) {
		body.pose({ gesture, t: f / 60 })
		physics.step(1 / 60, body.drivers)
		if (f % 6) continue
		let [rise, speed, at] = [0, 0, 0]
		for (let k = 0; k < s.start.length - 1; k++)
			for (let i = s.start[k] + 1; i < s.start[k + 1]; i++) {
				const o = i * 3
				const up = s.position[o + 1] - s.styled[o + 1]
				if (up > rise) [rise, at] = [up, i]
				speed = Math.max(speed, Math.hypot(s.velocity[o], s.velocity[o + 1], s.velocity[o + 2]))
			}
		most = Math.max(most, rise)
		quick = Math.max(quick, speed)
		if (rise < 3 || O.short) continue
		p.fromArray(s.position, at * 3).applyMatrix4(body.drivers.head)
		let best = [Infinity, ""]
		const c = body.drivers.capsules
		for (let m = 0; c && m < c.length / 8; m++) {
			a.fromArray(c, m * 8)
			b.fromArray(c, m * 8 + 4).sub(a)
			n.subVectors(p, a)
			const t = Math.min(1, Math.max(0, n.dot(b) / b.lengthSq()))
			const d = n.addScaledVector(b, -t).length() - c[m * 8 + 3]
			if (d < best[0]) best = [d, NAMES[m]]
		}
		out.push(`${(f / 60).toFixed(1)} s: up by ${rise.toFixed(1)} cm at ${p.toArray().map((v) => v.toFixed(0))}, fastest ${speed.toFixed(0)} cm/s, nearest ${best[1]} (${best[0].toFixed(1)} cm)`)
	}
	out.push(`most: up by ${most.toFixed(1)} cm, fastest ${quick.toFixed(0)} cm/s`)
	return O.short ? out[0] + ": " + out.at(-1) : out.join("\n")
})()
