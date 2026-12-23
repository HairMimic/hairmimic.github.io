// The generator behind one function: generateHair(styleConfig).
import { BufferAttribute, BufferGeometry, DoubleSide, Group, LineBasicMaterial, LineSegments, LOD, MathUtils, Mesh, MeshStandardMaterial } from "three"
import { buildCards, occlude, pushable, reach, reserve } from "./cards.js"
import { makeAtlas } from "./atlas.js"
import { createFollow } from "./follow.js"
import { createHeadField } from "./head.js"
import { debugColor, growGuides, turnOutward } from "./guides.js"
import { createCapMaterial, createHairDepthMaterial, createHairMaterial } from "./material.js"
import { resolveStyle } from "./styles.js"

export { loadAtlas, makeAtlas } from "./atlas.js"
export { createHeadField, loadHead } from "./head.js"
export { createPhysics, TIER_NAMES } from "./physics.js"
export { PARAMETERS, presetConfig, resolveStyle, STYLES } from "./styles.js"

export const MODES = ["curves", "solid", "textured"]

// Hero, mid and far: from which camera distance (cm) they are used and how their cards are built. Fewer cards are made
// wider, so that the hair keeps its volume. `spacing` only counts for hair that is simulated.
const DETAIL = [
	{ distance: 0, tolerance: 6, spacing: 2.2, keep: 1, widthScale: 1 },
	{ distance: 190, tolerance: 14, spacing: 4.5, keep: 0.45, widthScale: 1.7 },
	{ distance: 340, tolerance: 30, spacing: 9, keep: 0.2, widthScale: 2.8 },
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
			for (const block of system.blocks) turnOutward(block, field)
			system.build()
			system.setColors(style)
			paintCap(cap, style)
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

		/** Makes lines and cards from `blocks`, the guides. */
		build() {
			drawCurves(curves.geometry, system.blocks)
			occlude(system.blocks)
			geometries.forEach((geometry, i) => buildCards(system.blocks, DETAIL[i], geometry))
			system.physics?.start()
		},

		/** Shows one of MODES. */
		setMode(mode) {
			if (!MODES.includes(mode)) throw new Error(`Unknown mode "${mode}". Use one of: ${MODES.join(", ")}`)
			curves.visible = mode === "curves"
			solid.visible = mode === "solid"
			textured.visible = cap.visible = mode === "textured"
		},

		/** Fixes the level of detail (0 = hero, 1 = mid, 2 = far); without a number, distance decides again. */
		setDetail(level) {
			for (const lod of [solid, textured]) {
				lod.autoUpdate = level === undefined
				lod.levels.forEach(({ object }, i) => (object.visible = i === (level ?? 0)))
			}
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

/** The scalp triangles, lifted off the skin. Vertex colours carry the opacity that paintCap() sets. */
function createCap(field) {
	const { index, attributes } = field.mesh.geometry
	const { center } = field
	const ask = (question, i) => field[question](attributes.position.getX(i) - center.x, attributes.position.getY(i) - center.y, attributes.position.getZ(i) - center.z)
	const position = []
	const normal = []
	const inside = []
	const height = [] // cm above the head's centre
	const nape = [] // 0 at the front and sides, 1 at the back
	for (let t = 0; t < index.count; t += 3) {
		const corners = [index.getX(t), index.getX(t + 1), index.getX(t + 2)]
		const distances = corners.map((i) => ask("hairline", i))
		if (Math.max(...distances) < 0) continue
		corners.forEach((i, k) => {
			for (const axis of ["getX", "getY", "getZ"]) {
				position.push(attributes.position[axis](i) + attributes.normal[axis](i) * 0.04)
				normal.push(attributes.normal[axis](i))
			}
			inside.push(distances[k])
			height.push(attributes.position.getY(i) - center.y)
			nape.push(MathUtils.smoothstep(Math.abs(ask("azimuth", i)), 105, 140))
		})
	}
	const geometry = new BufferGeometry()
	geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3))
	geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3))
	geometry.setAttribute("color", new BufferAttribute(new Float32Array(inside.length * 4).fill(1), 4))
	geometry.userData = { inside, height, nape }
	const cap = new Mesh(geometry, createCapMaterial())
	cap.receiveShadow = true
	return cap
}

/**
 * Fades the cap in between two distances from the hairline (cm), the second of which may differ at the nape, and with the hair where
 * the style has a `fade`.
 */
function paintCap(cap, { cap: [from, to, toNape = to], fade }) {
	const { color } = cap.geometry.attributes
	const { inside, height, nape } = cap.geometry.userData
	inside.forEach((d, i) => {
		const edge = (d - from) / (MathUtils.lerp(to, toNape, nape[i]) - from)
		color.setW(i, fade ? Math.min(edge, (height[i] - fade[0]) / (fade[1] - fade[0])) : edge)
	})
	color.needsUpdate = true
}
