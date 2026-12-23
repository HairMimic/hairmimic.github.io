// One hash per style of all hair as it grows, on the body of the page: equal hashes mean equal hair. Evaluated in hair.html:
//
//   shot 'hair.html?body=woman&ui=0' --eval "$(sed 's/^\/\/.*//' .plan/hair-physics-3-styles/tools/hash.js)"
;(async () => {
	const { STYLES } = await import("/src/hair/styles.js")
	const { renderer, system } = window.__hair
	renderer.setAnimationLoop(null)
	return Object.keys(STYLES)
		.map((style) => {
			system.generateHair({ style }, { drape: false })
			let h = 2166136261
			for (const { attributes, index, drawRange } of [system.textured.levels[0].object.geometry]) {
				const words = new Uint32Array(attributes.position.array.buffer, 0, (index.array.slice(0, drawRange.count).reduce((a, b) => Math.max(a, b), 0) + 1) * 3)
				for (const w of words) h = Math.imul(h ^ w, 16777619)
			}
			return `${new URLSearchParams(location.search).get("body") ?? "bust"} ${style} ${(h >>> 0).toString(16)}`
		})
		.join("\n")
})()
