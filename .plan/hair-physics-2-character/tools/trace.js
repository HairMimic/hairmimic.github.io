// Which strand goes farthest from its style and which lies deepest in the body, during a gesture: strand, point, time, place, and what
// of the arm is nearest to it. Evaluated in hair.html?body=..., options: style, hand, side.
;(async () => {
	const T = await import("/src/three.module.js")
	const { body, system, field, renderer, generateHair } = window.__hair
	const O = Object.assign({ style: "long-waves", hand: "stroke", side: 1 }, window.__opt)
	renderer.setAnimationLoop(null)
	const { physics } = system
	physics.tier = "high"
	physics.tune({ memory: 0 })
	generateHair({ style: O.style })
	body.prepare(system.blocks)
	const gesture = body.play(O.hand, O.side)
	const NAMES = ["palm 2", "palm 3", "palm 4", "palm 5", ...["index", "middle", "ring", "little", "thumb"].flatMap((f) => [1, 2, 3].map((i) => `${f} ${i}`)), "forearm 1", "forearm 2", "upper arm 1", "upper arm 2", "shoulder"]
	const s = physics.solver
	const [p, q, a, b, n] = Array.from({ length: 5 }, () => new T.Vector3())
	const toTrunk = new T.Matrix4()
	body.pose({})
	physics.reset()
	let far = { value: 0 }
	let deep = { value: 0 }
	const at = (v) => v.toArray().map((x) => x.toFixed(1)).join(" ")
	const near = (world, c) => {
		let best = [Infinity, ""]
		for (let m = 0; c && m < c.length / 8; m++) {
			a.fromArray(c, m * 8)
			b.fromArray(c, m * 8 + 4).sub(a)
			n.subVectors(world, a)
			const t = Math.min(1, Math.max(0, n.dot(b) / b.lengthSq()))
			const d = n.addScaledVector(b, -t).length() - (c[m * 8 + 3] + (c[m * 8 + 7] - c[m * 8 + 3]) * t)
			if (d < best[0]) best = [d, NAMES[m] ?? m]
		}
		return `${best[1]} (${best[0].toFixed(1)} cm)`
	}
	const seen = []
	for (let f = 1; f <= gesture.duration * 60; f++) {
		body.pose({ gesture, t: f / 60 })
		physics.step(1 / 60, body.drivers)
		if (f % 6) continue
		const { head, torso, capsules } = body.drivers
		if (torso) toTrunk.copy(torso).invert()
		let most = 0
		for (let k = 0; k < s.start.length - 1; k++)
			for (let i = s.start[k] + 1; i < s.start[k + 1]; i++) {
				const o = i * 3
				p.fromArray(s.position, o)
				q.fromArray(s.styled, o)
				const off = p.distanceTo(q)
				most = Math.max(most, off)
				const world = p.clone().applyMatrix4(head)
				if (off > far.value) far = { value: off, text: `strand ${k}, point ${i - s.start[k]} of ${s.start[k + 1] - s.start[k]}, at ${(f / 60).toFixed(1)} s, styled ${at(q)}, now ${at(world)}, near ${near(world, capsules)}` }
				let d = torso || p.y > -8 ? field.distance(p.x, p.y, p.z) : 1
				if (torso) d = Math.min(d, field.torso(...q.copy(world).applyMatrix4(toTrunk).toArray()))
				if (-d > deep.value) deep = { value: -d, text: `strand ${k}, point ${i - s.start[k]} of ${s.start[k + 1] - s.start[k]}, at ${(f / 60).toFixed(1)} s, now ${at(p)}, near ${near(world, capsules)}` }
			}
		seen.push(`${(f / 60).toFixed(1)}:${most.toFixed(0)}`)
	}
	return `farthest ${far.value.toFixed(1)} cm: ${far.text}\ndeepest ${deep.value.toFixed(2)} cm: ${deep.text ?? "-"}\n${seen.join(" ")}`
})()
