// The generator behind one function: generateHair(styleConfig).
import { BufferAttribute, BufferGeometry, DoubleSide, Group, LineBasicMaterial, LineSegments, LOD, MathUtils, Mesh, MeshStandardMaterial, Vector3 } from "three"
import { buildCards, pushable, reach, reserve, see } from "./cards.js"
import { makeAtlas } from "./atlas.js"
import { createFollow } from "./follow.js"
import { createHairs } from "./hairs.js"
import { createHeadField } from "./head.js"
import { debugColor, ease, growGuides, partingLine, turnOutward } from "./guides.js"
import { createCapMaterial, createHairDepthMaterial, createHairMaterial } from "./material.js"
import { resolveStyle } from "./styles.js"

export { loadAtlas, makeAtlas } from "./atlas.js"
export { createHeadField, loadHead } from "./head.js"
export { createPhysics, TIER_NAMES } from "./physics.js"
export { PARAMETERS, presetConfig, resolveStyle, STYLES } from "./styles.js"

export const MODES = ["curves", "solid", "textured"]

// Hero, mid and far: from which camera distance (cm) they are used and how their cards are built, see buildCards(). Fewer cards are
// made wider, so that the hair keeps its volume. `spacing` only counts for hair that is simulated.
const DETAIL = [
	{ distance: 0, error: 0.03, tolerance: 18, spacing: 2.2, keep: 1, widthScale: 1 },
	{ distance: 190, error: 0.08, tolerance: 30, spacing: 4.5, keep: 0.45, widthScale: 1.7 },
	{ distance: 340, error: 0.15, tolerance: 45, spacing: 9, keep: 0.2, widthScale: 2.8 },
]

/**
 * Creates the hair of one head. Add `group` to the scene, then call `generateHair(config)` whenever the config changes.
 * `atlas` comes from loadAtlas(); without one, a procedural atlas is drawn.
 */
