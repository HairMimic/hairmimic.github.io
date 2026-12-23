// Per style: triangles, guides, strands, and the time of a rebuild without draping (median and worst of 7 after 3 to warm up).
;(async () => {
	const { STYLES } = await import("/src/hair/styles.js")
	const { renderer, system, generateHair } = window.__hair
	renderer.setAnimationLoop(null)
	const rows = []
	for (const style of (window.__opt?.styles ?? Object.keys(STYLES))) {
		const times = []
		let stats
		for (let i = 0; i < 10; i++) {
			const t = performance.now()
			stats = system.generateHair({ style }, { drape: false })
			if (i > 2) times.push(performance.now() - t)
		}
		times.sort((a, b) => a - b)
		const t = performance.now()
		system.generateHair({ style })
		const draped = performance.now() - t
		rows.push([style, stats.triangles, stats.guides, system.physics?.stats.strands ?? 0, times[3].toFixed(0), times[6].toFixed(0), draped.toFixed(0)].join("\t"))
	}
	return "\nstyle\ttriangles\tguides\tstrands\tms\tworst\tdraped\n" + rows.join("\n")
})()
