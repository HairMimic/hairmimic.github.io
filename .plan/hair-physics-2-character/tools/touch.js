// Is the touch surface right? Share of the hair below it, its distance from the skin, its slope, and how long it takes, for every
// preset. Evaluated in hair.html?body=...
;(async () => {
	const { feelHair } = await import("/src/hair/touch.js")
	const { STYLES } = await import("/src/hair/styles.js")
	const { system, field, generateHair, renderer } = window.__hair
	renderer.setAnimationLoop(null)
	const out = []
	for (const style of Object.keys(STYLES)) {
		generateHair({ style })
		feelHair(system.blocks, field.body)
		const times = [0, 1, 2].map(() => {
			const t = performance.now()
			feelHair(system.blocks, field.body)
			return performance.now() - t
		})
		const touch = feelHair(system.blocks, field.body)
		let [below, all, long] = [0, 0, 0]
		for (const { position: p, count, samples } of system.blocks)
			for (let g = 0; g < count; g++)
				for (let j = 0; j < samples - 1; j++) {
					const o = (g * samples + j) * 3
					const l = Math.hypot(p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2])
					all += l
					if (touch(p[o], p[o + 1], p[o + 2]) < 0) below += l
				}
		// Where the surface is: walk in from outside along many lines and look at the skin there
		let [nearest, lines] = [Infinity, 0]
		const slopes = []
		const g = [0, 0, 0]
		for (let y = -30; y < 22; y += 1.7)
			for (let a = 0; a < 360; a += 7) {
				const [dx, dz] = [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)]
				let r = 32
				while (r > 0 && touch(dx * r, y, -4 + dz * r) > 0.02) r -= Math.max(0.03, Math.min(touch(dx * r, y, -4 + dz * r), 1) * 0.9)
				if (r <= 0) continue
				lines++
				nearest = Math.min(nearest, field.body(dx * r, y, -4 + dz * r))
				const h = 0.5
				const q = [dx * r, y, -4 + dz * r]
				const d = [0, 1, 2].map((c) => (touch(...q.map((v, i) => v + (i === c ? h : 0))) - touch(...q.map((v, i) => v - (i === c ? h : 0)))) / (2 * h))
				slopes.push(Math.hypot(...d))
			}
		slopes.sort((a, b) => a - b)
		out.push(`${style.padEnd(12)} ${((below / all) * 100).toFixed(1)}% of the hair below it; closest to the skin ${nearest.toFixed(2)} cm on ${lines} lines; slope there median ${slopes[slopes.length >> 1].toFixed(2)}, 5% ${slopes[Math.floor(slopes.length * 0.05)].toFixed(2)}, 95% ${slopes[Math.floor(slopes.length * 0.95)].toFixed(2)}; ${Math.min(...times).toFixed(0)} ms`)
	}
	return out.join("\n")
})()
