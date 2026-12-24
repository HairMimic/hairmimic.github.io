// Thin strands in place of cards, for the gate of DESIGN 15.4. Evaluated in hair.html by strands.py; src/hair does not know of it.
//
// window.__opt: style, ways ({ name: {...} }, see way()), ratios, rounds and frames (for the times; rounds 0 = only pictures), views (as in close.js, for pictures), w, h, ratio,
// lamp, flat (changes to the style), shadows (true = draw the shadow map in every frame, as while hair moves), pose (seconds of a nod with physics before drawing).
;(async () => {
	const { renderer, scene, camera, controls, system, body, generateHair, state } = window.__hair
	const THREE = await import("/src/three.module.js")
	const { buildCards } = await import("/src/hair/cards.js")
	const { TILES } = await import("/src/hair/atlas.js")
	const O = Object.assign({ style: "long-waves", ratios: [2, 1], rounds: 3, frames: 20, views: [], w: 700, h: 700, lamp: "page" }, window.__opt)
	renderer.setAnimationLoop(null)
	state.hand = "none"
	generateHair({ style: O.style, ...O.flat })
	system.setMode("textured")
	system.setDetail(0)
	body.pose({})
	if (O.lamp !== "page")
		scene.traverse((o) => {
			if (!o.isLight) return
			const behind = o.position.z < -30
			o.intensity = behind ? 6 : 0.15
			if (behind) o.position.set(-22, O.lamp === "low" ? 2 : 42, -70)
		})
	const { hairMaterial, textured, blocks } = system
	const mesh = textured.levels[0].object
	const cards = mesh.geometry

	// How much of its width a tile covers with hair, from RECIPES in atlas.js: count x width / width of the tile, 1.5 = opaque
	const COVER = { dense: 1, lock: 0.98, streaks: 0.7, wedge: 0.56, split: 0.43, wavy: 0.26, strands: 0.17, loose: 0.1, single: 0.06 }
	const tileAt = (u, v) => Object.keys(TILES).find((name) => {
		const [x, y, w, h] = TILES[name]
		return u * 2048 > x - 0.1 && u * 2048 < x + w + 0.1 && (1 - v) * 1024 > y - 0.1 && (1 - v) * 1024 < y + h + 0.1
	})

	/** All cards of a geometry: [first row, rows, width in the middle, tile, openness on average], the most open first. */
	function list(geometry) {
		const { position: P, uv: U, uv1: A, shade: S } = geometry.attributes
		const rows = geometry.userData.triangles / 2 + geometry.userData.cards
		const all = []
		for (let start = 0, k = 1; k <= rows; k++) {
			if (k < rows && U.array[k * 4] > U.array[k * 4 - 4]) continue
			const m = (start + ((k - start) >> 1)) * 6
			let open = 0
			for (let r = start; r < k; r++) open += S.array[r * 6]
			all.push({ start, count: k - start, wide: Math.hypot(P.array[m] - P.array[m + 3], P.array[m + 1] - P.array[m + 4], P.array[m + 2] - P.array[m + 5]), tile: tileAt(A.array[start * 4], A.array[start * 4 + 1]), open: open / (k - start) })
			start = k
		}
		return all.sort((a, b) => b.open - a.open)
	}

	/** The same cards, but the most open ones are drawn first: they hide the others, which then need no light. */
	function sorted(geometry) {
		const index = []
		for (const { start, count } of list(geometry)) for (let j = 0; j < count - 1; j++) index.push(...[0, 1, 2, 2, 1, 3].map((k) => (start + j) * 2 + k))
		const copy = geometry.clone()
		copy.setIndex(index)
		copy.setDrawRange(0, Infinity)
		copy.userData = geometry.userData
		return copy
	}

	/**
	 * Cuts cards lengthwise into `total` strands. Every row becomes two vertices in the same place, which the vertex shader pulls apart to the sides, seen from the camera.
	 * Small numbers where they do: 48 bytes per vertex. Strands of deep cards are left out below the openness `deep`.
	 */
	function split(geometry, { total, deep = 0, order = true }) {
		const { position: P, normal: N, strand: T, shade: S, seen: L, bind: B, uv: U } = geometry.attributes
		let plan = list(geometry).filter(({ tile, open }) => COVER[tile] && open >= deep)
		if (!order) plan.sort((a, b) => a.start - b.start)
		const area = plan.reduce((sum, c) => sum + c.wide * COVER[c.tile] * (0.35 + 0.65 * c.open), 0)
		plan = plan.map((c) => ({ ...c, n: Math.max(1, Math.round((total * c.wide * COVER[c.tile] * (0.35 + 0.65 * c.open)) / area)) }))
		const strands = plan.reduce((sum, c) => sum + c.n, 0)
		const vertices = plan.reduce((sum, c) => sum + c.n * c.count * 2, 0)
		const out = {
			position: new THREE.BufferAttribute(new Float32Array(vertices * 3), 3),
			normal: new THREE.BufferAttribute(new Int8Array(vertices * 4), 4, true),
			strand: new THREE.BufferAttribute(new Int8Array(vertices * 4), 4, true),
			seen: new THREE.BufferAttribute(new Int8Array(vertices * 4), 4, true),
			shade: new THREE.BufferAttribute(new Float32Array(vertices * 3), 3),
			bind: new THREE.BufferAttribute(new Float32Array(vertices * 2), 2),
			uv: new THREE.BufferAttribute(new Uint16Array(vertices * 2), 2, true),
			uv1: new THREE.BufferAttribute(new Uint8Array(vertices * 4), 4, true), // brightness of the strand / 2, its phase
		}
		const index = new Uint32Array((vertices - strands * 2) * 3)
		let seed = 1
		const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
		let v = 0
		let corner = 0
		const byte = (x) => Math.max(-127, Math.min(127, Math.round(x * 127)))
		for (const { start, count, n } of plan)
			for (let s = 0; s < n; s++) {
				const [root, drift, lift, light, phase, end] = [random(), (random() - 0.5) * 0.35, (random() - 0.5) * 0.3, random(), random(), 0.8 + 0.2 * random()]
				for (let j = 0; j < count; j++) {
					const a = (start + j) * 2
					const u = U.array[a * 2]
					const t = Math.min(1, Math.max(0, root + drift * u + 0.05 * u * Math.sin(phase * 6.3 + u * 11)))
					const mix = (from, size, c) => from.array[a * size + c] * (1 - t) + from.array[(a + 1) * size + c] * t
					// The last row is pulled back, so that strands do not all end in one line
					const back = j === count - 1 ? 1 - end : 0
					for (let edge = 0; edge < 2; edge++, v++) {
						for (let c = 0; c < 3; c++) {
							const here = mix(P, 3, c) + N.array[a * 3 + c] * lift
							out.position.array[v * 3 + c] = back ? here + (out.position.array[(v - 2) * 3 + c] - here) * back : here
							out.normal.array[v * 4 + c] = byte(N.array[a * 3 + c] * 0.9 + (P.array[a * 3 + 3 + c] - P.array[a * 3 + c]) * (t - 0.5) * 0.4)
							out.strand.array[v * 4 + c] = byte(mix(T, 3, c))
							out.shade.array[v * 3 + c] = mix(S, 3, c)
						}
						for (let c = 0; c < 4; c++) out.seen.array[v * 4 + c] = byte(mix(L, 4, c))
						out.bind.array[v * 2] = B.array[a * 2]
						out.bind.array[v * 2 + 1] = B.array[a * 2 + 1]
						out.uv.array[v * 2] = u * 65535
						out.uv.array[v * 2 + 1] = edge * 65535
						out.uv1.array[v * 4] = (0.55 + 0.9 * light * light) * 127
						out.uv1.array[v * 4 + 1] = phase * 255
					}
					if (j < count - 1) for (const k of [0, 1, 2, 2, 1, 3]) index[corner++] = v - 2 + k
				}
			}
		const thin = new THREE.BufferGeometry()
		for (const name in out) thin.setAttribute(name, out[name])
		thin.setIndex(new THREE.BufferAttribute(index, 1))
		thin.boundingSphere = geometry.boundingSphere.clone()
		thin.userData = { strands, triangles: index.length / 3 }
		return thin
	}

	const { vertexShader, fragmentShader, uniforms } = hairMaterial
	const WIDEN = /* glsl */ `#include <project_vertex>
		vec3 away = normalize(cross(vStrand, mvPosition.xyz));
		// Never thinner than most of a pixel, or strands flicker; towards the tip they get thinner
		float half_ = max(thick * (1.0 - 0.5 * uv.x * uv.x), 0.35 * -mvPosition.z * pixel);
		mvPosition.xyz += away * (uv.y * 2.0 - 1.0) * half_;
		gl_Position = projectionMatrix * mvPosition;`

	/** The hair shader for strands, light worked out per vertex or per pixel. */
	function material({ width = 0.025, per = "vertex", blend = false }) {
		const own = { thick: { value: width / 2 }, pixel: { value: 0.0002 } }
		const strandy = vertexShader.replace("void main() {", "attribute vec2 uv1;\nuniform float thick;\nuniform float pixel;\nvoid main() {").replace("#include <project_vertex>", WIDEN)
		const share = { uniforms: { ...uniforms, ...own }, lights: true, side: THREE.DoubleSide, defines: { LINES: 1, core: "position" } }
		if (blend) Object.assign(share, { blending: hairMaterial.blending, blendSrc: hairMaterial.blendSrc, blendDst: hairMaterial.blendDst, blendEquationAlpha: hairMaterial.blendEquationAlpha, alphaToCoverage: true })
		else share.blending = THREE.NoBlending
		// Per pixel: the shader of the cards, without its atlas
		const plain = fragmentShader
			.replace(/vec4 texel = [\s\S]*?#include <alphatest_fragment>/, "vec4 diffuseColor = vec4(1.0);")
			.replace(/float brightness = .*/, "float brightness = vAtlasUv.x * 2.0;")
			.replace(/vec2 bump = [\s\S]*?bump\.y\);/, "")
		if (per === "pixel") return new THREE.ShaderMaterial({ ...share, vertexShader: strandy, fragmentShader: plain })
		const lobes = plain.slice(plain.indexOf("struct HairMaterial"), plain.indexOf("void RE_Direct_Hair"))
		const before = `uniform vec3 rootColor; uniform vec3 tipColor; uniform float shine; varying vec3 vColor;
			#include <packing>
			#include <lights_pars_begin>
			#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
				uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
			#endif
			${lobes}
			void main() {`
		const after = /* glsl */ `vViewPosition = -mvPosition.xyz;
			vec3 N = normalize(vNormal), T = normalize(vStrand), V = normalize(vViewPosition);
			float brightness = uv1.x * 2.0;
			vec3 color = pow(mix(rootColor, tipColor, vAlong), vec3(inversesqrt(abs(shade.y)))) * brightness;
			float shift = (brightness - 1.0) * 0.14 + (fract(shade.y * 31.0) - 0.5) * 0.06;
			float rooted = mix(0.5, 1.0, smoothstep(0.0, 0.35, vAlong));
			vec3 sheen = mix(vec3(1.0), tipColor / max(max(tipColor.r, tipColor.g), max(tipColor.b, 1e-3)), 0.6) * abs(shade.y);
			vColor = ambientLightColor * BRDF_Lambert(color) * shade.x * rooted;
			#if NUM_HEMI_LIGHTS > 0
				for (int i = 0; i < NUM_HEMI_LIGHTS; i++) vColor += getHemisphereLightIrradiance(hemisphereLights[i], N) * BRDF_Lambert(color) * shade.x * rooted;
			#endif
			#if NUM_DIR_LIGHTS > 0
				for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
					vec3 l = directionalLights[i].direction;
					vec3 light = directionalLights[i].color * saturate(vSeen.w + dot(vSeen.xyz, l));
					#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
						if (i == 0) {
							vec3 p = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;
							p.z += directionalLightShadows[0].shadowBias;
							vec2 texel = 1.5 / directionalLightShadows[0].shadowMapSize;
							float lit = 0.0;
							for (int k = 0; k < 4; k++) lit += step(p.z, unpackRGBAToDepth(texture2D(directionalShadowMap[0], p.xy + (vec2(k & 1, k >> 1) - 0.5) * texel)));
							light *= lit * 0.25;
						}
					#endif
					float wrapped = saturate((dot(N, l) + 0.3) / 1.3) * rooted;
					vec3 tt, trt;
					vec3 way = ways(T, l, V, clamp(color, 0.001, 0.99), shift, tt, trt);
					vColor += light * (wrapped * BRDF_Lambert(color * 1.6 / (1.0 + 0.6 * color)) + shine * (wrapped * (way.x * sheen + way.z * trt) + way.y * tt));
				}
			#endif`
		return new THREE.ShaderMaterial({
			...share,
			vertexShader: strandy.replace("void main() {", before).replace("vViewPosition = -mvPosition.xyz;", after),
			fragmentShader: `varying vec3 vColor;
				#include <common>
				void main() {
					gl_FragColor = vec4(vColor, 1.0);
					#include <tonemapping_fragment>
					#include <colorspace_fragment>
				}`,
		})
	}

	/** draw: none, cards, sorted (cards, the outermost first), strands. under: what stays below the strands, cards of a level of detail (0 to 2) or null. */
	function way({ draw = "strands", rows = { error: 0.06, tolerance: 25, spacing: 4.5 }, under = null, ...more }) {
		if (draw === "none") return { parts: [], said: {} }
		if (draw === "cards" || draw === "sorted") {
			const geometry = draw === "cards" ? cards : sorted(cards)
			const own = Object.assign(hairMaterial.clone(), { map: hairMaterial.map }) // three declares uv1 because of it
			for (const key in uniforms) own.uniforms[key] = uniforms[key]
			if (more.blend === false) own.blending = THREE.NoBlending
			if (more.coverage === false) own.alphaToCoverage = false
			if (more.shadow === false) own.fragmentShader = own.fragmentShader.replace("#include <lights_fragment_begin>", THREE.ShaderChunk.lights_fragment_begin.replaceAll("NUM_DIR_LIGHT_SHADOWS", "0"))
			return { parts: [[geometry, own]], said: { triangles: cards.userData.triangles } }
		}
		// library: "both", "geometry" or "material" = what src/hair/hairs.js makes in place of what this file makes
		if (more.library) {
			system.setStrands(more.total ?? 30000)
			system.hairs.grow(-Infinity)
			system.hairs.show(false)
		}
		const start = performance.now()
		const thin = more.library && more.library !== "material" ? system.hairs.mesh.geometry : split(rows ? buildCards(blocks, rows, new THREE.BufferGeometry()) : cards, more)
		const parts = [[thin, more.library && more.library !== "geometry" ? system.hairs.mesh.material : material(more)]]
		if (under !== null) {
			// The cards themselves, a little farther from the camera, so that strands lie on them
			const below = Object.assign(hairMaterial.clone(), { map: hairMaterial.map })
			for (const key in uniforms) below.uniforms[key] = uniforms[key]
			below.vertexShader = vertexShader.replace("#include <project_vertex>", `#include <project_vertex>\nmvPosition.xyz *= 1.0 + ${(more.behind ?? 0.25).toFixed(3)} / -mvPosition.z;\ngl_Position = projectionMatrix * mvPosition;`)
			parts.push([textured.levels[under].object.geometry, below])
		}
		return { parts, said: { strands: thin.userData.strands ?? thin.userData.hairs, triangles: thin.index.count / 3, build: Math.round(performance.now() - start) + " ms" } }
	}

	const ways = Object.fromEntries(Object.entries(O.ways).map(([name, options]) => [name, way(options)]))
	const holder = new THREE.Group()
	textured.parent.add(holder)
	const meshes = Object.fromEntries(
		Object.entries(ways).map(([name, { parts }]) => {
			const group = new THREE.Group()
			for (const [geometry, material] of parts) {
				const part = new THREE.Mesh(geometry, material)
				part.receiveShadow = true
				group.add(part)
			}
			group.visible = false
			holder.add(group)
			return [name, group]
		})
	)
	// The shadow is that of the cards, always
	renderer.shadowMap.needsUpdate = true
	renderer.render(scene, camera)
	textured.visible = false
	const show = (name) => {
		for (const key in meshes) meshes[key].visible = key === name
		if (O.shadows) textured.visible = true
	}
	const pixels = (height) => {
		const size = (2 * Math.tan((camera.fov * Math.PI) / 360)) / camera.zoom / height
		for (const { parts } of Object.values(ways)) for (const [, m] of parts) if (m.uniforms.pixel) m.uniforms.pixel.value = size
	}

	const gl = renderer.getContext()
	const times = {}
	controls.minDistance = 5
	for (const ratio of O.rounds ? O.ratios : []) {
		renderer.setPixelRatio(ratio)
		renderer.setSize(1400, 1000, false)
		camera.position.set(40, 6, 80)
		camera.lookAt(0, 2, -2)
		camera.zoom = 1.35
		camera.aspect = 1.4
		camera.updateProjectionMatrix()
		pixels(1000 * ratio)
		for (let round = 0; round < O.rounds; round++)
			for (const name in ways) {
				show(name)
				for (let i = 0; i < O.frames + 3; i++) {
					if (O.shadows) renderer.shadowMap.needsUpdate = true
					const start = performance.now()
					renderer.render(scene, camera)
					gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
					if (i > 2) ((times[name] ??= {})[ratio] ??= []).push(performance.now() - start)
				}
			}
	}
	const said = Object.fromEntries(
		Object.entries(ways).map(([name, { said }]) => [
			name,
			{ ...said, ...Object.fromEntries(Object.entries(times[name] ?? {}).map(([ratio, all]) => [`x${ratio}`, +all.sort((a, b) => a - b)[all.length >> 1].toFixed(1)])) },
		])
	)

	if (!O.views.length) return { said }
	const VIEWS = { quarter: [42, 6, 46, 0, 3, -4], back: [180, 8, 46, 0, 1, -6], jaw: [32, 4, 22, 8, 1, -2], temple: [48, 12, 13, 5.5, 11.5, 2], crown: [180, 50, 22, 0, 16, -9], shoulder: [32, 14, 20, 10, -11, -3] }
	const names = Object.keys(ways)
	const sheet = document.createElement("canvas")
	sheet.width = O.w * O.views.length
	sheet.height = O.h * names.length
	const context = sheet.getContext("2d")
	renderer.setPixelRatio(1)
	renderer.setSize(O.w * 2, O.h * 2, false) // as many pixels as a screen with pixel ratio 2, then drawn half as large
	if (O.sharp) renderer.setSize(O.w, O.h, false)
	const target = new THREE.Vector3()
	names.forEach((name, row) =>
		O.views.forEach((view, column) => {
			const [azimuth, elevation, tall, x, y, z] = VIEWS[view] ?? view
			const [a, e] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180]
			target.set(x, y, z)
			camera.zoom = 1
			camera.aspect = O.w / O.h
			const far = tall / 2 / Math.tan((camera.fov * Math.PI) / 360)
			camera.position.set(x + Math.sin(a) * Math.cos(e) * far, y + Math.sin(e) * far, z + Math.cos(a) * Math.cos(e) * far)
			camera.lookAt(target)
			camera.updateProjectionMatrix()
			pixels(O.sharp ? O.h : O.h * 2)
			show(name)
			renderer.render(scene, camera)
			context.imageSmoothingQuality = "high"
			context.drawImage(renderer.domElement, column * O.w, row * O.h, O.w, O.h)
			if (!column) {
				context.font = "600 22px sans-serif"
				context.fillStyle = "#fff"
				context.fillText(name, 14, row * O.h + 30)
			}
		})
	)
	return { said, sheet: sheet.toDataURL("image/png") }
})()
