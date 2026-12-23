// Counts rows and triangles of all styles for several ways to choose rows, on the body of the page, without draping as hashes.py does.
// Evaluated in hair.html by rows.py. window.__opt.ways: { name: { error, tolerance, spacing } }
;(async () => {
	const { STYLES } = await import("/src/hair/styles.js")
	const { buildCards } = await import("/src/hair/cards.js")
	const { BufferGeometry } = await import("/src/three.module.js")
	const { renderer, system } = window.__hair
	renderer.setAnimationLoop(null)
	const spare = new BufferGeometry()
	const rows = []
	for (const style of Object.keys(STYLES)) {
		const { triangles, lodTriangles } = system.generateHair({ style }, { drape: false })
		const said = { style, now: lodTriangles }
		for (const [name, detail] of Object.entries(window.__opt.ways)) {
			said[name] = buildCards(system.blocks, detail, spare).userData.triangles
			if (window.__opt.layers) said[name] = system.blocks.map((block) => `${block.layer.name} ${block.count}x${(buildCards([block], detail, spare).userData.triangles / block.count).toFixed(0)}`).join(", ")
		}
		rows.push(said)
	}
	return rows
})()
