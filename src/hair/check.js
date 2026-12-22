// The generator's one self-check. Run `await __hair.check()` in the console; an empty list means everything holds.
import { Vector3 } from "three"
import { TILES } from "./atlas.js"
import { buildCards } from "./cards.js"
import { createGesture, createJoints, HAND_CAPSULES, handCapsules } from "./gesture.js"
import { growGuides } from "./guides.js"
import { MOTIONS, poseHead, windAt } from "./motion.js"
import { createPhysics } from "./physics.js"
import { scatterRoots } from "./roots.js"
import { isSimulated } from "./strands.js"
import { PARAMETERS, presetConfig, resolveStyle, STYLES } from "./styles.js"

// What moving hair has to keep to (docs/hair-physics/DESIGN.md, section 11). Short curls sit so close that a palm on them
// cannot help pressing them: they get the second number.
const LIMITS = {
	drift: 0.15, // cm in 4 s without any driver
	stretch: 0.001, // share, on average
	stretched: [0.001, 0.01], // share of the segments that are over 5% too long
	depth: [0.4, 0.8], // cm inside head, face and neck
	inHand: 2, // card rows per frame that stay inside the hand
	stroked: [4, 20], // cm that a stroke moves hair longer than 18 cm
	back: 0.1, // cm off the style on average, 2 s after the hand has left
	speed: 5, // cm/s of the fastest point, 2.5 s after everything has stopped
}

