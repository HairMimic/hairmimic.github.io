// How close a hand comes to the body, and what that does to the hair, every 0.1 s of a gesture: the capsule of the hand that is nearest
// to the skin and its distance (negative = inside), the deepest point of the hair in the body, and how many points of hair are caught
// (closer than their thickness to hand and body at once). Evaluated in hair.html?body=..., options: style, hand, side.
;(async () => {
	const T = await import("/src/three.module.js")
	const { body, system, field, renderer, generateHair } = window.__hair
	const O = Object.assign({ style: "long-waves", hand: "stroke", side: 1, every: 6 }, window.__opt)
	renderer.setAnimationLoop(null)
	const { physics } = system
	physics.tier = "high"
	physics.tune({ memory: 0 })
	generateHair({ style: O.style })
	body.prepare(system.blocks)
	const gesture = body.play(O.hand, O.side)
	const NAMES = ["palm 2", "palm 3", "palm 4", "palm 5", ...["index", "middle", "ring", "little", "thumb"].flatMap((f) => [1, 2, 3].map((i) => `${f} ${i}`)), "forearm 1", "forearm 2", "upper arm 1", "upper arm 2", "shoulder"]
	const [p, q, a, b, n] = Array.from({ length: 5 }, () => new T.Vector3())
	const toHead = new T.Matrix4()
	const toTrunk = new T.Matrix4()
	const skin = (world) => {
		q.copy(world).applyMatrix4(toHead)
		const d = field.distance(q.x, q.y, q.z)
		if (!field.torso) return d
		q.copy(world).applyMatrix4(toTrunk)
		return Math.min(d, field.torso(q.x, q.y, q.z))
	}
	body.pose({})
	physics.reset()
	const out = [`${O.style}, ${O.hand}, side ${O.side}, ${gesture.duration.toFixed(2)} s`, "   t | nearest to the skin          | hair deepest in the body            | caught | moved"]
	let [worst, most] = [Infinity, 0]
	const s = physics.solver
	for (let f = 1; f <= gesture.duration * 60; f++) {
		body.pose({ gesture, t: f / 60 })
		physics.step(1 / 60, body.drivers)
		if (f % O.every) continue
		const { capsules: c, head, torso } = body.drivers
		if (!c) continue
		toHead.copy(head).invert()
		if (torso) toTrunk.copy(torso).invert()
		let near = [Infinity, ""]
		for (let k = 0; k < Math.min(c.length / 8, 19); k++)
			for (const t of [0, 0.5, 1]) {
				a.fromArray(c, k * 8)
				b.fromArray(c, k * 8 + 4)
				const r = c[k * 8 + 3] + (c[k * 8 + 7] - c[k * 8 + 3]) * t
				const d = skin(p.lerpVectors(a, b, t)) - r
				if (d < near[0]) near = [d, NAMES[k] ?? k, p.toArray().map((v) => v.toFixed(0)).join()]
			}
		let deep = [0, "", null]
		let caught = 0
		let moved = 0
		for (let k = 0; k < s.start.length - 1; k++)
			for (let i = s.start[k] + 1; i < s.start[k + 1]; i++) {
				const o = i * 3
				moved = Math.max(moved, Math.hypot(s.position[o] - s.styled[o], s.position[o + 1] - s.styled[o + 1], s.position[o + 2] - s.styled[o + 2]))
				p.fromArray(s.position, o).applyMatrix4(head)
				const d = skin(p)
				if (-d > deep[0]) deep = [-d, `strand ${k} point ${i - s.start[k]} at ${p.toArray().map((v) => v.toFixed(0))}`, p.clone()]
				if (d > 0.4) continue
				for (let m = 0; m < Math.min(c.length / 8, 19); m++) {
					a.fromArray(c, m * 8)
					b.fromArray(c, m * 8 + 4).sub(a)
					n.subVectors(p, a)
					const t = Math.min(1, Math.max(0, n.dot(b) / b.lengthSq()))
					if (n.addScaledVector(b, -t).length() < c[m * 8 + 3] + (c[m * 8 + 7] - c[m * 8 + 3]) * t + 0.4) {
						caught++
						break
					}
				}
			}
		// What presses there: the capsule of the whole arm that is nearest to the deepest point
		if (deep[0] > 0.1) {
			let by = [Infinity, ""]
			for (let m = 0; m < c.length / 8; m++) {
				a.fromArray(c, m * 8)
				b.fromArray(c, m * 8 + 4).sub(a)
				n.copy(deep[2]).sub(a)
				const t = Math.min(1, Math.max(0, n.dot(b) / b.lengthSq()))
				const d = n.addScaledVector(b, -t).length() - (c[m * 8 + 3] + (c[m * 8 + 7] - c[m * 8 + 3]) * t)
				if (d < by[0]) by = [d, NAMES[m] ?? m]
			}
			deep[1] += ` by ${by[1]} (${by[0].toFixed(1)})`
		}
		worst = Math.min(worst, near[0])
		most = Math.max(most, deep[0])
		out.push(`${(f / 60).toFixed(2).padStart(5)}| ${near[0].toFixed(2).padStart(6)} ${near[1].padEnd(9)} ${near[2].padEnd(11)} | ${deep[0].toFixed(2).padStart(5)} ${deep[1].padEnd(32)}| ${String(caught).padStart(4)}   | ${moved.toFixed(1)}`)
	}
	out.push(`closest ${worst.toFixed(2)} cm, deepest hair ${most.toFixed(2)} cm`)
	return O.short ? out[0] + ": " + out.at(-1) : out.join("\n")
})()
