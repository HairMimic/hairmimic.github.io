// How well the capsules of an arm fit the skin: numbers per capsule, and a picture of the left hand with the capsules drawn over the
// clothed figure, half transparent. Evaluated in hair.html?body=..., options in window.__opt: side (0 left, 1 right), views, w, h, pose
// (a function that gets the arm and brings it somewhere).
;(async () => {
	const T = await import("/src/three.module.js")
	const { renderer, scene, camera, body, system } = window.__hair
	const O = Object.assign({ side: 0, w: 500, h: 500, views: [[90, 0, 5], [0, 0, 5], [-90, 0, 5], [180, 20, 5]], at: null }, window.__opt)
	renderer.setAnimationLoop(null)
	system.group.visible = false
	const arm = body.arms[O.side]
	O.pose?.(arm)
	body.object.updateMatrixWorld(true)
	const c = arm.writeCapsules(new Float32Array(arm.count * 8))
	const group = new T.Group()
	const material = new T.MeshStandardMaterial({ color: 0xff7722, transparent: true, opacity: 0.45, depthTest: false })
	const [a, b, p, q] = Array.from({ length: 4 }, () => new T.Vector3())
	for (let o = 0; o < c.length; o += 8) {
		a.fromArray(c, o)
		b.fromArray(c, o + 4)
		const cone = new T.Mesh(new T.CylinderGeometry(c[o + 7], c[o + 3], a.distanceTo(b), 14, 1, true), material)
		cone.position.addVectors(a, b).multiplyScalar(0.5)
		cone.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.subVectors(b, a).normalize())
		group.add(cone)
		for (const [end, r] of [[a, c[o + 3]], [b, c[o + 7]]]) {
			const ball = new T.Mesh(new T.SphereGeometry(r, 14, 10), material)
			ball.position.copy(end)
			group.add(ball)
		}
	}
	scene.add(group)
	// Distance of every skin vertex of this hand and arm from the nearest capsule: below 0 = inside
	const owner = new Set(arm.joints.map((j) => j.bone))
	const gaps = new Map()
	for (const part of body.parts) {
		const { geometry } = part
		const { skinIndex, skinWeight } = geometry.attributes
		for (const i of new Set(geometry.index.array.slice(0, 3 * geometry.userData.bare))) {
			let best = 0
			for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k
			let bone = part.skeleton.bones[skinIndex.getComponent(i, best)]
			while (bone.isBone && !owner.has(bone)) bone = bone.parent
			if (!bone.isBone) continue
			part.getVertexPosition(i, p).applyMatrix4(part.matrixWorld)
			let least = Infinity
			for (let o = 0; o < c.length; o += 8) {
				a.fromArray(c, o)
				b.fromArray(c, o + 4).sub(a)
				q.subVectors(p, a)
				const t = Math.min(1, Math.max(0, q.dot(b) / b.lengthSq()))
				least = Math.min(least, q.addScaledVector(b, -t).length() - (c[o + 3] + (c[o + 7] - c[o + 3]) * t))
			}
			if (!gaps.has(bone.name)) gaps.set(bone.name, [])
			gaps.get(bone.name).push(least)
		}
	}
	const rows = [...gaps].map(([name, list]) => {
		list.sort((x, y) => Math.abs(x) - Math.abs(y))
		const middle = Math.abs(list[list.length >> 1])
		return `${name.padEnd(14)} ${String(list.length).padStart(4)} vertices, median ${middle.toFixed(2)}, 90% within ${Math.abs(list[Math.floor(list.length * 0.9)]).toFixed(2)}, out to ${Math.max(...list).toFixed(2)}`
	})
	const radii = Array.from({ length: arm.count }, (_, i) => `${c[i * 8 + 3].toFixed(2)}-${c[i * 8 + 7].toFixed(2)}`).join(" ")

	const sheet = document.createElement("canvas")
	sheet.width = O.w * O.views.length
	sheet.height = O.h
	sheet.style.cssText = "position:fixed;left:0;top:0;z-index:99"
	const g = sheet.getContext("2d")
	renderer.setPixelRatio(1)
	renderer.setSize(O.w, O.h, false)
	const at = O.at ? new T.Vector3(...O.at) : arm.fingers[2][0].place.clone()
	O.views.forEach(([azimuth, elevation, zoom], i) => {
		const [az, e] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180]
		camera.position.set(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)).multiplyScalar(118).add(at)
		camera.lookAt(at)
		camera.aspect = O.w / O.h
		camera.zoom = zoom
		camera.updateProjectionMatrix()
		renderer.shadowMap.needsUpdate = true
		renderer.render(scene, camera)
		g.drawImage(renderer.domElement, i * O.w, 0)
	})
	document.body.append(sheet)
	return [`${arm.count} capsules, ${arm.flat} of them palm and fingers`, "radii " + radii, ...rows].join("\n")
})()
