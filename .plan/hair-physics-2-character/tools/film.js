// Filmstrip of a gesture: 8 moments as columns, every view as a row, all from one deterministic run. Evaluated in hair.html:
//
//   shot 'hair.html?body=woman&ui=0&spin=0&mode=textured' out.png --size 2400x1260 --timeout 90000 \
//     --eval "window.__opt={hand:'stroke'}; $(sed 's/^\/\/.*//' .plan/hair-physics-2-character/tools/film.js)"
//
// Options: style, hand, side ("left" or "right"), shots (seconds, or a number of moments spread over the gesture), from, to (seconds,
// to look closer at a part), views (names below or [azimuth, elevation, zoom, height]; azimuth counts towards the side of the hand),
// close (zoom of the close-up; it looks at the hand from closeFrom = [azimuth, elevation]), motion, wind, w, h, mode, config.
;(async () => {
	const { renderer, scene, camera, system, state, body, generateHair, animate, restart, startHand } = window.__hair
	const T = await import("/src/three.module.js")
	const O = Object.assign({ style: "long-waves", hand: "stroke", side: "left", shots: 8, views: ["side", "quarter", "close"], close: 3.4, closeFrom: [70, 10], w: 300, h: 420, mode: "textured" }, window.__opt)
	const NAMED = { side: [90, 4, 0.92, -9], quarter: [38, 6, 0.92, -9], front: [0, 4, 0.92, -9], back: [160, 12, 0.92, -9], other: [-40, 6, 0.92, -9], top: [60, 50, 0.92, -9] }
	renderer.setAnimationLoop(null)
	if (system.physics) system.physics.tier = O.tier ?? "high"
	generateHair(O.config ?? { style: O.style })
	system.setMode(O.mode)
	system.setDetail(0)
	for (const key of ["hand", "side", "motion", "wind", "windFrom"]) if (key in O) state[key] = O[key]
	startHand()
	const sign = O.side === "right" ? -1 : 1
	const duration = O.hand === "none" ? 4 : body.play(O.hand, sign).duration
	const [from, to] = [O.from ?? 0.35, O.to ?? duration + 0.6]
	const shots = Array.isArray(O.shots) ? O.shots : Array.from({ length: O.shots }, (_, i) => from + ((to - from) * i) / (O.shots - 1))

	const sheet = document.createElement("canvas")
	sheet.width = O.w * shots.length
	sheet.height = O.h * O.views.length
	sheet.style.cssText = "position:fixed;left:0;top:0;z-index:99"
	const c = sheet.getContext("2d")
	c.font = "14px sans-serif"
	renderer.setPixelRatio(1)
	renderer.setSize(O.w, O.h, false)
	const key = scene.children.find((o) => o.isDirectionalLight && o.castShadow)
	Object.assign(key.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45 })
	key.shadow.camera.updateProjectionMatrix()
	const at = new T.Vector3()
	const look = ([azimuth, elevation, zoom, height], target) => {
		const [a, e] = [(azimuth * sign * Math.PI) / 180, (elevation * Math.PI) / 180]
		at.copy(target ?? { x: 0, y: height, z: -6 })
		camera.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(118).add(at)
		camera.lookAt(at)
		camera.aspect = O.w / O.h
		camera.zoom = zoom
		camera.updateProjectionMatrix()
	}

	restart()
	let frame = 0
	shots.forEach((moment, column) => {
		while (frame < Math.round(moment * 60)) {
			animate(1 / 60)
			frame++
		}
		O.views.forEach((view, row) => {
			if (view === "close") {
				const middle = body.arms?.[sign > 0 ? 0 : 1].fingers[2][0].place ?? new T.Vector3(11 * sign, 5, -4)
				look([...O.closeFrom, O.close], middle)
			} else look(NAMED[view] ?? view)
			renderer.shadowMap.needsUpdate = true
			renderer.render(scene, camera)
			c.drawImage(renderer.domElement, column * O.w, row * O.h)
			c.fillStyle = "#fff"
			if (!row) c.fillText(`${moment.toFixed(2)} s`, column * O.w + 8, 18)
		})
	})
	c.fillText([new URLSearchParams(location.search).get("body") ?? "bust", O.config?.style ?? O.style, O.hand, O.side].join(", "), 70, 18)
	document.body.append(sheet)
	return `${O.hand} ${duration.toFixed(2)} s; ` + JSON.stringify(system.physics?.stats ?? {})
})()
