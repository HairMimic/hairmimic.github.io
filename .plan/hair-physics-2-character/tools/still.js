// The bust page without a clock: every hairstyle at rest and in the middle of a nod with wind, four views each, on one sheet. For
// comparing two versions of the code pixel by pixel. Evaluated in hair.html?ui=0&spin=0&mode=textured, option `mode`.
;(async () => {
	const h = window.__hair
	const { renderer, scene, camera, controls, system, state } = h
	renderer.setAnimationLoop(null)
	const O = Object.assign({ styles: ["ponytail", "long-waves", "wavy-bob", "short-curly", "afro-fade"], w: 300, h: 300 }, window.__opt)
	if (system.physics) system.physics.tier = "high"
	const sheet = document.createElement("canvas")
	sheet.width = O.w * 8
	sheet.height = O.h * O.styles.length
	sheet.style.cssText = "position:fixed;left:0;top:0;z-index:99"
	const c = sheet.getContext("2d")
	scene.background = null // its noise is random
	renderer.setClearColor(0x33363b, 1)
	renderer.setPixelRatio(1)
	renderer.setSize(O.w, O.h, false)
	system.setMode("textured")
	system.setDetail(0)
	O.styles.forEach((style, row) => {
		h.generateHair({ style })
		;[
			["still", 0, 0],
			["nod", 5, 80],
		].forEach(([motion, wind, frames], half) => {
			Object.assign(state, { motion, wind, windFrom: 60 })
			h.startMotion()
			h.restart()
			for (let f = 0; f < frames; f++) h.animate(1 / 60)
			;[0, 90, 180, 45].forEach((angle, i) => {
				const a = (angle * Math.PI) / 180
				camera.position.set(Math.sin(a), 0.05, Math.cos(a)).multiplyScalar(118).add(controls.target)
				camera.lookAt(controls.target)
				camera.aspect = O.w / O.h
				camera.zoom = 1.2
				camera.updateProjectionMatrix()
				renderer.shadowMap.needsUpdate = true
				renderer.render(scene, camera)
				c.drawImage(renderer.domElement, (half * 4 + i) * O.w, row * O.h)
			})
		})
	})
	document.body.append(sheet)
	return "ok"
})()
