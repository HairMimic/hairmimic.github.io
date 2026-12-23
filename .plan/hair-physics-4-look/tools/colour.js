// The colour of hair as it is seen: for every style the mean colour of all pixels that show hair, how bright the brightest 5% are, how much they
// vary, and how many are clipped. Evaluated in hair.html by colour.py. window.__opt: styles, lamp, colors { name: {...} }, tries { name: options of
// factors.js }, tone, views
;(async () => {
	const { renderer, scene, camera, system, body, generateHair, state } = window.__hair
	const O = Object.assign(
		{
			lamp: "page",
			w: 420,
			h: 460,
			views: [
				[42, 6, 50, 0, 2, -4],
				[180, 8, 50, 0, 1, -6],
			],
		},
		window.__opt
	)
	renderer.setAnimationLoop(null)
	state.hand = "none"
	renderer.setPixelRatio(1)
	renderer.setSize(O.w, O.h, false)
	if (O.lamp !== "page")
		scene.traverse((o) => {
			if (!o.isLight) return
			const behind = o.position.z < -30
			o.intensity = behind ? 6 : 0.15
			if (behind) o.position.set(-22, O.lamp === "low" ? 2 : 42, -70)
		})
	const gl = renderer.getContext()
	const read = () => {
		renderer.shadowMap.needsUpdate = true
		renderer.render(scene, camera)
		const pixels = new Uint8Array(O.w * O.h * 4)
		gl.readPixels(0, 0, O.w, O.h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
		return pixels
	}
	const linear = Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4))
	const out = {}
	for (const style of O.styles) {
		for (const [name, flat] of Object.entries(O.colors ?? { own: {} })) {
			generateHair({ style, ...flat })
			system.setMode("textured")
			system.setDetail(0)
			body.pose({})
			for (const [tried, more] of Object.entries(O.tries ?? { "": null })) {
				if (more) await O.apply(window.__hair, more)
				const sum = [0, 0, 0]
				const lights = []
				let clipped = 0
				for (const [azimuth, elevation, high, x, y, z] of O.views) {
					const [a, e] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180]
					camera.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(118)
					camera.position.x += x
					camera.position.y += y
					camera.position.z += z
					camera.lookAt(x, y, z)
					camera.aspect = O.w / O.h
					camera.zoom = 63.24 / high
					camera.updateProjectionMatrix()
					system.group.visible = false
					const without = read()
					system.group.visible = true
					const seen = read()
					for (let i = 0; i < seen.length; i += 4) {
						if (Math.abs(seen[i] - without[i]) + Math.abs(seen[i + 1] - without[i + 1]) + Math.abs(seen[i + 2] - without[i + 2]) < 24) continue
						const c = [linear[seen[i]], linear[seen[i + 1]], linear[seen[i + 2]]]
						for (let k = 0; k < 3; k++) sum[k] += c[k]
						lights.push(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2])
						clipped += seen[i] > 253 && seen[i + 1] > 253
					}
				}
				const n = lights.length
				lights.sort((a, b) => a - b)
				const mean = lights.reduce((s, v) => s + v, 0) / n
				out[`${style} ${name}${tried && "|" + tried}`] = {
					rgb: sum.map((v) => +(v / n).toFixed(4)),
					light: +mean.toFixed(4),
					low: +lights[Math.floor(n * 0.1)].toFixed(4),
					top: +lights[Math.floor(n * 0.95)].toFixed(4),
					spread: +(Math.sqrt(lights.reduce((s, v) => s + (v - mean) ** 2, 0) / n) / mean).toFixed(2),
					clipped: +((clipped / n) * 100).toFixed(2),
				}
			}
		}
	}
	return out
})()
