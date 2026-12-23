// What a hand really touches: every 0.1 s of a gesture the distance in cm between the pads of the fingers (middle joint and tip of
// each) and the nearest hair below them, as it is drawn: cards that follow the strands and are pushed out of the hand. "-" = no hair
// within 4 cm below. Evaluated in hair.html?body=..., options in window.__opt: style, hand, side, every, short.
;(async () => {
	const T = await import("/src/three.module.js")
	const { body, system, generateHair, renderer } = window.__hair
	const O = Object.assign({ style: "long-waves", hand: "stroke", side: 1, every: 6 }, window.__opt)
	const { clamp, lerp } = T.MathUtils
	renderer.setAnimationLoop(null)
	const { physics } = system
	physics.tier = "high"
	physics.tune({ memory: 0 })
	generateHair({ style: O.style })
	body.prepare(system.blocks)
	const gesture = body.play(O.hand, O.side)
	const s = physics.solver
	const { attributes, userData } = system.textured.levels[0].object.geometry
	const { core, bind, position: edge } = attributes
	const count = userData.triangles / 2 + userData.cards
	const [p, r, a, b, from, along, n, press, level, wide] = Array.from({ length: 10 }, () => new T.Vector3())
	const q = new T.Quaternion()
	const carried = (i, out) => r.copy(p).sub(out.fromArray(s.styled, i * 3)) && out.copy(r).applyQuaternion(q.fromArray(s.rotation, i * 4)).add(r.fromArray(s.position, i * 3))
	const rows = new Float32Array(count * 3)
	/** All rows of cards as the shader draws them, in hair space. */
	const drawn = (c, presses) => {
		for (let row = 0; row < count; row++) {
			p.fromBufferAttribute(core, row * 2)
			wide.fromBufferAttribute(edge, row * 2).sub(p)
			const place = bind.getX(row * 2)
			const give = bind.getY(row * 2)
			if (place >= 0) {
				const i = Math.floor(place)
				carried(i, a)
				carried(i + 1, b)
				p.lerpVectors(a, b, place - i)
				wide.applyQuaternion(q.fromArray(s.rotation, i * 4))
			}
			for (let k = 0; k < c.length / 4; k++) {
				const o = (k * 8) % c.length
				from.fromArray(c, o)
				along.fromArray(c, o + 4).sub(from)
				n.subVectors(p, from)
				let t = clamp(n.dot(along) / along.lengthSq(), 0, 1)
				let radius = lerp(c[o + 3], c[o + 7], t)
				const press = presses[o / 8]
				if (press) {
					const down = along.dot(press)
					const w = Math.max(level.copy(along).addScaledVector(press, -down).length(), 1e-3)
					t = clamp((n.dot(level) / w + (radius * down) / along.length()) / w, 0, 1)
					radius = lerp(c[o + 3], c[o + 7], t)
					n.addScaledVector(along, -t)
					const above = n.dot(press)
					const l = Math.max(0, n.addScaledVector(press, -above).length() - 0.8 * wide.length())
					const f = (l * l) / (radius * radius * 1.7)
					if (f < 1 && above > -3) p.addScaledVector(press, Math.max(0, radius * Math.sqrt(1 - f) + 0.05 - above) * give)
				} else {
					const d = n.addScaledVector(along, -t).length()
					p.addScaledVector(n, (Math.max(0, radius + 0.1 + Math.abs(n.dot(wide)) / d - d) / d) * give)
				}
			}
			p.toArray(rows, row * 3)
		}
	}
	body.pose({})
	physics.reset()
	const out = [`${O.style}, ${O.hand}, side ${O.side}`, "   t | middle joint of fingers 2-5 | tips of fingers 2-5"]
	const all = [[], []]
	for (let f = 1; f <= gesture.duration * 60; f++) {
		const t = f / 60
		body.pose({ gesture, t })
		physics.step(1 / 60, body.drivers)
		const on = t > 1.1 - 0.25 + 0.4 && t < gesture.duration - 1.15 + 0.25 - 0.45
		if (f % O.every || !on) continue
		const { capsules, head, sides } = body.drivers
		const inverse = head.clone().invert()
		const c = new Float32Array(capsules)
		for (let o = 0; o < c.length; o += 4) p.fromArray(capsules, o).applyMatrix4(inverse).toArray(c, o)
		const presses = Array.from({ length: (sides?.length ?? 0) / 4 }, (_, i) => new T.Vector3().fromArray(sides, i * 4).transformDirection(inverse))
		press.copy(presses[0] ?? new T.Vector3(-O.side, 0, 0))
		drawn(c, presses)
		const gaps = [1, 2].map((joint) =>
			[0, 1, 2, 3].map((finger) => {
				const o = (4 + finger * 3 + joint) * 8 + (joint === 2 ? 4 : 0)
				from.fromArray(c, o)
				let least = Infinity
				for (let row = 0; row < count; row++) {
					n.fromArray(rows, row * 3).sub(from)
					const below = n.dot(press)
					if (n.addScaledVector(press, -below).length() < 0.8 && below > 0) least = Math.min(least, below - c[o + 3])
				}
				if (least < 4) all[joint - 1].push(least)
				return least < 4 ? least.toFixed(1).padStart(5) : "    -"
			})
		)
		out.push(`${t.toFixed(2).padStart(5)}|     ${gaps[0].join(" ")}   | ${gaps[1].join(" ")}`)
	}
	const sum = ["middle joints", "fingertips"].map((name, i) => {
		const list = all[i].sort((x, y) => x - y)
		return `${name} over hair ${list.length}, ${((100 * list.filter((g) => g <= 0.4).length) / list.length).toFixed(0)}% within 0.4 cm, median ${list[list.length >> 1].toFixed(2)}`
	})
	out.push(sum.join("; "))
	return O.short ? out[0] + ": " + out.at(-1) : out.join("\n")
})()
