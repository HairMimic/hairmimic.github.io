// The clothed figure with a hand at chosen places (rows) from several sides (columns). Evaluated in hair.html?body=...&style=...
// Options: places (names below), views, w, h, side (0 = left arm, 1 = right arm).
;(async () => {
	const T = await import("/src/three.module.js")
	const { createHandPose } = await import("/src/hair/arm.js")
	const { body, field, renderer, scene, camera, system } = window.__hair
	const O = Object.assign({ places: ["crown", "temple", "nape", "neck", "shoulder", "chest"], views: [[0, 5], [45, 10], [90, 5], [180, 10]], w: 380, h: 330, zoom: 0.82, height: -10, side: 0 }, window.__opt)
	const PLACES = { crown: [70, 70], temple: [55, 12], nape: [150, -12], neck: [95, -28], forehead: [15, 35], shoulder: "13,-24", chest: "7,-28" }
	renderer.setAnimationLoop(null)
	body.pose({})
	const arm = body.arms[O.side]
	const sheet = document.createElement("canvas")
	sheet.width = O.w * O.views.length
	sheet.height = O.h * O.places.length
	sheet.style.cssText = "position:fixed;left:0;top:0;z-index:99"
	const c = sheet.getContext("2d")
	c.font = "15px sans-serif"
	renderer.setPixelRatio(1)
	renderer.setSize(O.w, O.h, false)
	const key = scene.children.find((o) => o.isDirectionalLight && o.castShadow)
	Object.assign(key.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60 })
	key.shadow.camera.updateProjectionMatrix()
	const [n, p, d, a, b] = Array.from({ length: 5 }, () => new T.Vector3())
	const g = [0, 0, 0]
	const notes = []
	O.places.forEach((name, row) => {
		const at = PLACES[name]
		if (typeof at === "string") {
			const [x, y] = at.split(",").map(Number)
			p.set(x * arm.side, y, 30)
			d.set(0, 0, -1)
		} else {
			const [az, e] = at.map((v) => (v * Math.PI) / 180)
			d.set(Math.sin(az) * Math.cos(e) * arm.side, Math.sin(e), Math.cos(az) * Math.cos(e))
			p.copy(d).multiplyScalar(28).add(field.center)
			d.negate()
		}
		for (let i = 0; i < 60; i++) {
			const free = field.body(p.x, p.y, p.z) - 2.4
			if (free < 0.02) break
			p.addScaledVector(d, Math.min(free, 2))
		}
		field.body(p.x, p.y, p.z, g)
		n.set(...g).negate().normalize()
		a.crossVectors(n, Math.abs(n.y) > 0.9 ? b.set(0, 0, 1) : b.set(0, 1, 0)).normalize()
		b.crossVectors(n, a)
		let best = null
		for (let k = 0; k < 24; k++) {
			const pose = createHandPose()
			const t = (k * Math.PI) / 12
			pose.palm.copy(n)
			pose.along.copy(a).multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t))
			pose.wrist.copy(p).addScaledVector(pose.along, -5)
			for (let f = 1; f < 5; f++) pose.bends[f] = [0.25, 0.3, 0.18]
			pose.bends[0] = [0, 0.1, 0.1]
			const { strain } = arm.reach(pose)
			if (!best || strain < best.strain) best = { strain, pose }
		}
		const { flex, aside, twist, elbow } = arm.reach(best.pose)
		notes.push(`${name}: flex ${flex.toFixed(0)} aside ${aside.toFixed(0)} twist ${twist.toFixed(0)} elbow ${elbow.toFixed(0)}`)
		body.object.updateMatrixWorld(true)
		O.views.forEach(([azimuth, elevation, zoom = O.zoom], column) => {
			const [az, e] = [((azimuth * arm.side) * Math.PI) / 180, (elevation * Math.PI) / 180]
			camera.position.set(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)).multiplyScalar(118).add(new T.Vector3(0, O.height, -6))
			camera.lookAt(0, O.height, -6)
			camera.aspect = O.w / O.h
			camera.zoom = zoom
			camera.updateProjectionMatrix()
			renderer.shadowMap.needsUpdate = true
			renderer.render(scene, camera)
			c.drawImage(renderer.domElement, column * O.w, row * O.h)
			c.fillStyle = "#fff"
			c.fillText(name, column * O.w + 8, row * O.h + 18)
		})
	})
	document.body.append(sheet)
	return notes.join("\n")
})()
