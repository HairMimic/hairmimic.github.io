// Filmstrip of moving hair from the real page: deterministic steps, one picture per moment. Evaluated in hair.html:
//
//   film() { node .plan/hair-cards/tools/shot.mjs 'hair.html?ui=0&spin=0&mode=textured' "$2" --size "${3:-2100x420}" --timeout 90000 \
//     --eval "window.__opt=$1; $(grep -v '^//' .plan/hair-physics-1-core/tools/film.js)" < /dev/null; }
//   film '{"style":"long-waves","motion":"nod"}' nod.png
//
// Options: style, config (passed to generateHair), shots (seconds), view (a name or [azimuth, elevation, zoom, height]), mode, lod,
// w, h, cols, zoom, tier, and everything in the page's `state`: motion, wind (m/s), windFrom (degrees), hand, side.
;(async () => {
	const { renderer, scene, camera, system, controls, state, generateHair, animate, restart, startHand } = window.__hair
	const O = Object.assign({ style: "long-waves", shots: [0.3, 0.6, 0.9, 1.3, 2, 4], view: "quarter", mode: "textured", w: 350, h: 420, tier: "high" }, window.__opt)
	renderer.setAnimationLoop(null)
	const NAMED = { front: [0, 0], quarter: [45, 0], left: [90, 0], back: [180, 0], right: [270, 0], "quarter-right": [315, 0], top: [0, 70] }
	if (system.physics) system.physics.tier = O.tier
	generateHair(O.config ?? { style: O.style })
	system.setMode(O.mode)
	system.setDetail(O.lod ?? 0)
	for (const key in state) if (key in O) state[key] = O[key]
	startHand()

	const cols = Math.min(O.cols ?? 8, O.shots.length)
	const sheet = document.createElement("canvas")
	sheet.width = O.w * cols
	sheet.height = O.h * Math.ceil(O.shots.length / cols)
	sheet.style.cssText = "position:fixed;left:0;top:0;z-index:99"
	const c = sheet.getContext("2d")
	c.font = "16px sans-serif"
	renderer.setPixelRatio(1)
	renderer.setSize(O.w, O.h, false)
	const [azimuth, elevation, zoom = 1, height = 0] = NAMED[O.view] ?? O.view
	const [a, e] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180]
	camera.position
		.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e))
		.multiplyScalar(118)
		.add(controls.target)
	camera.position.y += height
	camera.lookAt(controls.target.x, controls.target.y + height, controls.target.z)
	camera.aspect = O.w / O.h
	camera.zoom = zoom * (O.zoom ?? 1)
	camera.updateProjectionMatrix()

	restart()
	let frame = 0
	O.shots.forEach((moment, i) => {
		while (frame < Math.round(moment * 60)) {
			animate(1 / 60)
			frame++
		}
		renderer.shadowMap.needsUpdate = true
		renderer.render(scene, camera)
		const [x, y] = [(i % cols) * O.w, Math.floor(i / cols) * O.h]
		c.drawImage(renderer.domElement, x, y)
		c.fillStyle = "#fff"
		const doing = [state.motion !== "still" && state.motion, state.wind && `wind ${state.wind} m/s`, state.hand && state.hand !== "none" && state.hand].filter(Boolean)
		c.fillText([O.config?.style ?? O.style, ...doing, `${moment.toFixed(2)} s`].join(", "), x + 10, y + 22)
	})
	document.body.append(sheet)
	return JSON.stringify(system.physics?.stats ?? {})
})()
