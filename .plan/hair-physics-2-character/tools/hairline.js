// The hairline on the bald, clothed figure, with the grid it is measured in: rings every 10 degrees from the crown direction (90 is
// thicker) and meridians at the 17 places of the hairline table (numbered 0 at the forehead to 16 at the nape). Evaluated in hair.html:
//
//   shot 'hair.html?body=woman&ui=0&spin=0&mode=textured' out.png --size 2000x500 --eval "window.__opt={}; $(sed 's/^\/\/.*//' .plan/hair-physics-2-character/tools/hairline.js)"
//
// Options: hairline (17 numbers to try), center, crown, views, w, h.
;(async () => {
	const { renderer, scene, camera, system, field, anchor, body } = window.__hair
	const T = await import("/src/three.module.js")
	const { createHeadField } = await import("/src/hair/head.js")
	const { BODIES } = await import("/src/hair/character.js")
	const name = new URLSearchParams(location.search).get("body")
	const O = Object.assign({ views: [[0, 5], [45, 5], [90, 5], [135, 10], [180, 5], [0, 60]], w: 400, h: 500, zoom: 1.7, up: 6 }, window.__opt)
	const { url, origin, ...measures } = BODIES[name] ?? {}
	const line = O.hairline ?? measures.hairline ?? [87, 86, 86, 90, 92, 99, 105, 107, 101, 80, 75, 77, 84, 93, 102, 107, 108]
	const f = createHeadField(field.mesh, { ...measures, ...(O.center && { center: O.center }), ...(O.crown && { crown: O.crown }), hairline: line })
	renderer.setAnimationLoop(null)
	system.group.visible = false
	const up = f.crown
	const front = new T.Vector3(0, 0, 1).addScaledVector(up, -up.z).normalize()
	const side = new T.Vector3().crossVectors(up, front)
	const lines = new T.Group()
	const add = (points, color) => {
		const p = []
		for (let i = 1; i < points.length; i++) if (points[i - 1] && points[i]) p.push(...points[i - 1], ...points[i])
		const g = new T.BufferGeometry()
		g.setAttribute("position", new T.BufferAttribute(new Float32Array(p), 3))
		lines.add(new T.LineSegments(g, new T.LineBasicMaterial({ color })))
	}
	const at = (polar, azimuth, lift = 0.12) => {
		const [p, a] = [(polar * Math.PI) / 180, (azimuth * Math.PI) / 180]
		const d = new T.Vector3().addScaledVector(up, Math.cos(p)).addScaledVector(front, Math.sin(p) * Math.cos(a)).addScaledVector(side, Math.sin(p) * Math.sin(a))
		const r = f.radius(d.x, d.y, d.z)
		return r ? d.multiplyScalar(r + lift).add(f.center) : null
	}
	const range = (a, b, s) => Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => a + i * s)
	for (const polar of range(20, 120, 10)) add(range(-180, 180, 3).map((a) => at(polar, a)), polar === 90 ? 0x1060ff : 0x70a8e0)
	for (let i = 0; i <= 16; i++) for (const s of [1, -1]) add(range(15, 125, 2).map((p) => at(p, s * i * 11.25)), i % 4 ? 0x88aa88 : 0x107030)
	// the hairline: where hairline() changes sign, found along every meridian
	const edge = range(-180, 180, 1.5).map((a) => {
		for (const p of range(40, 125, 0.25)) {
			const q = at(p, a, 0)
			if (q && f.hairline(q.x - f.center.x, q.y - f.center.y, q.z - f.center.z) < 0) return at(p, a, 0.2)
		}
		return null
	})
	for (let k = 0; k < 3; k++) add(edge.map((q) => q && q.clone().sub(f.center).multiplyScalar(1 + k * 0.006).add(f.center)), 0xff2020)
	;(anchor ?? body.anchor).add(lines)

	const sheet = document.createElement("canvas")
	sheet.width = O.w * O.views.length
	sheet.height = O.h
	sheet.style.cssText = "position:fixed;left:0;top:0;z-index:99"
	const c = sheet.getContext("2d")
	c.font = "bold 13px sans-serif"
	renderer.setPixelRatio(1)
	renderer.setSize(O.w, O.h, false)
	O.views.forEach(([azimuth, elevation, zoom = O.zoom], i) => {
		const [a, e] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180]
		camera.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(118).add(new T.Vector3(0, O.up, -4))
		camera.lookAt(0, O.up, -4)
		camera.aspect = O.w / O.h
		camera.zoom = zoom
		camera.updateProjectionMatrix()
		camera.updateMatrixWorld()
		renderer.shadowMap.needsUpdate = true
		renderer.render(scene, camera)
		c.drawImage(renderer.domElement, i * O.w, 0)
		for (let k = 0; k <= 16; k++)
			for (const polar of [70, 100]) {
				const q = at(polar, k * 11.25, 0.3)
				if (!q) continue
				const toCamera = camera.position.clone().sub(q)
				if (toCamera.normalize().dot(q.clone().sub(f.center).normalize()) < 0.15) continue
				q.project(camera)
				c.fillStyle = "#000"
				c.fillText(k, (i + (q.x + 1) / 2) * O.w - 5, ((1 - q.y) / 2) * O.h + 4)
			}
	})
	document.body.append(sheet)
	return name + " " + JSON.stringify(line)
})()