// ms per frame that 95% of all frames stay under: "high" on a desktop, "low" on a CPU 4 times and "minimal" on one 6 times slower
const TIMES = { high: 7, low: 12, minimal: 13 }
const ON_REQUEST = ["speed"] // depends on the machine, so check() leaves it out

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
				const deep = block.layer.hang > -Infinity ? depthInBody(field, block.position) : depthInHead(field, block.position)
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

	physics({ system, field, generateHair, renderer, render }, expect, only) {
		const had = system.physics
		const { tier, settings: { memory } = {} } = had ?? {}
		const physics = had ?? createPhysics(system)
		physics.tier = "high" // the same steps on every machine
		physics.tune({ memory: 0 }) // hair has to come back to its style
		const names = Object.keys(STYLES).filter((name) => resolveStyle({ style: name }).layers.some(isSimulated))
		expect(!only || names.includes(only), `"${only}" is not simulated; try ${names.join(", ")}`)
		for (const style of names) {
			if (only && only !== style) continue
			generateHair({ style })
			const { solver } = physics
			const longest = Math.max(...system.blocks.map(({ layer }) => (isSimulated(layer) ? layer.length : 0)))
			const limit = Object.fromEntries(Object.entries(LIMITS).map(([key, value]) => [key, key !== "stroked" && value.length ? value[longest < 5 ? 1 : 0] : value]))
			const no = (value, most, digits, what) => expect(value <= most, `${style}: ${what}: ${value.toFixed(digits)}, at most ${most}`)

			/** Plays `seconds` of a driver, looking at the hair ten times a second. */
			const play = (seconds, drivers, look) => {
				const seen = { stretch: 0, stretched: 0, depth: 0, moved: 0, n: 0 }
				for (let f = 1; f <= Math.round(seconds * 60); f++) {
					physics.step(1 / 60, drivers?.(f / 60))
					if (f % 6) continue
					const now = measure(solver, field)
					for (const key of ["stretch", "stretched"]) seen[key] += now[key]
					for (const key of ["depth", "moved"]) seen[key] = Math.max(seen[key], now[key])
					seen.n++
					look?.(f / 60)
				}
				seen.stretch /= seen.n
				seen.stretched /= seen.n
				return seen
			}
			const keeps = (seen, what) => {
				no(seen.stretch * 100, limit.stretch * 100, 3, `average stretch in percent, ${what}`)
				no(seen.stretched * 100, limit.stretched * 100, 3, `percent of segments over 5% too long, ${what}`)
				no(seen.depth, limit.depth, 2, `cm inside the body, ${what}`)
			}

			physics.reset()
			play(4)
			no(measure(solver, field).moved, limit.drift, 3, "cm of drift in 4 s")

			const angles = [0, 0, 0]
			for (const motion of ["turn", "nod"]) {
				physics.reset()
				keeps(
					play(5, (t) => ({ head: poseHead(MOTIONS[motion](t, angles)) })), // moves for 2.5 s, then rests as long
					motion
				)
				no(solver.speed(), limit.speed, 2, `cm/s 2.5 s after a ${motion}`)
			}

			physics.reset()
			const snapped = { head: poseHead([0.61, 0, 0]) }
			play(3, (t) => (t < 0.1 ? undefined : snapped))
			expect(solver.position.every(Number.isFinite), `${style}: a head snapped round by 35 degrees breaks the hair`)
			no(solver.speed(), limit.speed, 2, "cm/s 3 s after a snap")

			physics.reset()
			const wind = new Vector3()
			keeps(
				play(3, (t) => ({ wind: windAt(t, 6, 60, wind) })),
				"wind"
			)

			const joints = createJoints()
			const capsules = new Float32Array(HAND_CAPSULES * 8)
			for (const name of ["stroke", "comb"])
				for (const side of [1, -1]) {
					const what = `${name} on the side of ${side > 0 ? "+" : "-"}X`
					const gesture = createGesture(name, { points: system.blocks.map(({ position }) => position), field, side })
					let touching = false
					let inside = 0
					let frames = 0
					physics.reset()
					const seen = play(
						gesture.duration,
						(t) => {
							touching = gesture.at(t, joints)
							return touching ? { capsules: handCapsules(joints, undefined, capsules), side: joints.flat ? joints.press : null, flat: HAND_CAPSULES - 1 } : undefined
						},
						() => {
							if (!touching) return
							inside += rowsInHand(system, solver, capsules, joints)
							frames++
						}
					)
					keeps(seen, what)
					no(inside / frames, limit.inHand, 1, `card rows inside the hand per frame, ${what}`)
					const [least, most] = limit.stroked
					if (name === "stroke" && longest > 18 && system.blocks.some(({ layer }) => layer.path === "fall" && layer.length > 18))
						expect(seen.moved >= least && seen.moved <= most, `${style}: ${what} moves hair by ${seen.moved.toFixed(1)} cm, expected ${least} to ${most}`)
					play(2)
					no(measure(solver, field).away, limit.back, 3, `cm off its style 2 s after a ${what}`)
				}
		}
		// A style whose hair is too short to move has no strands at all, and physics must cope with that, too.
		const gl = renderer.getContext()
		for (const style of only ? [] : Object.keys(STYLES).filter((name) => !names.includes(name))) {
			while (gl.getError());
			generateHair({ style })
			physics.step(0.1, { wind: new Vector3(300, 0, 0) })
			render()
			expect(gl.getError() === 0, `${style}: drawing hair without strands causes a WebGL error`)
		}
		if (had) {
			had.tier = tier
			had.tune({ memory })
		} else physics.dispose()
		generateHair()
	},

	speed({ system, field, generateHair }, expect, only) {
		const { physics } = system
		if (!physics) return expect(false, "there is no physics")
		const joints = createJoints()
		const capsules = new Float32Array(HAND_CAPSULES * 8)
		const drivers = { head: null, capsules, side: joints.press, flat: HAND_CAPSULES - 1 }
		for (const style of Object.keys(STYLES)) {
			if (only ? only !== style : !resolveStyle({ style }).layers.some(isSimulated)) continue
			generateHair({ style })
			const gesture = createGesture("stroke", { points: system.blocks.map(({ position }) => position), field })
			const angles = [0, 0, 0]
			const times = []
			for (let f = 0; f < 400; f++) {
				drivers.head = poseHead(MOTIONS.nod(f / 60, angles))
				drivers.capsules = gesture.at((f / 60) % gesture.duration, joints) ? handCapsules(joints, undefined, capsules) : null
				physics.update(1 / 60, drivers)
				if (f >= 100) times.push(physics.stats.last)
			}
			times.sort((a, b) => a - b)
			const p95 = times[Math.floor(times.length * 0.95)]
			const { tier, particles } = physics.stats
			console.log(`${style}: ${particles} points in tier ${tier}, ${times[times.length >> 1].toFixed(1)} ms per frame, 95% under ${p95.toFixed(1)} ms`)
			expect(p95 <= TIMES[tier], `${style}: 95% of the frames take up to ${p95.toFixed(1)} ms in tier ${tier}, at most ${TIMES[tier]}`)
		}
		generateHair()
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

/** Runs one named part, or all that do not depend on the machine. "physics" and "speed" can be limited to one preset. */
export async function check(hair, only, style) {
	const failures = []
	if (only && !parts[only]) return [`unknown part "${only}"`]
	for (const [name, run] of Object.entries(parts)) {
		if (only ? only !== name : ON_REQUEST.includes(name)) continue
		await run(hair, (ok, message) => ok || failures.push(`${name}: ${message}`), style)
	}
	return failures
}

/** How the hair is doing: stretch, depth in the body, and how far it is from its style. Shares and cm. */
function measure({ position: x, styled, start, lengths }, field) {
	const seen = { stretch: 0, stretched: 0, depth: 0, moved: 0, away: 0 }
	let segments = 0
	for (let s = 0; s < start.length - 1; s++)
		for (let i = start[s]; i < start[s + 1]; i++) {
			const o = i * 3
			const off = Math.hypot(x[o] - styled[o], x[o + 1] - styled[o + 1], x[o + 2] - styled[o + 2])
			seen.moved = Math.max(seen.moved, off)
			seen.away += off / lengths.length
			// The bust is an open shell farther down: hair may swing in from below.
			if (x[o + 1] > -8 && i > start[s]) seen.depth = Math.max(seen.depth, -field.distance(x[o], x[o + 1], x[o + 2]))
			if (i === start[s + 1] - 1) continue
			const wrong = Math.abs(Math.hypot(x[o + 3] - x[o], x[o + 4] - x[o + 1], x[o + 5] - x[o + 2]) / lengths[i] - 1)
			seen.stretch += wrong
			seen.stretched += wrong > 0.05
			segments++
		}
	seen.stretch /= segments
	seen.stretched /= segments
	return seen
}

const q = (rotation, i, { x, y, z }, out) => {
	const [a, b, c, w] = rotation.subarray(i * 4, i * 4 + 4)
	const u = 2 * (b * z - c * y)
	const v = 2 * (c * x - a * z)
	const t = 2 * (a * y - b * x)
	return out.set(x + w * u + b * t - c * v, y + w * v + c * u - a * t, z + w * t + a * v - b * u)
}

/**
 * Card rows of the finest level that are still inside the hand after the shader has pushed them out: follow() and pushed() of
 * follow.js, calculated here. Rows close to their root do not count, the hand may not push those.
 */
function rowsInHand(system, { position, styled, rotation }, capsules, { press, flat }) {
	const { attributes, userData } = system.textured.levels[0].object.geometry
	const { core, bind } = attributes
	const rows = userData.triangles / 2 + userData.cards
	const [p, r, a, b, from, along, n] = Array.from({ length: 7 }, () => new Vector3())
	/** Goes through the capsules: pushes the point out of each, or tells whether it is inside of any. */
	const meet = (push) => {
		for (let o = 0; o < capsules.length; o += 8) {
			from.fromArray(capsules, o)
			along.fromArray(capsules, o + 4).sub(from)
			n.subVectors(p, from)
			const t = Math.min(Math.max(n.dot(along) / along.lengthSq(), 0), 1)
			const radius = capsules[o + 3] + (capsules[o + 7] - capsules[o + 3]) * t
			n.addScaledVector(along, -t)
			if (flat && o < capsules.length - 8) {
				const side = n.dot(press)
				const f = (n.lengthSq() - side * side) / (radius * radius * 1.7)
				const depth = f < 1 && side > -3 ? radius * Math.sqrt(1 - f) - side : 0
				if (push) p.addScaledVector(press, Math.max(0, depth + 0.05))
				else if (depth > 0.05) return true
			} else {
				const d = n.length()
				if (push && d < radius + 0.1) p.addScaledVector(n, (radius + 0.1 - d) / d)
				else if (!push && d < radius - 0.05) return true
			}
		}
		return false
	}
	let inside = 0
	for (let row = 0; row < rows; row++) {
		const place = bind.getX(row * 2)
		if (bind.getY(row * 2) < 0.999) continue
		p.fromBufferAttribute(core, row * 2)
		if (place >= 0) {
			const i = Math.floor(place)
			for (const [k, out] of [
				[i, a],
				[i + 1, b],
			])
				q(
					rotation,
					k,
					r
						.fromArray(styled, k * 3)
						.negate()
						.add(p),
					out
				).add(n.fromArray(position, k * 3))
			p.lerpVectors(a, b, place - i)
		}
		meet(true)
		meet(true)
		inside += meet(false)
	}
	return inside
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

/** The same for hair that reaches the shoulders. The bust is an open shell farther down, where inside means little. */
function depthInBody({ body }, p) {
	let deep = 0
	for (let i = 0; i < p.length; i += 3) if (p[i + 1] > -8) deep = Math.max(deep, -body(p[i], p[i + 1], p[i + 2]))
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
