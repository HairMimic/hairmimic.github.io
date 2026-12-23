// How long springy strands get while the head moves: their average length against rest, ten times a second, and the worst stretch as the
// checks measure it. Evaluated in hair.html?body=...; window.__opt: style, springs (Hz to try; default: as the style says), motion.
;(async () => {
	const { STYLES } = await import("/src/hair/styles.js")
	const { MOTIONS } = await import("/src/hair/motion.js")
	const { system, body, generateHair, renderer } = window.__hair
	const O = Object.assign({ style: "long-curls", springs: [null], motion: "turn", seconds: 5 }, window.__opt)
	renderer.setAnimationLoop(null)
	const { physics } = system
	physics.tier = "high"
	const lines = []
	for (const spring of O.springs) {
		generateHair(spring === null ? { style: O.style } : { style: O.style, layers: STYLES[O.style].layers.map((l) => ({ ...l, spring: l.spring ? spring : 0 })) })
		const { solver } = physics
		const { start, lengths, position: x } = solver
		physics.reset()
		const angles = [0, 0, 0]
		const row = []
		let [average, over, most, n] = [0, 0, 0, 0]
		for (let f = 1; f <= O.seconds * 60; f++) {
			MOTIONS[O.motion](f / 60, angles)
			body.pose({ angles })
			physics.step(1 / 60, body.drivers)
			if (f % 6) continue
			let [now, rest] = [0, 0]
			for (let s = 0; s < start.length - 1; s++) {
				if (!solver.springy?.[s] && O.only) continue
				for (let i = start[s]; i < start[s + 1] - 1; i++) {
					const o = i * 3
					const l = Math.hypot(x[o + 3] - x[o], x[o + 4] - x[o + 1], x[o + 5] - x[o + 2])
					now += l
					rest += lengths[i]
					const wrong = Math.abs(l / lengths[i] - 1)
					average += wrong
					over += wrong > 0.05
					most = Math.max(most, wrong)
					n++
				}
			}
			row.push(((now / rest - 1) * 100).toFixed(1))
		}
		lines.push(`${spring ?? "own"} Hz: average ${((average / n) * 100).toFixed(2)}%, over 5%: ${((over / n) * 100).toFixed(1)}%, most ${(most * 100).toFixed(0)}%, tips ${solver.speed().toFixed(1)} cm/s at the end\n   length in % over rest, every 0.1 s: ${row.join(" ")}`)
	}
	return "\n" + lines.join("\n")
})()
