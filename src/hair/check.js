// The generator's one self-check. Run `await __hair.check()` in the console; an empty list means everything holds.
import { Vector3 } from "three"
import { TILES } from "./atlas.js"
import { buildCards } from "./cards.js"
import { growGuides } from "./guides.js"
import { scatterRoots } from "./roots.js"
import { PARAMETERS, presetConfig, resolveStyle, STYLES } from "./styles.js"

const parts = {
	field({ head, field }, expect) {
		const p = head.geometry.attributes.position
		let worst = 0
		let scalp = 0
		for (let i = 0; i < p.count; i++) {
			const x = p.getX(i) - field.center.x
			const y = p.getY(i) - field.center.y
			const z = p.getZ(i) - field.center.z
			if (field.hairline(x, y, z) < 0) continue
			scalp++
			worst = Math.max(worst, Math.abs(Math.hypot(x, y, z) - field.radius(x, y, z)))
		}
		expect(scalp > 300, `only ${scalp} scalp vertices`)
		expect(worst < 0.1, `surface lookup is off by ${worst.toFixed(3)} cm`)
	},

	roots({ field }, expect) {
		const area = scalpArea(field)
		for (const mode of ["poisson", "jittered"])
			for (const density of [1, 4]) {
				const roots = scatterRoots(field, { density, mode, seed: 3 })
				const wanted = density * area
				expect(Math.abs(roots.count / wanted - 1) < 0.25, `${mode} at ${density}: ${roots.count} roots, expected about ${wanted.toFixed(0)}`)
				expect(
					roots.inside.every((d) => d >= 0),
					`${mode}: a root lies outside the hairline`
				)
				const again = scatterRoots(field, { density, mode, seed: 3 })
				expect(
					again.position.every((v, i) => v === roots.position[i]),
					`${mode}: same seed gave other roots`
				)
				if (mode === "poisson") expect(closest(roots.position) >= roots.spacing * 0.999, "poisson: two roots are closer than the spacing")
			}
	},

	guides({ field }, expect) {
		for (const style of Object.keys(STYLES)) {
			const blocks = grow(field, { style })
			const again = grow(field, { style })
			blocks.forEach((block, i) => {
				const name = `${style}/${block.layer.name}`
				expect(block.count > 0, `${name}: no guides`)
				expect(block.position.every(Number.isFinite) && block.normal.every(Number.isFinite), `${name}: not a number`)
				expect(
					block.position.every((v, k) => v === again[i].position[k]),
					`${name}: same config gave other guides`
				)
				const deep = depthInHead(field, block.position)
				expect(deep < 0.2, `${name}: ${deep.toFixed(2)} cm inside the head`)
			})
		}
	},

	// In every preset each flat parameter must do something, also where it starts at 0, and only density may change the roots.
	parameters({ field }, expect) {
		for (const style of Object.keys(STYLES)) {
			const base = grow(field, { style })
			for (const key of PARAMETERS) {
				const changed = grow(field, { style, [key]: presetConfig(style)[key] * 1.5 + 0.2 })
				const moved = changed.some((block, i) => block.count !== base[i].count || block.position.some((v, k) => v !== base[i].position[k]))
				expect(moved, `${style}: ${key} changes nothing`)
				const sameRoots = changed.every((block, i) => block.id.every((v, k) => v === base[i].id[k]))
				expect(key === "density" || sameRoots, `${style}: ${key} reshuffles the roots`)
			}
		}
	},

	custom({ field }, expect) {
		// A style may come from a file, so it has to survive JSON.
		const config = JSON.parse(
			JSON.stringify({
				style: "custom",
				length: 8,
				density: 1,
				layers: [
					{ name: "a", lift: 1 },
					{ name: "b", region: { inside: [3] }, length: 0.5, tiles: ["lock"] },
				],
			})
		)
		const blocks = grow(field, config)
		expect(blocks.length === 2 && blocks.every((b) => b.count > 100), "a two-layer custom style does not grow")
		expect(blocks[1].count < blocks[0].count, "a region with only a lower bound has no effect")
		const layer = (change) => ({ style: "custom", layers: [change] })
		for (const [bad, word] of [
			[{ style: "mohawk" }, "mohawk"],
			[{ style: "custom" }, "layers"],
			[layer({ path: "zigzag" }), "zigzag"],
			[layer({ tiles: ["velvet"] }), "velvet"],
			[layer({ lenght: 2 }), "lenght"],
		]) {
			let message = ""
			try {
				resolveStyle(bad)
			} catch (error) {
				message = error.message
			}
			expect(message.includes(word), `a bad "${word}" is not reported (got: ${message || "no error"})`)
		}
	},

	cards({ field }, expect) {
		for (const style of Object.keys(STYLES)) {
			const blocks = grow(field, { style })
			const { attributes, index, userData } = buildCards(blocks)
			const { uv, uv1, normal } = attributes
			expect(userData.cards === blocks.reduce((sum, b) => sum + b.count, 0), `${style}: a guide has no card`)
			for (const name in attributes) expect(attributes[name].array.every(Number.isFinite), `${style}: ${name} is not a number`)
			expect(
				index.array.every((i) => i < uv.count),
				`${style}: index out of range`
			)
			// Every card runs from u = 0 to u = 1 with v = 0 on one edge and 1 on the other.
			let roots = 0
			let tips = 0
			let unit = true
			let inTile = true
			const layers = blocks.flatMap((b) => Array(b.count).fill(b.layer))
			for (let i = 0; i < uv.count; i++) {
				const card = Math.floor((roots - (uv.getX(i) === 0 ? 0 : 1)) / 2)
				const px = uv1.getX(i) * 2048
				const py = (1 - uv1.getY(i)) * 1024
				inTile &&= layers[card].tiles.some((name) => {
					const [x, y, w, h] = TILES[name]
					return px > x - 0.1 && px < x + w + 0.1 && py > y - 0.1 && py < y + h + 0.1
				})
				roots += uv.getX(i) === 0
				tips += Math.abs(uv.getX(i) - 1) < 1e-5
				unit &&= uv.getY(i) === i % 2 && Math.abs(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1) < 1e-3
			}
			expect(roots === userData.cards * 2 && tips === roots, `${style}: some cards do not span u 0 to 1`)
			expect(unit, `${style}: bad v or normal`)
			expect(inTile, `${style}: atlas coordinates leave the card's tile`)
		}

		const straight = buildCards([testGuide(0)])
		const curled = buildCards([testGuide(0.5)])
		expect(curled.index.count > straight.index.count * 3, `a curled guide gets ${curled.index.count / 6} spans, a straight one ${straight.index.count / 6}`)
		const p = straight.attributes.position.array
		const last = p.length - 6
		const width = (o) => Math.hypot(p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2])
		expect(Math.abs(width(last) / width(0) - 0.5) < 1e-3, "taper is not applied")

		// A straight strand that twists once: a quarter of the way up, its card stands across the one at the root.
		const { position, uv } = buildCards([testGuide(0, 1)]).attributes
		const axis = (i) =>
			new Vector3()
				.fromBufferAttribute(position, i + 1)
				.sub(new Vector3().fromBufferAttribute(position, i))
				.normalize()
		let quarter = 0
		for (let i = 0; i < uv.count; i += 2) if (Math.abs(uv.getX(i) - 0.25) < Math.abs(uv.getX(quarter) - 0.25)) quarter = i
		expect(Math.abs(axis(0).dot(axis(quarter))) < 0.3, "twist does not turn a straight card")
	},

	opaque({ system, renderer, render }, expect) {
		system.setMode("textured")
		render()
		const holes = readPixels(renderer).reduce((sum, v, i) => sum + (i % 4 === 3 && v < 255), 0)
		expect(holes === 0, `the page shows through ${holes} pixels`)
	},

	sway({ field, system, renderer, render }, expect) {
		// Nothing may move at a root, and tied hair not at all; a hanging tail must move at its tips.
		const blocks = grow(field, { style: "ponytail" })
		for (const block of blocks) {
			const { shade, uv } = buildCards([block]).attributes
			let atRoot = 0
			let most = 0
			for (let i = 0; i < uv.count; i++) {
				most = Math.max(most, shade.getW(i))
				if (uv.getX(i) === 0) atRoot = Math.max(atRoot, shade.getW(i))
			}
			const { name, path } = block.layer
			expect(atRoot === 0, `${name}: roots move`)
			if (path === "gather" || path === "wrap") expect(most === 0, `${name}: tied hair moves`)
			if (path === "tail") expect(most > 0.8, `${name}: tips do not move`)
		}
		const { wind, time } = system.hairMaterial.uniforms
		const before = [wind.value, time.value]
		const picture = (strength, seconds) => {
			wind.value = strength
			time.value = seconds
			render()
			return readPixels(renderer)
		}
		const changed = (a, b) => a.reduce((sum, v, i) => sum + (Math.abs(v - b[i]) > 8), 0)
		const still = picture(0, 0)
		expect(changed(still, picture(0, 1)) === 0, "hair moves without wind")
		expect(changed(still, picture(3, 1)) > 500, "hair does not move in the wind")
		;[wind.value, time.value] = before
	},

	async export({ system }, expect) {
		const [{ exportHair }, { GLTFLoader }] = await Promise.all([import("./export.js"), import("three/addons/loaders/GLTFLoader.js")])
		const { scene } = await new GLTFLoader().parseAsync(await exportHair(system), "")
		const hair = scene.getObjectByName("hair")
		const cap = scene.getObjectByName("cap")
		expect(hair?.geometry.index.count / 3 === system.stats.triangles, `${hair?.geometry.index.count / 3} triangles came back, ${system.stats.triangles} were exported`)
		expect(hair?.material.map && hair.material.alphaTest > 0 && !hair.material.transparent, "the exported hair is not an alpha-masked atlas")
		expect(hair?.geometry.attributes.uv && hair.geometry.attributes.uv1 && hair.geometry.attributes.color, "UV sets or colours are missing")
		expect(cap?.material.transparent, "the cap is missing or opaque")
	},
}

