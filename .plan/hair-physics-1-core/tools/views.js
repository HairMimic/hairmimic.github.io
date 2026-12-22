// Pictures of a hairstyle from several sides in one sheet, standing still. Evaluated in hair.html:
//
//   shot 'hair.html?style=long-waves&ui=0&spin=0' out.png --size 1600x500 --eval "$(sed 's/^\/\/.*//' .plan/hair-physics-1-core/tools/views.js)"
//
// Options in window.__opt: views (names or [azimuth, elevation, zoom, height] in degrees), config (passed to generateHair), w, h, cols.
;(() => {
	const { renderer, scene, camera, system, generateHair, controls } = window.__hair
	const O = Object.assign({ views: ["front", "quarter", "left", "back", "top"], w: 320, h: 420 }, window.__opt)
	const NAMED = { front: [0, 0], quarter: [45, 0], left: [90, 0], back: [180, 0], right: [270, 0], "quarter-right": [315, 0], top: [0, 70], "top-back": [180, 55] }
	renderer.setAnimationLoop(null)
	const stats = O.config ? generateHair(O.config) : system.stats
	system.setMode(O.mode ?? "textured")
	system.setDetail(O.lod ?? 0)
	const sheet = document.createElement("canvas")
	const cols = Math.min(O.cols ?? 8, O.views.length)
	sheet.width = O.w * cols
	sheet.height = O.h * Math.ceil(O.views.length / cols)
	sheet.style.cssText = "position:fixed;left:0;top:0;z-index:99"
	const c = sheet.getContext("2d")
	renderer.setPixelRatio(1)
	renderer.setSize(O.w, O.h, false)
	O.views.forEach((view, i) => {
		const [azimuth, elevation, zoom = 1, height = 0] = NAMED[view] ?? view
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
		renderer.shadowMap.needsUpdate = true
		renderer.render(scene, camera)
		c.drawImage(renderer.domElement, (i % cols) * O.w, Math.floor(i / cols) * O.h)
	})
	document.body.append(sheet)
	return JSON.stringify(stats)
})()
