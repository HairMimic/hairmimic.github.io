// Filmstrip of a hairstyle in motion: a head turn from the front quarter and from behind, then its own gesture, whole and close up.
// Deterministic steps, one row per camera. Evaluated in hair.html?body=...:
//
//   shot 'hair.html?body=man&ui=0&spin=0&mode=textured&hand=none&motion=still' out.png --size 2100x1540 --timeout 90000 \
//     --eval "window.__opt={style:'quiff'}; $(sed 's/^\/\/.*//' .plan/hair-physics-3-styles/tools/strip.js)"
//
// Options: style, config, hand (default: the style's gesture), side (1 = left hand, -1 = right), motion, wind, turns and moments (seconds,
// or how many moments spread over the gesture), rows (which of the four), zoom, height, w, h. Nothing in the picture names the style.
;(async () => {
	const { renderer, scene, camera, system, state, body, generateHair, animate, restart, startHand } = window.__hair
	const T = await import("/src/three.module.js")
	const { presetConfig } = await import("/src/hair/styles.js")
	const O = Object.assign({ side: 1, motion: "turn", turns: [0.3, 0.6, 0.9, 1.3, 1.7, 2.2, 3.5], moments: 7, rows: ["turn", "behind", "hand", "close"], w: 300, h: 385 }, window.__opt)
	const hand = O.hand ?? presetConfig(O.style).gesture
	renderer.setAnimationLoop(null)
	// For trying things out: `patch` is merged into every layer, `patches` = { name: {...} } into those with that name, `flat` into the style
	const patched = async ({ style, patch, patches = {}, flat }) => {
		if (!patch && !O.patches && !flat) return { style }
		const { STYLES } = await import("/src/hair/styles.js")
		return { style, ...flat, layers: STYLES[style].layers.map((layer) => ({ ...layer, ...patch, ...patches[layer.name] })) }
	}
	if (system.physics) system.physics.tier = "high"
	generateHair(O.config ?? (await patched(O)))
	const long = system.blocks.some(({ position }) => position.some((v, i) => i % 3 === 1 && v < -6))
	const zoom = O.zoom ?? (long ? 1 : 1.75)
	const height = O.height ?? (long ? -7 : 7)
	const VIEWS = { turn: [45, 5, zoom, height], behind: [180, 10, zoom, height], hand: [40, 6, long ? 1 : 1.35, long ? -7 : 1], close: [70, 10, 3.2] }
	system.setMode("textured")
	system.setDetail(0)
	const { duration, take } = body.play(hand, O.side)
	const wrists = take.poses.slice(66, -70).map(({ wrist }) => wrist.y) // without the way up and home
	const moments = Array.isArray(O.moments) ? O.moments : Array.from({ length: O.moments }, (_, i) => 0.8 + ((duration - 1.7) * i) / (O.moments - 1))

	const sheet = document.createElement("canvas")
	const columns = Math.max(O.turns.length, moments.length)
	sheet.width = O.w * columns
	sheet.height = O.h * O.rows.length
	sheet.style.cssText = "position:fixed;left:0;top:0;z-index:99"
	const c = sheet.getContext("2d")
	c.font = "14px sans-serif"
	c.fillStyle = "#fff"
	renderer.setPixelRatio(1)
	renderer.setSize(O.w, O.h, false)
	const key = scene.children.find((o) => o.isDirectionalLight && o.castShadow)
	Object.assign(key.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45 })
	key.shadow.camera.updateProjectionMatrix()
	const at = new T.Vector3()

	const play = (shots, rows) => {
		startHand()
		restart()
		let frame = 0
		shots.forEach((moment, column) => {
			for (; frame < Math.round(moment * 60); frame++) animate(1 / 60)
			for (const row of rows) {
				if (!O.rows.includes(row)) continue
				const [azimuth, elevation, close, y] = VIEWS[row]
				const [a, e] = [(azimuth * O.side * Math.PI) / 180, (elevation * Math.PI) / 180]
				if (row === "close") at.copy(body.arms[O.side > 0 ? 0 : 1].fingers[2][0].place)
				else at.set(0, y, -6)
				camera.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(118).add(at)
				camera.lookAt(at)
				camera.aspect = O.w / O.h
				camera.zoom = close
				camera.updateProjectionMatrix()
				renderer.shadowMap.needsUpdate = true
				renderer.render(scene, camera)
				const y0 = O.rows.indexOf(row) * O.h
				c.drawImage(renderer.domElement, column * O.w, y0)
				c.fillText(`${moment.toFixed(2)} s`, column * O.w + 8, y0 + 18)
			}
		})
	}
	Object.assign(state, { hand: "none", side: O.side > 0 ? "left" : "right", motion: O.motion, wind: O.wind ?? 0 })
	play(O.turns, ["turn", "behind"])
	Object.assign(state, { hand, motion: "still", wind: 0 })
	play(moments, ["hand", "close"])
	document.body.append(sheet)
	return `${hand} ${duration.toFixed(1)} s, wrist from y ${Math.max(...wrists).toFixed(0)} down to ${Math.min(...wrists).toFixed(0)}`
})()