export function createHairSystem(head, { atlas, field = createHeadField(head) } = {}) {
	const group = new Group()
	const textures = atlas ?? makeAtlas()
	const follow = createFollow()
	const hairMaterial = createHairMaterial(textures, follow)
	const curves = new LineSegments(new BufferGeometry(), follow.attach(new LineBasicMaterial({ vertexColors: true })))
	const geometries = DETAIL.map(() => new BufferGeometry())
	const solidMaterial = follow.attach(new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.6 }))
	const solid = createLod(geometries, solidMaterial, createHairDepthMaterial(follow))
	const textured = createLod(geometries, hairMaterial, createHairDepthMaterial(follow))
	const cap = createCap(field)
	let hairs = null // thin strands, see setStrands()
	let level = 0 // of detail
	group.add(curves, solid, textured, cap)

	const system = {
		group,
		curves,
		solid,
		textured,
		cap,
		hairMaterial,
		follow,
		field,
		physics: null, // see createPhysics()
		blocks: [],
		stats: {},

		/**
		 * Rebuilds the whole hairstyle and returns its stats. With physics, long hair first falls into place, which takes longer
		 * than everything else; switch `drape` off while somebody drags a slider.
		 */
		generateHair(styleConfig, { drape = true } = {}) {
			const start = performance.now()
			const style = resolveStyle(styleConfig)
			system.blocks = style.layers.map((layer) => growGuides(layer, field, style))
			system.physics?.arrange(style, drape)
			for (const block of system.blocks) {
				turnOutward(block, field)
				ease(block, field)
			}
			see(system.blocks, field)
			system.build()
			system.setColors(style)
			paintCap(cap, style, field)
			system.stats = {
				style: style.style,
				guides: system.blocks.reduce((sum, b) => sum + b.count, 0),
				cards: geometries[0].userData.cards,
				triangles: geometries[0].userData.triangles,
				lodTriangles: geometries.map((geometry) => geometry.userData.triangles),
				atlas: textures.source,
				ms: performance.now() - start,
			}
			return system.stats
		},

		/** Makes lines and cards from `blocks`, the guides. Physics does so again when it changes its tier. */
		build() {
			if (curves.visible) drawCurves(curves.geometry, system.blocks)
			geometries.forEach((geometry, i) => buildCards(system.blocks, DETAIL[i], geometry))
			system.physics?.start()
			hairs?.renew()
		},

		/** Shows one of MODES. */
		setMode(mode) {
			if (!MODES.includes(mode)) throw new Error(`Unknown mode "${mode}". Use one of: ${MODES.join(", ")}`)
			curves.visible = mode === "curves"
			solid.visible = mode === "solid"
			textured.visible = cap.visible = mode === "textured"
			if (curves.visible) drawCurves(curves.geometry, system.blocks) // build() leaves them out while nobody sees them
			hairs?.show(textured.visible && !level)
		},

		/** Fixes the level of detail (0 = hero, 1 = mid, 2 = far); without a number, distance decides again. */
		setDetail(fixed) {
			level = fixed ?? 0
			for (const lod of [solid, textured]) {
				lod.autoUpdate = fixed === undefined
				lod.levels.forEach(({ object }, i) => (object.visible = i === level))
			}
			hairs?.show(textured.visible && !level)
		},

		/**
		 * Thin strands in close-ups, `count` on the whole head, lying on the cards; 0 = none, as at the beginning. They come up as the camera gets closer than 190 cm, all of them
		 * at 110. Not for weak hardware: with physics in a lower tier than "high" only cards are drawn.
		 */
		setStrands(count) {
			if (!hairs) {
				if (!count) return
				hairs = system.hairs = createHairs(system, DETAIL[1].distance)
				group.add(hairs.mesh)
				hairs.show(textured.visible && !level)
			}
			hairs.setTotal(count)
		},

		/** Colours are uniforms: no rebuild needed. */
		setColors({ rootColor, tipColor, shine }) {
			hairMaterial.uniforms.rootColor.value.set(rootColor)
			hairMaterial.uniforms.tipColor.value.set(tipColor)
			hairMaterial.uniforms.shine.value = shine
			cap.material.color.set(rootColor)
		},

		/** Frees everything the system created. An atlas that was passed in stays yours. */
		dispose() {
			if (!atlas) for (const texture of [textures.map, textures.normalMap]) texture.dispose()
			system.physics?.dispose()
			hairs?.dispose()
			follow.dispose()
			group.traverse(({ geometry, material, customDepthMaterial }) => {
				geometry?.dispose()
				material?.dispose()
				customDepthMaterial?.dispose()
			})
		},
	}
	system.setMode("textured")
	return system
}

/** One mesh per level of detail; three.js shows the one that fits the camera distance. */
function createLod(geometries, material, depthMaterial) {
	const lod = new LOD()
	geometries.forEach((geometry, i) => {
		const mesh = new Mesh(geometry, material)
		mesh.castShadow = mesh.receiveShadow = true
		mesh.customDepthMaterial = depthMaterial
		lod.addLevel(mesh, DETAIL[i].distance)
	})
	return lod
}

function drawCurves(geometry, blocks) {
	let points = 0
	let segments = 0
	for (const { count, samples } of blocks) {
		points += count * samples
		segments += count * (samples - 1)
	}
	reserve(geometry, { position: 3, color: 3, bind: 2 }, points, segments * 2)
	const position = geometry.attributes.position.array
	const colors = geometry.attributes.color.array
	const bind = geometry.attributes.bind.array
	const index = geometry.index.array
	let v = 0
	let i = 0
	for (const block of blocks) {
		position.set(block.position, v * 3)
		for (let g = 0; g < block.count; g++) {
			const color = debugColor(block, g)
			let run = 0 // cm from the root
			for (let j = 0; j < block.samples; j++, v++) {
				color.toArray(colors, v * 3)
				if (j) run += Math.hypot(position[v * 3] - position[v * 3 - 3], position[v * 3 + 1] - position[v * 3 - 2], position[v * 3 + 2] - position[v * 3 - 1])
				bind[v * 2] = block.bind ? block.bind[g * block.samples + j] : -1
				bind[v * 2 + 1] = pushable(run)
				if (!j) continue
				index[i++] = v - 1
				index[i++] = v
			}
		}
	}
	geometry.computeBoundingSphere()
	geometry.boundingSphere.radius += reach(blocks)
}

