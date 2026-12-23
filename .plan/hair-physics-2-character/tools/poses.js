// A body in chosen poses (rows) and views (columns), straight from its GLB file, without hair. Evaluated in hair.html:
//
//   shot 'hair.html?ui=0&spin=0&mode=textured' out.png --size 1600x1600 --eval "window.__opt={body:'woman'}; $(sed 's/^\/\/.*//' .plan/hair-physics-2-character/tools/poses.js)"
//
// Options: body, poses (names below), views ([azimuth, elevation, zoom, height above the chest] or names), w, h.
// A pose lists bones with the direction they point in; "lift" turns clavicle and shoulder up by so many degrees.
;(async () => {
	const { renderer, scene, camera, head } = window.__hair
	const { Vector3, Quaternion, Color } = await import("/src/three.module.js")
	const { GLTFLoader } = await import("/src/jsm/loaders/GLTFLoader.js")
	const O = Object.assign({ body: "woman", poses: ["hang", "temple", "over", "chest"], views: ["front", "quarter", "side", "back"], w: 400, h: 400, zoom: 1 }, window.__opt)
	const VIEWS = { front: [0, 5], quarter: [45, 10], side: [90, 5], back: [180, 10], "back-quarter": [215, 15], above: [20, 60] }
	const POSES = {
		rest: {},
		hang: { upperarm01_L: [0.12, -1, 0.02], lowerarm01_L: [0.06, -1, 0.3], upperarm01_R: [-0.12, -1, 0.02], lowerarm01_R: [-0.06, -1, 0.3] },
		temple: { lift: 14, upperarm01_L: [0.75, 0.1, 0.6], lowerarm01_L: [-0.75, 0.65, -0.15], upperarm01_R: [-0.12, -1, 0.02], lowerarm01_R: [-0.06, -1, 0.3] },
		over: { lift: 25, upperarm01_L: [0.5, 0.8, 0.25], lowerarm01_L: [-0.9, 0.15, -0.3], upperarm01_R: [-0.12, -1, 0.02], lowerarm01_R: [-0.06, -1, 0.3] },
		chest: { lift: 0, upperarm01_L: [0.35, -0.9, 0.2], lowerarm01_L: [-0.55, 0.55, 0.6], upperarm01_R: [-0.12, -1, 0.02], lowerarm01_R: [-0.06, -1, 0.3] },
		turn: { head: 45, upperarm01_L: [0.12, -1, 0.02], lowerarm01_L: [0.06, -1, 0.3], upperarm01_R: [-0.12, -1, 0.02], lowerarm01_R: [-0.06, -1, 0.3] },
	}
	renderer.setAnimationLoop(null)
	head.visible = false
	const { scene: body } = await new GLTFLoader().loadAsync(`/model/${O.body}.glb?${Math.random()}`)
	scene.add(body)
	body.traverse((o) => {
		if (!o.isMesh) return
		o.castShadow = o.receiveShadow = true
		o.frustumCulled = false
	})
	const bone = (name) => body.getObjectByName(name)
	const middle = O.at ?? bone("neck01").position.clone().applyMatrix4(bone("neck01").parent.matrixWorld)
	body.updateMatrixWorld(true)
	middle.setFromMatrixPosition?.(bone("neck01").matrixWorld)
	body.position.set(0, -middle.y - 6, -middle.z - 6)
	const point = (name, to) => {
		const b = bone(name)
		b.parent.updateWorldMatrix(true, false)
		const from = new Vector3(...b.userData.tail).normalize()
		const turn = new Quaternion().setFromUnitVectors(from, new Vector3(...to).normalize())
		b.quaternion.copy(b.parent.getWorldQuaternion(new Quaternion()).invert().multiply(turn))
	}
	const take = (pose) => {
		body.traverse((o) => o.isBone && o.quaternion.identity())
		const Z = new Vector3(0, 0, 1)
		const Y = new Vector3(0, 1, 0)
		if (pose.lift) for (const [b, share] of [["clavicle_L", 0.6], ["shoulder01_L", 0.4]]) bone(b).quaternion.setFromAxisAngle(Z, (pose.lift * share * Math.PI) / 180)
		if (pose.head) for (const b of ["neck01", "neck02", "neck03", "head"]) bone(b).quaternion.setFromAxisAngle(Y, (pose.head * Math.PI) / 720)
		for (const [name, to] of Object.entries(pose)) if (Array.isArray(to)) point(name, to)
		body.updateMatrixWorld(true)
	}

	const sheet = document.createElement("canvas")
	sheet.width = O.w * O.views.length
	sheet.height = O.h * O.poses.length
	sheet.style.cssText = "position:fixed;left:0;top:0;z-index:99"
	const c = sheet.getContext("2d")
	c.font = "15px sans-serif"
	renderer.setPixelRatio(1)
	renderer.setSize(O.w, O.h, false)
	const key = scene.children.find((o) => o.isDirectionalLight && o.castShadow)
	Object.assign(key.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60 })
	key.shadow.camera.updateProjectionMatrix()
	O.poses.forEach((name, row) => {
		take(POSES[name])
		O.views.forEach((view, column) => {
			const [azimuth, elevation, zoom = 1, height = 0] = VIEWS[view] ?? view
			const [a, e] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180]
			camera.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(150)
			camera.position.y += height - 10
			camera.lookAt(0, height - 10, 0)
			camera.aspect = O.w / O.h
			camera.zoom = zoom * O.zoom
			camera.updateProjectionMatrix()
			renderer.shadowMap.needsUpdate = true
			renderer.render(scene, camera)
			c.drawImage(renderer.domElement, column * O.w, row * O.h)
			c.fillStyle = "#fff"
			c.fillText(`${O.body} ${name}`, column * O.w + 8, row * O.h + 18)
		})
	})
	document.body.append(sheet)
	return "ok"
})()
