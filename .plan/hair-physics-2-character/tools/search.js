// Looks for better keys of a gesture: small changes to where the hand touches, which way the fingers point, with what part it touches
// and how far the heel stands off, until no joint has to bend farther than a person's. Stays near the keys as they are. Prints the
// result; copy it to gesture.js if it also looks good. Evaluated in hair.html?body=..., options: hand, style, keys (numbers of the
// keys that may change), rounds, start (keys to begin with), sides.
;(async () => {
	const { GESTURES } = await import("/src/hair/gesture.js")
	const { LIMITS } = await import("/src/hair/arm.js")
	const { body, system, generateHair, renderer } = window.__hair
	const O = Object.assign({ hand: "stroke", style: "long-waves", keys: [1, 2, 3, 4], rounds: 160, sides: [1, -1] }, window.__opt)
	renderer.setAnimationLoop(null)
	generateHair({ style: O.style })
	const keys = GESTURES[O.hand].keys
	if (O.start) O.start.forEach((key, i) => (keys[i] = key))
	const base = structuredClone(keys)
	let seed = 7
	const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
	const over = (v, [low, high], soft) => Math.max(0, v - high + soft, low + soft - v)
	const judge = () => {
		body.prepare(system.blocks)
		const seen = { flex: [0, 0], aside: [0, 0], twist: [0, 0], elbow: 0, mended: 0, strain: 0, cost: 0 }
		for (const side of O.sides) {
			// As it is performed: the head leans towards the hand and turns it along
			const gesture = body.play(O.hand, side)
			for (let t = O.from ?? 1; t < gesture.duration - (O.before ?? 1.15); t += 0.05) {
				body.pose({ gesture, t })
				const a = gesture.arm.angles
				for (const key of ["flex", "aside", "twist"]) seen[key] = [Math.min(seen[key][0], a[key]), Math.max(seen[key][1], a[key])]
				seen.elbow = Math.max(seen.elbow, a.elbow)
				seen.mended = Math.max(seen.mended, a.mended)
				seen.cost += over(a.flex, LIMITS.flex, 8) ** 2 / 20 + over(a.aside, LIMITS.aside, 4) ** 2 / 4 + over(a.twist, LIMITS.twist, 6) ** 2 / 20 + over(a.elbow, LIMITS.elbow, 3) ** 2 / 4 + a.mended ** 2 + Math.min(a.strain, 6) / 60
			}
		}
		// Far from the keys as they were is a price, too
		for (const i of O.keys) {
			const [k, b] = [keys[i], base[i]]
			seen.cost += 6 * k.along.reduce((sum, v, c) => sum + (v - b.along[c]) ** 2, 0) + 1.5 * (k.by - b.by) ** 2 + ((k.off - b.off) / 14) ** 2 + 0.12 * k.at.reduce((sum, v, c) => sum + (v - b.at[c]) ** 2, 0)
		}
		return seen
	}
	let best = judge()
	const show = (s) => `cost ${s.cost.toFixed(1)}, flex ${s.flex.map((v) => v.toFixed(0)).join("..")}, aside ${s.aside.map((v) => v.toFixed(0)).join("..")}, twist ${s.twist.map((v) => v.toFixed(0)).join("..")}, elbow ${s.elbow.toFixed(0)}, mended by ${s.mended.toFixed(0)}`
	const out = ["before: " + show(best)]
	let step = 1
	for (let round = 0; round < O.rounds; round++) {
		const i = O.keys[round % O.keys.length]
		const old = structuredClone(keys[i])
		const k = keys[i]
		k.along = k.along.map((v) => v + 0.18 * step * random())
		k.at = k.at.map((v) => v + 1.6 * step * random())
		k.by = Math.max(0, k.by + 0.25 * step * random())
		k.off = Math.max(0, k.off + 9 * step * random())
		const seen = judge()
		if (seen.cost < best.cost) best = seen
		else keys[i] = old
		step = Math.max(0.35, step * 0.992)
	}
	out.push("after:  " + show(best))
	const round = (v, d) => +v.toFixed(d)
	for (const i of O.keys) out.push(`key ${i}: at: [${keys[i].at.map((v) => round(v, 1))}], along: [${keys[i].along.map((v) => round(v / Math.hypot(...keys[i].along), 2))}], by: ${round(keys[i].by, 2)}, off: ${round(keys[i].off, 0)}`)
	return out.join("\n")
})()