const OUTSIDE = 0.6 // cm outside the hairline up to which the scalp can be painted

/**
 * The scalp triangles, lifted off the skin. Vertex colours carry the opacity that paintCap() sets. Each triangle of the head is cut into four, or the
 * edge of the paint would show their corners.
 */
function createCap(field) {
	const { index, attributes } = field.mesh.geometry
	const position = []
	const normal = []
	const inside = []
	const height = [] // cm above the head's centre
	const sides = [] // 0 above the forehead and at the nape, 1 at the temples and around the ears
	const v = new Vector3()
	// Not v.toArray(): writing plain arrays with it slows it down for everybody, and growing hair would take half as long again
	const ask = (question, p) => (v.subVectors(p, field.center), field[question](v.x, v.y, v.z))
	const middle = (a, b) => ({ p: a.p.clone().add(b.p).multiplyScalar(0.5), n: a.n.clone().add(b.n).normalize() })
	for (let t = 0; t < index.count; t += 3) {
		const [a, b, c] = [0, 1, 2].map((k) => {
			const n = new Vector3().fromBufferAttribute(attributes.normal, index.getX(t + k))
			return { p: new Vector3().fromBufferAttribute(attributes.position, index.getX(t + k)).addScaledVector(n, 0.04), n }
		})
		const points = [a, b, c, middle(a, b), middle(b, c), middle(c, a)]
		for (const point of points) point.inside = ask("hairline", point.p)
		if (Math.max(...points.map((point) => point.inside)) < -OUTSIDE) continue
		for (const k of [0, 3, 5, 3, 1, 4, 5, 4, 2, 3, 4, 5]) {
			const { p, n } = points[k]
			position.push(p.x, p.y, p.z)
			normal.push(n.x, n.y, n.z)
			inside.push(points[k].inside)
			height.push(p.y - field.center.y)
			const azimuth = Math.abs(ask("azimuth", p))
			sides.push(MathUtils.smoothstep(azimuth, 35, 55) - MathUtils.smoothstep(azimuth, 125, 145))
		}
	}
	const geometry = new BufferGeometry()
	geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3))
	geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3))
	geometry.setAttribute("color", new BufferAttribute(new Float32Array(inside.length * 4).fill(1), 4))
	geometry.userData = { inside, height, sides }
	const cap = new Mesh(geometry, createCapMaterial())
	cap.receiveShadow = true
	return cap
}

/**
 * Fades the cap in between two distances from the hairline (cm), which may be others at the temples and ears, and with the hair where the style has a
 * `fade`. Where a parting meets the forehead hair leaves a notch: there the paint goes on beyond the hairline.
 */
function paintCap(cap, { cap: [from, to, fromSide = from, toSide = to], fade, layers }, field) {
	const { color, position } = cap.geometry.attributes
	const { inside, height, sides } = cap.geometry.userData
	const parted = layers.find(({ parting }) => parting)
	const line = parted && partingLine(parted, field)
	const place = new Vector3()
	const full = Math.max(to, toSide, 0) // from here on it covers in any case
	inside.forEach((d, i) => {
		const notch = line && d < full ? 1 - MathUtils.smoothstep(Math.abs(line.distance(place.fromBufferAttribute(position, i).sub(field.center))), 0.2, 0.9) : 0
		const start = MathUtils.lerp(MathUtils.lerp(from, fromSide, sides[i]), -OUTSIDE, notch)
		const end = MathUtils.lerp(MathUtils.lerp(to, toSide, sides[i]), 0, notch)
		const edge = (d - start) / (end - start)
		color.setW(i, fade ? Math.min(edge, (height[i] - fade[0]) / (fade[1] - fade[0])) : edge)
	})
	color.needsUpdate = true
}
