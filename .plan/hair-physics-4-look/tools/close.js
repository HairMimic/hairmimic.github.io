// One hairstyle at rest, close up and as sharp as on a screen with pixel ratio 2, as a strip of views. Evaluated in hair.html by look.py.
//
// window.__opt: style, views (names below or [azimuth, elevation, cm that the picture is high, x, y, z of its middle]), w and h of one view in
// pixels, lamp (page = the page's lights; back = nearly only a light behind, 30 degrees above the head; low = the same as high as the head),
// tone (none, neutral, or page = as the page has it), flat (changes to the style, colours too), patches ({ layer name: {...} }), label, lod, scalp (true = paint the scalp green), run (code
// that gets window.__hair before the pictures are taken).
;(async () => {
	const { renderer, scene, camera, system, body, generateHair, state } = window.__hair
	const O = Object.assign({ lamp: "page", w: 520, h: 520, lod: 0 }, window.__opt)
	const VIEWS = {
		quarter: [42, 6, 46, 0, 3, -4],
		"quarter-right": [-42, 6, 46, 0, 3, -4],
		head: [42, 8, 30, 0, 9, -3], // short hair as a whole
		"head-right": [-42, 8, 30, 0, 9, -3],
		back: [180, 8, 46, 0, 1, -6],
		"back-head": [180, 10, 30, 0, 9, -6],
		jaw: [32, 4, 22, 8, 1, -2], // outline and inside of long hair beside the jaw
		"jaw-right": [-32, 4, 22, -8, 1, -2],
		shoulder: [32, 14, 20, 10, -11, -3],
		"shoulder-right": [-32, 14, 20, -10, -11, -3],
		behind: [150, 14, 22, 8, -11, -8], // over the shoulder from behind
		top: [20, 40, 20, 0, 17, -3],
		crown: [180, 50, 22, 0, 16, -9],
		forehead: [0, 22, 13, 0, 14.5, 4],
		temple: [48, 12, 13, 5.5, 11.5, 2],
		"temple-right": [-48, 12, 13, -5.5, 11.5, 2],
		ear: [92, 4, 13, 8, 8, -4],
		nape: [180, 2, 15, 0, 3, -10],
	}
	renderer.setAnimationLoop(null)
	state.hand = "none"
	const { STYLES } = await import("/src/hair/styles.js")
	const config = { style: O.style, ...O.flat }
	// `more`: new layers, each with `base` = the name of the layer it starts from; `patches` changes those that are there
	if (O.patches || O.more) {
		const { layers } = STYLES[O.style]
		config.layers = [...layers.map((layer) => ({ ...layer, ...O.patches?.[layer.name] })), ...(O.more ?? []).map(({ base, ...own }) => ({ ...layers.find(({ name }) => name === base), ...own }))]
	}
	const stats = generateHair(config)
	system.setMode("textured")
	system.setDetail(O.lod)
	body.pose({})
	if (O.scalp) {
		system.cap.material.color.set(0)
		system.cap.material.emissive.set("#00ff00")
	}
	if (O.lamp !== "page")
		scene.traverse((o) => {
			if (!o.isLight) return
			const behind = o.position.z < -30
			o.intensity = behind ? 6 : 0.15
			if (behind) o.position.set(-22, O.lamp === "low" ? 2 : 42, -70)
		})
	if (O.tone) {
		const T = await import("/src/three.module.js")
		renderer.toneMapping = { none: T.NoToneMapping, neutral: T.NeutralToneMapping, page: T.CustomToneMapping }[O.tone]
	}
	const said = O.run ? await new Function("hair", "O", `return (async () => { ${O.run} })()`)(window.__hair, O) : undefined
	const sheet = document.createElement("canvas")
	sheet.width = O.w * O.views.length
	sheet.height = O.h
	sheet.style.cssText = "position:fixed;left:0;top:0;z-index:99"
	const c = sheet.getContext("2d")
	renderer.setPixelRatio(1)
	renderer.setSize(O.w, O.h, false)
	camera.near = 1
	O.views.forEach((view, i) => {
		const [azimuth, elevation, high, x, y, z] = VIEWS[view] ?? view
		const [a, e] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180]
		camera.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(118)
		camera.position.x += x
		camera.position.y += y
		camera.position.z += z
		camera.lookAt(x, y, z)
		camera.aspect = O.w / O.h
		camera.zoom = 63.24 / high
		camera.updateProjectionMatrix()
		renderer.shadowMap.needsUpdate = true
		renderer.render(scene, camera)
		c.drawImage(renderer.domElement, i * O.w, 0)
	})
	if (O.label) {
		c.font = "600 22px system-ui, sans-serif"
		c.fillStyle = "#e8e6e3"
		c.fillText(O.label, 14, 30)
	}
	document.body.append(sheet)
	return JSON.stringify({ triangles: stats.triangles, ms: Math.round(stats.ms), said })
})()
