// Test bench for plan 4: how hair is drawn. Evaluated in hair.html by look.sh; nothing imports it. Options are in README.md.
;(async () => {
	const O = Object.assign(
		{
			draw: "cards",
			light: "old",
			factor: 3,
			tolerance: 6,
			strands: 30000,
			width: 0.02,
			lamp: "page",
			through: 1,
			sheen: 0.8,
			target: [0, 2, -2],
			from: [40, 6, 80],
			zoom: 1.35,
			dpr: 2,
			time: 0,
		},
		window.__opt
	)
	const { renderer, scene, camera, controls, system } = window.__hair
	const THREE = await import("/src/three.module.js")
	const { buildCards } = await import("/src/hair/cards.js")
	const said = {}
	renderer.setAnimationLoop(null)
	const clock = (name, run) => {
		const start = performance.now()
		const out = run()
		said[name] = Math.round(performance.now() - start) + " ms"
		return out
	}

	// ---- 1. smooth curves: more points between those of a finished guide (DESIGN 15.1) ----

	/** The same block with `factor` times as many points: a Catmull-Rom curve for places, straight lines for everything else. */
	function refine(block, factor) {
		const { count, samples } = block
		const many = (samples - 1) * factor + 1
		const out = { ...block, samples: many }
		for (const [name, size] of [
			["position", 3],
			["normal", 3],
			["facing", 3],
			["open", 1],
			["seen", 4],
			["bind", 1],
		]) {
			const a = block[name]
			if (!a) continue
			const b = (out[name] = new Float32Array(count * many * size))
			for (let g = 0, o = 0; g < count; g++)
				for (let j = 0; j < many; j++)
					for (let c = 0; c < size; c++, o++) {
						const i = Math.min(Math.floor(j / factor), samples - 2)
						const t = j / factor - i
						const at = (k) => a[(g * samples + Math.min(Math.max(k, 0), samples - 1)) * size + c]
						const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
						b[o] = name === "position" ? p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0))) : p1 + (p2 - p1) * t
					}
		}
		return out
	}

	// ---- 2. from which directions light reaches a point (DESIGN 15.3) ----

	/**
	 * Gives every block `seen`, 4 numbers per point: light from the unit direction l gets there with the share w + dot(xyz, l). Looks through a
	 * coarse grid of the hair and through head and body in 14 directions, and keeps the average and the slope of what it finds.
	 */
	function see(blocks, field) {
		const CELL = 1.2
		const low = [Infinity, Infinity, Infinity]
		const high = [-Infinity, -Infinity, -Infinity]
		for (const { position } of blocks)
			for (let o = 0; o < position.length; o++) {
				low[o % 3] = Math.min(low[o % 3], position[o])
				high[o % 3] = Math.max(high[o % 3], position[o])
			}
		const [nx, ny, nz] = low.map((v, c) => Math.ceil((high[c] - v) / CELL) + 2)
		const grid = new Float32Array(nx * ny * nz)
		for (const { layer, samples, position } of blocks)
			for (let o = 0; o < position.length; o += 3) {
				if ((o / 3) % samples === 0) continue
				const l = Math.hypot(position[o] - position[o - 3], position[o + 1] - position[o - 2], position[o + 2] - position[o - 1])
				const cell = Math.round((position[o] - low[0]) / CELL) + nx * (Math.round((position[o + 1] - low[1]) / CELL) + ny * Math.round((position[o + 2] - low[2]) / CELL))
				grid[cell] += (layer.width * l) / CELL ** 3
			}
		// Head and body fill their cells for good, 0.6 cm below the surface: asking for them along every ray took five times as long.
		for (let i = 0, m = 0; m < nz; m++)
			for (let j = 0; j < ny; j++) for (let k = 0; k < nx; k++, i++) if (field.body(low[0] + k * CELL, low[1] + j * CELL, low[2] + m * CELL) < -0.6) grid[i] = 1e3
		const s = 1 / Math.sqrt(3)
		const ways = []
		for (const v of [1, -1]) ways.push([v, 0, 0], [0, v, 0], [0, 0, v])
		for (let k = 0; k < 8; k++) ways.push([k & 1 ? s : -s, k & 2 ? s : -s, k & 4 ? s : -s])
		for (const block of blocks) {
			const { position } = block
			const seen = (block.seen = new Float32Array((position.length / 3) * 4))
			for (let o = 0, k = 0; o < position.length; o += 3, k += 4) {
				for (const [x, y, z] of ways) {
					let hair = 0
					for (let step = 0; step < 6; step++) {
						const far = CELL * (1.3 + step * (1 + step * 0.25))
						const [px, py, pz] = [position[o] + x * far, position[o + 1] + y * far, position[o + 2] + z * far]
						const [i, j, m] = [Math.round((px - low[0]) / CELL), Math.round((py - low[1]) / CELL), Math.round((pz - low[2]) / CELL)]
						if (i >= 0 && j >= 0 && m >= 0 && i < nx && j < ny && m < nz) hair += grid[i + nx * (j + ny * m)] * (1 + step * 0.4)
					}
					const share = Math.exp(-0.3 * hair)
					seen[k] += (share * x * 3) / ways.length
					seen[k + 1] += (share * y * 3) / ways.length
					seen[k + 2] += (share * z * 3) / ways.length
					seen[k + 3] += share / ways.length
				}
			}
		}
	}

	// ---- 3. light reflected off a strand, through it, and off its back (DESIGN 15.2) ----

	const LOBES = /* glsl */ `
		varying vec4 vSeen;
		float bell(const in float width, const in float x) { return exp(-0.5 * x * x / (width * width)) / (2.5066 * width); }
		float fresnel(const in float c) { return 0.0466 + 0.9534 * pow(1.0 - c, 5.0); }

		// The three ways of light through a hair: x = reflected (R), y = straight through (TT), z = off its back wall (TRT). The colours
		// that the last two take on are in tt and trt. After Marschner 2003, in the cheap form of Karis 2016.
		vec3 lobes(const in vec3 T, const in vec3 L, const in vec3 V, const in vec3 color, const in float shift, out vec3 tt, out vec3 trt) {
			float sl = dot(T, L);
			float sv = dot(T, V);
			float cd = cos(0.5 * abs(asin(clamp(sv, -1.0, 1.0)) - asin(clamp(sl, -1.0, 1.0))));
			vec3 lp = L - sl * T;
			vec3 vp = V - sv * T;
			float cp = dot(lp, vp) * inversesqrt(dot(lp, lp) * dot(vp, vp) + 1e-4);
			float ch = sqrt(saturate(0.5 + 0.5 * cp));
			float sum = sl + sv + shift;
			float a = 1.0 / (1.19 / cd + 0.36 * cd);
			float h = ch * (1.0 + a * (0.6 - 0.8 * cp));
			float r = bell(0.12, sum + 0.07 * ch) * 0.25 * ch * fresnel(sqrt(saturate(0.5 + 0.5 * dot(V, L))));
			float f = fresnel(cd * sqrt(saturate(1.0 - h * h)));
			tt = pow(color, vec3(0.5 * sqrt(max(0.0, 1.0 - h * h * a * a)) / cd));
			float through = bell(0.12, sum - 0.035) * exp(-3.65 * cp - 3.98) * (1.0 - f) * (1.0 - f);
			f = fresnel(cd * 0.5);
			trt = pow(color, vec3(0.8 / cd));
			return vec3(r, through, bell(0.2, sum - 0.14) * exp(17.0 * cp - 16.78) * (1.0 - f) * (1.0 - f) * f);
		}
	`
	const DIRECT = /* glsl */ `
		float reaches = saturate(vSeen.w + dot(vSeen.xyz, directLight.direction)) * mix(0.5, 1.0, smoothstep(0.0, 0.35, vAlong)); // roots sit in each other's shade
		vec3 tt, trt;
		vec3 share = lobes(material.strand, directLight.direction, geometryViewDir, clamp(material.color, 0.001, 0.99), -material.shift, tt, trt);
		float wrapped = saturate((dot(geometryNormal, directLight.direction) + 0.3) / 1.3);
		reflectedLight.directDiffuse += directLight.color * wrapped * reaches * BRDF_Lambert(material.color);
		reflectedLight.directSpecular += directLight.color * reaches * shine * (share.x * wrapped * SHEEN + share.y * tt * THROUGH + share.z * trt * wrapped * 4.0);
	`

	function relight(material) {
		material.vertexShader = material.vertexShader
			.replace("attribute vec3 shade;", "attribute vec3 shade;\nattribute vec4 seen;\nvarying vec4 vSeen;")
			.replace("vShade = shade;", "vShade = shade;\n\t\tvSeen = vec4(normalMatrix * turned(turn, seen.xyz), seen.w);")
		const [head, rest] = material.fragmentShader.split("void RE_Direct_Hair(")
		const open = rest.indexOf("{") + 1
		const close = rest.indexOf("void RE_IndirectDiffuse_Hair")
		material.fragmentShader = (head + LOBES + "void RE_Direct_Hair(" + rest.slice(0, open) + DIRECT + "}\n" + rest.slice(close))
			// Ambient light comes from where the surface looks to, not from all around: the head is always in the way on one side
			.replace(
				"BRDF_Lambert(material.color) * material.open;",
				"BRDF_Lambert(material.color) * (0.12 + 0.88 * saturate(vSeen.w + dot(vSeen.xyz, geometryNormal))) * mix(0.5, 1.0, smoothstep(0.0, 0.35, vAlong));"
			)
			.replaceAll("THROUGH", O.through.toFixed(2))
			.replaceAll("SHEEN", O.sheen.toFixed(2))
		material.needsUpdate = true
	}

	// ---- 4. thin strands: every card cut lengthwise (DESIGN 15.4) ----

	/** Cuts cards that have a row at every sample into strands, more of them out of wider cards. All attributes stay as they are in cards.js. */
	function split(cards, total, half) {
		const names = Object.keys(cards.attributes)
		const from = Object.fromEntries(names.map((n) => [n, cards.attributes[n]]))
		const { position: P, uv: U } = from
		const rows = cards.userData.triangles / 2 + cards.userData.cards
		const list = []
		let area = 0
		for (let start = 0, k = 1; k <= rows; k++) {
			if (k < rows && U.array[k * 4] > U.array[k * 4 - 4]) continue
			const m = (start + ((k - start) >> 1)) * 6
			const wide = Math.hypot(P.array[m] - P.array[m + 3], P.array[m + 1] - P.array[m + 4], P.array[m + 2] - P.array[m + 5])
			list.push([start, k - start, wide])
			area += wide
			start = k
		}
		let seed = 1
		const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
		const plan = list.map(([start, count, wide]) => [start, count, Math.max(1, Math.round((total * wide) / area))])
		const vertices = plan.reduce((sum, [, count, n]) => sum + count * n * 2, 0)
		const strands = plan.reduce((sum, [, , n]) => sum + n, 0)
		const to = Object.fromEntries(names.map((n) => [n, new Float32Array(vertices * from[n].itemSize)]))
		const index = new Uint32Array((vertices - strands * 2) * 3)
		let v = 0
		let corner = 0
		for (const [start, count, n] of plan)
			for (let s = 0; s < n; s++) {
				const [root, drift, deep, light, phase] = [random(), (random() - 0.5) * 0.35, (random() - 0.5) * 0.35, 0.75 + 0.5 * random(), random() * 6.3]
				for (let j = 0; j < count; j++) {
					const a = (start + j) * 2
					const u = j / (count - 1)
					const t = Math.min(1, Math.max(0, root + drift * u))
					const across = [0, 1, 2].map((c) => P.array[a * 3 + 3 + c] - P.array[a * 3 + c])
					const wide = Math.hypot(...across) || 1
					for (let edge = -1; edge < 2; edge += 2, v++) {
						for (const name of names) {
							const { array, itemSize } = from[name]
							for (let c = 0; c < itemSize; c++) to[name][v * itemSize + c] = array[a * itemSize + c] * (1 - t) + array[(a + 1) * itemSize + c] * t
						}
						for (let c = 0; c < 3; c++) {
							to.position[v * 3 + c] += from.normal.array[a * 3 + c] * deep + (across[c] / wide) * (0.04 * Math.sin(phase + u * 9) * u + edge * half * (1 - 0.6 * u * u))
							to.normal[v * 3 + c] += (across[c] / wide) * edge * 0.35
						}
						to.shade[v * 3 + 1] *= light
						to.uv1[v * 2] = to.uv1[v * 2 + 1] = 0.5
					}
					if (j < count - 1) for (const k of [0, 1, 2, 2, 1, 3]) index[corner++] = v - 2 + k
				}
			}
		const geometry = new THREE.BufferGeometry()
		for (const n of names) geometry.setAttribute(n, new THREE.BufferAttribute(to[n], from[n].itemSize))
		geometry.setIndex(new THREE.BufferAttribute(index, 1))
		geometry.boundingSphere = cards.boundingSphere.clone()
		said.strands = strands
		said.strandTriangles = index.length / 3
		return geometry
	}

	/** Opaque hair of average brightness instead of the atlas. 33 of 255, because the shader wants 1 / 3 of 0.39 from a map without a colour space. */
	function plain(material) {
		const dot = (...rgba) => Object.assign(new THREE.DataTexture(new Uint8Array(rgba), 1, 1), { needsUpdate: true, channel: 1 }) // the shader reads uv1
		material.map = material.uniforms.map.value = dot(33, 33, 33, 255)
		material.uniforms.normalMap.value = dot(128, 128, 255, 255)
		material.uniforms.bumps.value = 0
		if (!O.opaque) return
		material.alphaTest = 0
		material.alphaToCoverage = false
		material.needsUpdate = true
	}

	// ---- what the options ask for ----

	const { hairMaterial, field } = system
	if (O.count) {
		const { STYLES } = await import("/src/hair/styles.js")
		const spare = new THREE.BufferGeometry()
		return Object.keys(STYLES)
			.map((style) => {
				const { triangles } = system.generateHair({ style }, { drape: false })
				const start = performance.now()
				see(system.blocks, field)
				const seeing = performance.now() - start
				const fine = system.blocks.map((b) => (b.samples > 4 ? refine(b, O.factor) : b))
				const refining = performance.now() - start - seeing
				return [
					style,
					triangles,
					...O.count.map((tolerance) => buildCards(fine, { tolerance, spacing: 2.2 }, spare).userData.triangles),
					`see ${seeing.toFixed(0)} refine ${refining.toFixed(0)} ms`,
				].join("  ")
			})
			.join("\n")
	}
	const { blocks } = system
	const mesh = system.textured.levels[0].object
	said.trianglesNow = system.stats.triangles
	if (O.light === "new") clock("see", () => see(blocks, field))
	const smooth = O.draw === "cards" ? blocks : clock("refine", () => blocks.map((b) => (b.samples > 4 ? refine(b, O.factor) : b)))
	const detail = O.draw === "strands" ? { tolerance: 0, spacing: 0 } : { tolerance: O.tolerance, spacing: 2.2 }
	let cards = clock("cards", () => buildCards(smooth, detail, new THREE.BufferGeometry()))
	if (O.light === "new") {
		// buildCards() does not know `seen` yet: find the sample of every row again by its place
		const { core } = cards.attributes
		const seen = new Float32Array(core.count * 4)
		const places = new Map()
		const name = (a, o) => a[o].toFixed(4) + a[o + 1].toFixed(4) + a[o + 2].toFixed(4)
		for (const { position, seen: s } of smooth) for (let o = 0; o < position.length; o += 3) places.set(name(position, o), s.subarray((o / 3) * 4, (o / 3) * 4 + 4))
		for (let i = 0; i < core.count; i++) seen.set(places.get(name(core.array, i * 3)) ?? [0, 0, 0, 1], i * 4)
		cards.setAttribute("seen", new THREE.BufferAttribute(seen, 4))
		relight(hairMaterial)
	}
	said.triangles = cards.userData.triangles
	if (O.draw === "strands") {
		cards = clock("split", () => split(cards, O.strands, O.width / 2))
		plain(hairMaterial)
	}
	mesh.geometry = cards
	system.setDetail(0)
	if (O.lamp !== "page")
		scene.traverse((o) => {
			if (!o.isLight) return
			const behind = o.position.z < -30
			o.intensity = behind ? 6 : 0.15
			if (behind && O.lamp === "low") o.position.y = 2 // as high as the camera
		})
	if (O.tone) renderer.toneMapping = THREE[O.tone]

	controls.minDistance = 5
	controls.target.set(...O.target)
	camera.position.set(...O.from)
	camera.zoom = O.zoom
	renderer.setPixelRatio(O.dpr)
	renderer.setSize(innerWidth, innerHeight, false)
	camera.aspect = innerWidth / innerHeight
	camera.updateProjectionMatrix()
	controls.update()
	renderer.shadowMap.needsUpdate = true
	renderer.render(scene, camera)
	const gl = renderer.getContext()
	const times = []
	for (let i = 0; i < O.time; i++) {
		const start = performance.now()
		renderer.render(scene, camera)
		gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)) // waits for the GPU
		times.push(performance.now() - start)
	}
	if (O.time) said.frame = times.sort((a, b) => a - b)[times.length >> 1].toFixed(1) + " ms"
	return JSON.stringify(said)
})()
