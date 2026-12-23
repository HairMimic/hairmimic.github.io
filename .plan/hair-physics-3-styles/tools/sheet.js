// One hairstyle at rest from all sides, on one sheet, with both temples close up. Evaluated in hair.html:
//
//   shot 'hair.html?body=man&ui=0&spin=0&mode=textured&hand=none&motion=still' out.png --size 1600x800 \
//     --eval "window.__opt={style:'quiff'}; $(sed 's/^\/\/.*//' .plan/hair-physics-3-styles/tools/sheet.js)"
//
// Options: style, config (passed to generateHair), views (names below or [azimuth, elevation, zoom, height in cm]), mode, w, h, cols, zoom,
// height, lod, scalp (true = paint the scalp green and count what shows of it), angles ([yaw, pitch, roll] of the head, after 3 s of physics),
// label (text in the corner). Without it nothing in the picture names the style.
;(async () => {
	const { renderer, scene, camera, system, body, generateHair, state } = window.__hair
	const O = Object.assign({ views: ["front", "quarter", "left", "back", "temple", "quarter-right", "right", "top", "top-back", "temple-right"], w: 320, h: 400, cols: 5, mode: "textured" }, window.__opt)
	const NAMED = { front: [0, 3], quarter: [45, 5], left: [90, 3], back: [180, 5], right: [270, 3], "quarter-right": [315, 5], top: [0, 72], "top-back": [180, 48], above: [0, 88], below: [180, -15], temple: [38, 14, 3.4, 12.5], "temple-right": [-38, 14, 3.4, 12.5] }
	renderer.setAnimationLoop(null)
	// For trying things out: `patch` is merged into every layer, `patches` = { name: {...} } into those with that name, `flat` into the style
	const patched = async ({ style, patch, patches = {}, flat }) => {
		if (!patch && !O.patches && !flat) return { style }
		const { STYLES } = await import("/src/hair/styles.js")
		return { style, ...flat, layers: STYLES[style].layers.map((layer) => ({ ...layer, ...patch, ...patches[layer.name] })) }
	}
	state.hand = "none"
	const stats = generateHair(O.config ?? (await patched(O)))
	// From the top of the head to the lowest tips, but at least the whole head
	const lowest = Math.min(...system.blocks.map(({ position }) => position.reduce((low, v, i) => (i % 3 === 1 && v < low ? v : low), 0)))
	const low = Math.min(-9, Math.max(lowest - 3, -42))
	const zoom = O.zoom ?? 58 / (26 - low)
	const height = O.height ?? (26 + low) / 2
	system.setMode(O.mode)
	if (O.scalp) {
		system.cap.material.color.set(0)
		system.cap.material.emissive.set("#00ff00")
	}
	system.setDetail(O.lod ?? 0)
	body.pose({ angles: O.angles ?? [0, 0, 0] })
	if (O.angles) system.physics?.step(3, body.drivers)
	const sheet = document.createElement("canvas")
	sheet.width = O.w * O.cols
	sheet.height = O.h * Math.ceil(O.views.length / O.cols)
	sheet.style.cssText = "position:fixed;left:0;top:0;z-index:99"
	const c = sheet.getContext("2d")
	renderer.setPixelRatio(1)
	renderer.setSize(O.w, O.h, false)
	O.views.forEach((view, i) => {
		const [azimuth, elevation, close = zoom, y = height] = NAMED[view] ?? view
		const [a, e] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180]
		const high = elevation > 40 ? 9 : y
		camera.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(118)
		camera.position.y += high
		camera.position.z -= 5
		camera.lookAt(0, high, -5)
		camera.aspect = O.w / O.h
		camera.zoom = elevation > 40 ? Math.min(1.9, close * 1.3) : close
		camera.updateProjectionMatrix()
		renderer.shadowMap.needsUpdate = true
		renderer.render(scene, camera)
		c.drawImage(renderer.domElement, (i % O.cols) * O.w, Math.floor(i / O.cols) * O.h)
	})
	if (O.label) {
		c.font = "600 20px system-ui, sans-serif"
		c.fillStyle = "#e8e6e3"
		c.fillText(O.label, 14, 30)
	}
	document.body.append(sheet)
	// With `scalp: true` the painted scalp is green, and this is how many square centimetres of it show in every view
	const bare = O.scalp && O.views.map((view, i) => {
		const { data } = c.getImageData((i % O.cols) * O.w, Math.floor(i / O.cols) * O.h, O.w, O.h)
		let green = 0
		for (let k = 0; k < data.length; k += 4) green += data[k + 1] > 90 && data[k] < data[k + 1] * 0.6 && data[k + 2] < data[k + 1] * 0.6
		const [, elevation, close = zoom] = NAMED[view] ?? view
		const cm = 63.2 / (elevation > 40 ? Math.min(1.9, close * 1.3) : close) / O.h
		return `${NAMED[view] ? view : JSON.stringify(view)} ${(green * cm * cm).toFixed(1)}`
	})
	return JSON.stringify({ bare, triangles: stats.triangles, guides: stats.guides, strands: system.physics?.stats.strands })
})()
