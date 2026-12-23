// What a style looks like as it grows, in a few numbers: guides, triangles, and mean and spread of all points to a thousandth of a cm.
// Equal lines mean equal hair, apart from rounding. On the body of the page; hashes.py runs it on all three and compares.
;(async () => {
	const { STYLES } = await import("/src/hair/styles.js")
	const { renderer, system } = window.__hair
	renderer.setAnimationLoop(null)
	return Object.keys(STYLES)
		.map((style) => {
			const { guides, triangles } = system.generateHair({ style }, { drape: false })
			const sums = [0, 0, 0, 0]
			let n = 0
			for (const { position } of system.blocks)
				for (let o = 0; o < position.length; o += 3, n++) {
					for (let c = 0; c < 3; c++) sums[c] += position[o + c]
					sums[3] += position[o] ** 2 + position[o + 1] ** 2 + position[o + 2] ** 2
				}
			return [new URLSearchParams(location.search).get("body") ?? "bust", style, guides, triangles, ...sums.map((v, i) => (i < 3 ? v / n : Math.sqrt(v / n)).toFixed(3))].join(" ")
		})
		.join("\n")
})()
