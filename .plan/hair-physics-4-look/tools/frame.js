// Time of one picture in ms, waiting for the GPU: median and slowest tenth of 60 at 1400 x 1000. Evaluated in hair.html by frame.py; nothing else may
// run on the machine. window.__opt: styles, ratios, shadows (true = with the shadow map, as while hair moves), more (code, see frame.py)
;(async () => {
	const { renderer, scene, camera, controls, system, body, generateHair, state } = window.__hair
	const O = Object.assign({ styles: ["long-waves"], ratios: [2, 1], frames: 60 }, window.__opt)
	renderer.setAnimationLoop(null)
	state.hand = "none"
	const gl = renderer.getContext()
	const out = {}
	for (const style of O.styles) {
		generateHair({ style })
		system.setMode("textured")
		system.setDetail(0)
		body.pose({})
		controls.minDistance = 5
		for (const ratio of O.ratios) {
			renderer.setPixelRatio(ratio)
			renderer.setSize(1400, 1000, false)
			camera.position.set(40, 6, 80)
			camera.lookAt(0, 2, -2)
			camera.zoom = 1.35
			camera.aspect = 1.4
			camera.updateProjectionMatrix()
			const times = []
			for (let i = 0; i < O.frames + 10; i++) {
				if (O.shadows) renderer.shadowMap.needsUpdate = true
				const start = performance.now()
				renderer.render(scene, camera)
				gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
				if (i >= 10) times.push(performance.now() - start)
			}
			times.sort((a, b) => a - b)
			out[`${style} x${ratio}`] = [+times[times.length >> 1].toFixed(1), +times[Math.floor(times.length * 0.9)].toFixed(1)]
		}
	}
	return out
})()
