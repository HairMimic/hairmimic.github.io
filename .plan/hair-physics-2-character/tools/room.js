// C-12 for every gesture, both hands and all styles of one figure: how deep the hand gets into head, trunk and its own arm, and for how
// long a point of hair is caught, that is closer than its thickness to the hand and to the body at once. One line per case. Evaluated
// in hair.html?body=..., options: styles, hands.
;(async () => {
	const T = await import("/src/three.module.js")
	const { GESTURES } = await import("/src/hair/gesture.js")
	const { body, system, field, renderer, generateHair } = window.__hair
	const O = Object.assign({ styles: ["long-waves", "wavy-bob", "short-curly", "ponytail", "afro-fade"], hands: Object.keys(GESTURES) }, window.__opt)
	renderer.setAnimationLoop(null)
	const { physics } = system
	physics.tier = "high"
	physics.tune({ memory: 0 })
	const [p, q, a, b, n] = Array.from({ length: 5 }, () => new T.Vector3())
	const [toHead, toTrunk] = [new T.Matrix4(), new T.Matrix4()]
	const skin = (world) => {
		q.copy(world).applyMatrix4(toHead)
		const d = field.distance(q.x, q.y, q.z)
		q.copy(world).applyMatrix4(toTrunk)
		return Math.min(d, field.torso(q.x, q.y, q.z))
	}
	/** Gap between a place and a capsule of the list. */
	const gap = (c, m, place) => {
		a.fromArray(c, m * 8)
		b.fromArray(c, m * 8 + 4).sub(a)
		n.subVectors(place, a)
		const t = Math.min(1, Math.max(0, n.dot(b) / b.lengthSq()))
		return n.addScaledVector(b, -t).length() - (c[m * 8 + 3] + (c[m * 8 + 7] - c[m * 8 + 3]) * t)
	}
	const out = ["style, gesture, hand | hand to head and trunk | to its own arm | hair caught at most (s, points at once)"]
	const worst = { body: Infinity, own: Infinity, caught: 0 }
	for (const style of O.styles) {
		generateHair({ style })
		body.prepare(system.blocks)
		for (const name of O.hands)
			for (const side of [1, -1]) {
				const gesture = body.play(name, side)
				body.pose({})
				physics.reset()
				const s = physics.solver
				let [least, own, most, longest] = [Infinity, Infinity, 0, 0]
				const since = new Uint16Array(s ? s.lengths.length : 0)
				for (let f = 1; f <= gesture.duration * 60; f++) {
					const t = f / 60
					body.pose({ gesture, t })
					physics.step(1 / 60, body.drivers)
					const { capsules: c, head, torso } = body.drivers
					const { flat } = gesture.arm
					if (!c || t < 0.4 || t > gesture.duration - 0.4) continue
					toHead.copy(head).invert()
					toTrunk.copy(torso).invert()
					if (f % 2 === 0)
						for (let k = 0; k < flat; k++)
							for (const u of [0, 0.5, 1]) {
								const r = c[k * 8 + 3] + (c[k * 8 + 7] - c[k * 8 + 3]) * u
								p.fromArray(c, k * 8).lerp(q.fromArray(c, k * 8 + 4), u)
								const place = p.clone()
								least = Math.min(least, skin(place) - r)
								for (let m = c.length / 8 - 3; m < c.length / 8; m++) own = Math.min(own, gap(c, m, place) - r)
							}
					if (!s) continue
					let caught = 0
					for (let k = 0; k < s.start.length - 1; k++)
						for (let i = s.start[k] + 2; i < s.start[k + 1]; i++) {
							p.fromArray(s.position, i * 3).applyMatrix4(head)
							const place = p.clone()
							// The solver keeps 0.4 cm from both; caught is what cannot
							let held = false
							if (skin(place) < 0.3) for (let m = 0; m < flat && !held; m++) held = gap(c, m, place) < 0.3
							since[i] = held ? since[i] + 1 : 0
							caught += held
							longest = Math.max(longest, since[i])
						}
					most = Math.max(most, caught)
				}
				worst.body = Math.min(worst.body, least)
				worst.own = Math.min(worst.own, own)
				worst.caught = Math.max(worst.caught, longest / 60)
				out.push(`${style}, ${name}, ${side > 0 ? "left" : "right"} | ${least.toFixed(2)} | ${own.toFixed(2)} | ${(longest / 60).toFixed(2)} s, ${most}`)
			}
	}
	out.push(`worst: ${worst.body.toFixed(2)} cm to the body, ${worst.own.toFixed(2)} cm to the own arm, caught ${worst.caught.toFixed(2)} s`)
	return out.join("\n")
})()
