// Hair that crosses a hand between two rows of a card: rows.js only sees the rows, and a card can lie across a fingertip while both its
// rows are outside. 4 x 5 points on every piece of a card between two rows, as the shader draws it: inside the round flesh by more than
// 0.1 cm, or on the back of a finger that presses hair down. Evaluated in hair.html?body=..., options: style, hand, side.
;(async () => {
	const T = await import("/src/three.module.js")
	const { body, system, renderer, generateHair } = window.__hair
	const O = Object.assign({ style: "ponytail", hand: "tail", side: 1 }, window.__opt)
	const { clamp, lerp } = T.MathUtils
	renderer.setAnimationLoop(null)
	const { physics } = system
	physics.tier = "high"
	physics.tune({ memory: 0 })
	generateHair({ style: O.style })
	body.prepare(system.blocks)
	const gesture = body.play(O.hand, O.side)
	const NAMES = [
		"palm 2",
		"palm 3",
		"palm 4",
		"palm 5",
		...["index", "middle", "ring", "little", "thumb"].flatMap((f) => [1, 2, 3].map((i) => `${f} ${i}`)),
		"forearm 1",
		"forearm 2",
		"upper arm 1",
		"upper arm 2",
		"shoulder",
	]
	const s = physics.solver
	const { attributes, userData } = system.textured.levels[0].object.geometry
	const { core, bind, position: edge } = attributes
	const rows = userData.triangles / 2 + userData.cards
	const { index } = system.textured.levels[0].object.geometry
	const pairs = []
	for (let t = 0; t < index.count; t += 6) {
		const all = [0, 1, 2, 3, 4, 5].map((k) => index.getX(t + k) >> 1)
		pairs.push([Math.min(...all), Math.max(...all)])
	}
	const drawn = new Float32Array(rows * 3)
	const widths = new Float32Array(rows * 3)
	const back = {}
	const backWhen = {}
	const [p, r, a, b, from, along, n, level, wide, off] = Array.from({ length: 10 }, () => new T.Vector3())
	const q = new T.Quaternion()
	const [who, when] = [{}, {}]
	let frames = 0
	body.pose({})
	physics.reset()
	for (let f = 1; f <= gesture.duration * 60; f++) {
		body.pose({ gesture, t: f / 60 })
		physics.step(1 / 60, body.drivers)
		if (f % 6) continue
		frames++
		const { head, capsules: world, sides } = body.drivers
		if (!world) continue
		const inverse = head.clone().invert()
		const c = new Float32Array(world)
		for (let o = 0; o < c.length; o += 4) p.fromArray(world, o).applyMatrix4(inverse).toArray(c, o)
		const presses = Array.from({ length: (sides?.length ?? 0) / 4 }, (_, i) => new T.Vector3().fromArray(sides, i * 4).transformDirection(inverse))
		const meet = (push) => {
			for (let o = 0; o < c.length; o += 8) {
				from.fromArray(c, o)
				along.fromArray(c, o + 4).sub(from)
				n.subVectors(p, from)
				const t = clamp(n.dot(along) / along.lengthSq(), 0, 1)
				const radius = lerp(c[o + 3], c[o + 7], t)
				const press = presses[o / 8]
				if (press) {
					const down = along.dot(press)
					const w = Math.max(level.copy(along).addScaledVector(press, -down).length(), 1e-3)
					const u = clamp((n.dot(level) / w + (radius * down) / along.length()) / w, 0, 1)
					const R = lerp(c[o + 3], c[o + 7], u)
					off.copy(n).addScaledVector(along, -u)
					const above = off.dot(press)
					if (above > -sides[o / 2 + 3]) {
						const beside = Math.max(0, off.addScaledVector(press, -above).length() - 0.8 * wide.length())
						const g = (beside * beside) / (R * R * 1.7)
						const depth = g < 1 ? R * Math.sqrt(1 - g) - above : 0
						if (push) p.addScaledVector(press, Math.max(0, depth + 0.05))
						else if (depth > 0.05) return o / 8
						continue
					}
				}
				const d = n.addScaledVector(along, -t).length()
				const free = radius + 0.1 + Math.abs(n.dot(wide)) / d
				if (push && d < free) p.addScaledVector(n, (free - d) / d)
				else if (!push && d < radius - 0.05) return o / 8
			}
			return -1
		}
		for (let row = 0; row < rows; row++) {
			const place = bind.getX(row * 2)
			drawn[row * 3] = NaN
			if (bind.getY(row * 2) < 0.999) continue
			p.fromBufferAttribute(core, row * 2)
			wide.fromBufferAttribute(edge, row * 2).sub(p)
			if (place >= 0) {
				const i = Math.floor(place)
				for (const [k, out] of [
					[i, a],
					[i + 1, b],
				])
					out
						.copy(p)
						.sub(r.fromArray(s.styled, k * 3))
						.applyQuaternion(q.fromArray(s.rotation, k * 4))
						.add(r.fromArray(s.position, k * 3))
				p.lerpVectors(a, b, place - i)
				wide.applyQuaternion(q.fromArray(s.rotation, i * 4))
			}
			meet(true)
			meet(true)
			p.toArray(drawn, row * 3)
			wide.toArray(widths, row * 3)
		}
		for (const [i, k] of pairs) {
			if (Number.isNaN(drawn[i * 3]) || Number.isNaN(drawn[k * 3])) continue
			a.fromArray(drawn, i * 3)
			b.fromArray(drawn, k * 3)
			let hit = -1
			let on = -1
			for (let u = 0; u < 0.8 && hit < 0; u += 0.25)
				for (let across = -0.9; across < 1 && hit < 0; across += 0.45) {
					p.lerpVectors(a, b, u).addScaledVector(r.fromArray(widths, i * 3).lerp(wide.fromArray(widths, k * 3), u), across)
					for (let o = 0; o < 19 * 8; o += 8) {
						from.fromArray(c, o)
						along.fromArray(c, o + 4).sub(from)
						n.subVectors(p, from)
						const at = n.dot(along) / along.lengthSq()
						const u = clamp(at, 0, 1)
						const R = lerp(c[o + 3], c[o + 7], u)
						const far = n.addScaledVector(along, -u).length()
						if (far < R - 0.1) {
							hit = o / 8
							break
						}
						const above = presses[o / 8] ? -n.dot(presses[o / 8]) : 0
						if (above > 0 && above < 2 && at > 0 && at < 1 && Math.sqrt(far * far - above * above) < 0.7 * R) on = o / 8
					}
				}
			const t = (f / 60).toFixed(1)
			if (on >= 0) {
				back[NAMES[on]] = (back[NAMES[on]] ?? 0) + 1
				backWhen[t] = (backWhen[t] ?? 0) + 1
			}
			if (hit < 0) continue
			who[NAMES[hit]] = (who[NAMES[hit]] ?? 0) + 1
			when[t] = (when[t] ?? 0) + 1
		}
	}
	const sum = (o) => (Object.values(o).reduce((x, y) => x + y, 0) / frames).toFixed(1)
	return `pieces of cards per frame: ${sum(who)} through the hand ${JSON.stringify(who)} ${JSON.stringify(when)}; ${sum(back)} on the back of it ${JSON.stringify(back)} ${JSON.stringify(backWhen)}`
})()
