// How close a hand comes to its own upper arm and shoulder during a gesture: the smallest gap between their capsules, every 0.1 s.
// Hair between them would be caught. Evaluated in hair.html?body=..., options: style, hand, side, short.
;(async () => {
	const T = await import("/src/three.module.js")
	const { body, system, renderer, generateHair } = window.__hair
	const O = Object.assign({ style: "long-waves", hand: "stroke", side: 1 }, window.__opt)
	renderer.setAnimationLoop(null)
	generateHair({ style: O.style })
	body.prepare(system.blocks)
	const gesture = body.play(O.hand, O.side)
	const NAMES = ["palm 2", "palm 3", "palm 4", "palm 5", ...["index", "middle", "ring", "little", "thumb"].flatMap((f) => [1, 2, 3].map((i) => `${f} ${i}`)), "forearm 1", "forearm 2", "upper arm 1", "upper arm 2", "shoulder"]
	const p = Array.from({ length: 4 }, () => new T.Vector3())
	const on = (c, k, t, out) => out.fromArray(c, k * 8).lerp(p[3].fromArray(c, k * 8 + 4), t)
	const radius = (c, k, t) => c[k * 8 + 3] + (c[k * 8 + 7] - c[k * 8 + 3]) * t
	const out = [`${O.style}, ${O.hand}, side ${O.side}`]
	let worst = [Infinity, ""]
	for (let f = 6; f < gesture.duration * 60; f += 6) {
		body.pose({ gesture, t: f / 60 })
		const c = body.drivers.capsules
		if (!c || f / 60 < 0.5 || f / 60 > gesture.duration - 0.5) continue // they grow and shrink
		let best = [Infinity, ""]
		for (let a = 0; a < 19; a++)
			for (let b = 21; b < 24; b++)
				for (let i = 0; i <= 4; i++)
					for (let j = 0; j <= 8; j++) {
						const d = on(c, a, i / 4, p[0]).distanceTo(on(c, b, j / 8, p[1])) - radius(c, a, i / 4) - radius(c, b, j / 8)
						if (d < best[0]) best = [d, `${NAMES[a]} to ${NAMES[b]}`]
					}
		if (best[0] < worst[0]) worst = [...best, f / 60]
		if (best[0] < 3) out.push(`${(f / 60).toFixed(1)}: ${best[0].toFixed(2)} cm, ${best[1]}`)
	}
	out.push(`closest ${worst[0].toFixed(2)} cm, ${worst[1]}, at ${worst[2]} s`)
	return O.short ? out[0] + ": " + out.at(-1) : out.join("\n")
})()