/** Runs one named part, or all of them. */
export async function check(hair, only) {
	const failures = []
	if (only && !parts[only]) return [`unknown part "${only}"`]
	for (const [name, run] of Object.entries(parts)) {
		if (only && only !== name) continue
		await run(hair, (ok, message) => ok || failures.push(`${name}: ${message}`))
	}
	return failures
}

/** The picture just drawn; only valid in the same task as the render call. */
function readPixels(renderer) {
	const gl = renderer.getContext()
	const pixels = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
	gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
	return pixels
}

const grow = (field, config) => {
	const style = resolveStyle(config)
	return style.layers.map((layer) => growGuides(layer, field, style))
}

/** One 10 cm guide going up, coiled with the given radius. Its card tapers to half its width and may twist. */
function testGuide(radius, twist = 0) {
	const samples = 40
	const block = {
		layer: { width: 1, taper: [1, 1, 0.5], roll: 0, twist, round: 0, light: 1, colors: ["#fff"], tiles: ["dense"] },
		count: 1,
		samples,
		id: [1],
		clump: [0],
		position: new Float32Array(samples * 3),
		normal: new Float32Array(samples * 3),
	}
	for (let j = 0; j < samples; j++) {
		block.position.set([radius * Math.cos(j / 2), (j * 10) / samples, radius * Math.sin(j / 2)], j * 3)
		block.normal[j * 3 + 2] = 1
	}
	return block
}

function depthInHead(field, p) {
	let deep = 0
	for (let i = 0; i < p.length; i += 3) {
		const x = p[i] - field.center.x
		const y = p[i + 1] - field.center.y
		const z = p[i + 2] - field.center.z
		deep = Math.max(deep, field.radius(x, y, z) - Math.hypot(x, y, z))
	}
	return deep
}

/** Area of the scalp region in square centimetres, integrated over directions. */
function scalpArea(field) {
	let area = 0
	const step = Math.PI / 180
	for (let lat = -89.5; lat < 90; lat++)
		for (let lon = 0; lon < 360; lon++) {
			const y = Math.sin(lat * step)
			const r = Math.cos(lat * step)
			const x = r * Math.cos(lon * step)
			const z = r * Math.sin(lon * step)
			if (field.hairline(x, y, z) > 0) area += field.radius(x, y, z) ** 2 * r * step * step
		}
	return area
}

function closest(p) {
	let best = Infinity
	for (let i = 0; i < p.length; i += 3) for (let j = 0; j < i; j += 3) best = Math.min(best, (p[i] - p[j]) ** 2 + (p[i + 1] - p[j + 1]) ** 2 + (p[i + 2] - p[j + 2]) ** 2)
	return Math.sqrt(best)
}
