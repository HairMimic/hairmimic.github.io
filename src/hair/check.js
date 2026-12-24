// The generator's one self-check. Run `await __hair.check()` in the console; an empty list means everything holds.
import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { createHandPose, LIMITS as JOINTS } from "./arm.js"
import { TILES } from "./atlas.js"
import { buildCards, onCurve } from "./cards.js"
import { BODIES, BONES, createCharacter } from "./character.js"
import { GESTURES } from "./gesture.js"
import { growGuides } from "./guides.js"
import { buildHairs } from "./hairs.js"
import { MOTIONS, windAt } from "./motion.js"
import { createPhysics } from "./physics.js"
import { scatterRoots } from "./roots.js"
import { isSimulated } from "./strands.js"
import { PARAMETERS, presetConfig, resolveStyle, STYLES } from "./styles.js"

const { clamp, lerp } = MathUtils

// What moving hair has to keep to (docs/hair-physics/DESIGN.md, section 11). Short curls sit so close that a palm on them
// cannot help pressing them: they get the second number.
const LIMITS = {
	drift: 0.15, // cm in 4 s without any driver
	stretch: 0.001, // share, on average
	stretched: [0.001, 0.01], // share of the segments that are over 5% too long
	give: 0.04, // the same two for springy hair, layers with `spring`: it is meant to get longer and shorter, on average by this share,
	given: 0.01, // and hardly anywhere by more than 25%
	depth: [0.4, 0.8], // cm inside head, face and neck
	inHand: 2, // card rows per frame that stay inside the hand
	stroked: [4, 20], // cm that a stroke moves hair that hangs onto the shoulders
	thrown: 300, // cm/s of the fastest point while a hand is in the hair: a gentle hand does not fling it
	back: 0.1, // cm off the style on average, 2 s after the hand has left
	speed: 5, // cm/s of the fastest point, 2.5 s after everything has stopped
	hand: 0.3, // cm that a hand may get into head, trunk or its own upper arm, and a forearm into the trunk
	caught: 0.1, // s that a point of hair may be squeezed between hand and body
	wrist: 0.5, // cm between where a hand is to be and where it is
	thumb: 0.5, // cm that the flesh of the thumb and of another finger may overlap: they touch, but do not pass through each other
	apart: 30, // degrees by which a finger may be bent more than the one beside it, all its joints together: fingers move together
	scalp: 0.03, // cm by which skin with hair on it may move against the head; the painted scalp lies 0.04 above it
	turn: 500, // degrees per second of the fastest bone between chest and wrist: arms do not jump
}

// ms per frame that 95% of all frames stay under: "high" on a desktop, "low" on a CPU 4 times and "minimal" on one 6 times slower
const TIMES = { high: 7, low: 12, minimal: 13 }
const REBUILD = 150 // ms on a desktop for another hairstyle, without draping it
const TRIANGLES = { long: 90000, other: 60000 } // long = hair that hangs onto the shoulders, on any head
const ROWS = { strays: 0.05, turn: 20 } // cm by which a curve may leave its finest card and degrees it may turn between two cross-sections, where hair can be seen
const SEEN = 0.8 // openness from which hair counts as seen
// Shares of light on average: may shine through the head, may be missing on hair that faces a lamp, and of ambient light on the outermost hair
const LIGHT = { through: 0.1, facing: 0.4, around: 0.18 }
const FRAME = 16 // ms to draw one on an M3 Pro, at 1400 x 1000 and pixel ratio 2
const ON_REQUEST = ["speed"] // depends on the machine, so check() leaves it out
const chosen = { gestures: [], hands: [] } // what a check plays, see check()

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

	cards({ system, field, generateHair }, expect, only, report) {
		for (const style of Object.keys(STYLES)) {
			const blocks = grow(field, { style })
			const { attributes, index, userData } = buildCards(blocks)
			const { uv, uv1, normal } = attributes
			const { triangles } = generateHair({ style }) // more than above: hair that moves gets more rows
			const no = (value, most, what) => {
				report?.push({ style, what, value, most })
				expect(value <= most, `${style}: ${what}: ${+value.toFixed(3)}, at most ${most}`)
			}
			no(triangles, TRIANGLES[blocks.some(hangsLow) ? "long" : "other"], "triangles")
			for (const { layer, strays, turn } of offCurves(system.blocks, system.textured.levels[0].object.geometry)) {
				no(strays, ROWS.strays, `cm between a card and its curve, ${layer.name}`)
				no(turn, Math.max(ROWS.turn, layer.kink * 1.1), `degrees between two cross-sections, ${layer.name}`)
			}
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
		generateHair()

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

	// Hair stands in the way of light, and so does the head: neither shines through the other.
	light({ system, field, generateHair }, expect, only, report) {
		for (const style of Object.keys(STYLES)) {
			generateHair({ style }, { drape: false })
			const no = (value, most, what) => {
				report?.push({ style, what, value, most })
				expect(value <= most, `${style}: ${what}: ${value.toFixed(3)}, at most ${most}`)
			}
			const { fromBehind, fromInFront, facing, around } = lightOn(system.blocks, field)
			no(fromBehind, LIGHT.through, "share of light from behind that shines on the hair in front")
			no(fromInFront, LIGHT.through, "share of light from in front that shines on the hair behind")
			no(1 - facing, LIGHT.facing, "share of light from in front that the hair in front lacks")
			no(1 - around, LIGHT.around, "share of ambient light that the outermost hair lacks")
		}
		generateHair()
	},

	// Thin strands: some on everything but stubble, none of them broken, and they are drawn.
	thin(hair, expect) {
		const { system, renderer, scene, generateHair } = hair
		for (const style of Object.keys(STYLES)) {
			generateHair({ style }, { drape: false })
			const { attributes, index, userData } = buildHairs(system.blocks, 30000)
			const long = system.blocks.some(({ layer }) => layer.tiles.some((tile) => tile !== "stubble"))
			expect(long ? userData.hairs > 10000 && userData.hairs <= 30000 : userData.hairs === 0, `${style}: ${userData.hairs} thin strands`)
			for (const name in attributes) expect(attributes[name].array.every(Number.isFinite), `${style}: ${name} of a thin strand is not a number`)
			expect(
				index.array.every((i) => i < attributes.position.count),
				`${style}: a thin strand has no such point`
			)
			expect(userData.passes.at(-1) === index.count, `${style}: some thin strands are in no pass`)
		}
		const before = system.hairs?.total ?? 0
		const tier = system.physics?.tier
		if (system.physics) system.physics.tier = "high" // the lower ones draw none
		generateHair({ style: "long-waves" }, { drape: false })
		system.setStrands(30000)
		system.hairs.grow(-Infinity)
		system.setMode("textured")
		const eye = closeUp(hair.camera)
		const [cards, strands] = [false, true].map((on) => {
			system.hairs.show(on)
			renderer.render(scene, eye)
			return readPixels(renderer)
		})
		const other = strands.reduce((sum, v, i) => sum + (Math.abs(v - cards[i]) > 8), 0) / strands.length
		expect(other > 0.03, `thin strands change only ${(other * 100).toFixed(1)}% of a close-up`)
		expect(renderer.getContext().getError() === 0, "drawing thin strands causes a WebGL error")
		system.setStrands(before)
		if (system.physics) system.physics.tier = tier
		generateHair()
	},

	opaque({ system, renderer, render }, expect) {
		system.setMode("textured")
		render()
		const holes = readPixels(renderer).reduce((sum, v, i) => sum + (i % 4 === 3 && v < 255), 0)
		expect(holes === 0, `the page shows through ${holes} pixels`)
	},

	// A figure whose bones have other names and other axes has to take the same pose.
	async skeleton({ body }, expect) {
		if (!body.arms) return
		const { url, ...measures } = BODIES.woman
		const [plain, strange] = await Promise.all([0, 1].map(async () => (await new GLTFLoader().loadAsync(url)).scene))
		disguise(strange)
		const rename = (names) => (Array.isArray(names) ? names.map(rename) : names.replace(/^(.*?)(_\*)?$/, "rig:$1$2"))
		const table = Object.fromEntries(Object.entries(BONES).map(([key, names]) => [key, rename(names)]))
		const both = [createCharacter(plain, measures), createCharacter(strange, measures, table)]
		const pose = createHandPose()
		pose.wrist.set(14, 2, 5)
		pose.along.set(-0.15, 0.8, -0.58).normalize()
		pose.palm.set(-1, 0, 0).addScaledVector(pose.along, pose.along.x).normalize()
		pose.bends.forEach((finger) => finger.fill(0.4))
		for (const character of both) {
			character.arms[0].reach(pose)
			character.arms[1].hang()
			character.pose({ angles: [0.5, 0.2, -0.1] })
		}
		let worst = 0
		const [a, b] = [new Vector3(), new Vector3()]
		both[0].parts.forEach((part, k) => {
			for (let i = 0; i < part.geometry.attributes.position.count; i += 7) {
				part.getVertexPosition(i, a).applyMatrix4(part.matrixWorld)
				both[1].parts[k].getVertexPosition(i, b).applyMatrix4(both[1].parts[k].matrixWorld)
				worst = Math.max(worst, a.distanceTo(b))
			}
		})
		expect(worst < 0.05, `a renamed and turned skeleton is ${worst.toFixed(3)} cm off`)
		expect(both[0].arms[0].wrist.place.distanceTo(pose.wrist) < 0.05, "the hand does not reach its place")
		const box = both.map(({ field }) => field.torso(9, -9, -7))
		expect(Math.abs(box[0] - box[1]) < 0.05, "its trunk field differs")
	},

	physics(hair, expect, only, report) {
		const { system, body, generateHair, renderer, render } = hair
		const names = Object.keys(STYLES).filter((name) => resolveStyle({ style: name }).layers.some(isSimulated))
		expect(!only || names.includes(only), `"${only}" is not simulated; try ${names.join(", ")}`)
		withPhysics(hair, (physics) => {
			for (const style of names) {
				if (only && only !== style) continue
				const { solver, limit, no, play, keeps, gestures } = tryStyle(hair, physics, style, expect, report)
				body.pose({})
				const atRest = { ...body.drivers }
				physics.reset()
				play(4)
				no(measure(solver, hair.field, body.drivers).moved, limit.drift, 3, "cm of drift in 4 s")

				const angles = [0, 0, 0]
				const turned = (angles) => (body.pose({ angles }), body.drivers)
				for (const motion of ["turn", "nod"]) {
					physics.reset()
					keeps(
						play(5, (t) => turned(MOTIONS[motion](t, angles))), // moves for 2.5 s, then rests as long
						motion
					)
					no(solver.speed(), limit.speed, 2, `cm/s 2.5 s after a ${motion}`)
				}

				physics.reset()
				play(3, (t) => turned([t < 0.1 ? 0 : 0.61, 0, 0]))
				expect(solver.position.every(Number.isFinite), `${style}: a head snapped round by 35 degrees breaks the hair`)
				no(solver.speed(), limit.speed, 2, "cm/s 3 s after a snap")

				body.pose({})
				physics.reset()
				const wind = new Vector3()
				keeps(
					play(3, (t) => ({ ...atRest, wind: windAt(t, 6, 60, wind) })),
					"wind"
				)
				if (!body.arms) gestures() // those of a figure are in "character"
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
		})
	},

	// Every gesture of a figure, with both hands, on every hairstyle: the hair keeps to the same limits, the hand stays out of the body
	// and catches no hair, and the arm bends like a person's.
	character(hair, expect, only, report) {
		const { body, system, generateHair } = hair
		if (!body.arms) return
		const slip = scalpSlips(hair)
		report?.push({ style: "every style", what: "cm that skin with hair on it moves against the head", value: slip, most: LIMITS.scalp })
		expect(slip <= LIMITS.scalp, `skin with hair on it moves by ${slip.toFixed(2)} cm against the head, at most ${LIMITS.scalp}`)
		withPhysics(hair, (physics) => {
			for (const style of Object.keys(STYLES)) {
				if (only && only !== style) continue
				expect(GESTURES[resolveStyle({ style }).gesture], `${style}: names no gesture that exists`)
				const { no, limit, gestures } = tryStyle(hair, physics, style, expect, report)
				let watch
				gestures(
					(gesture, name) => {
						body.play(name, -gesture.arm.side) // on a page the other hand is prepared, too; that must not show
						watch = watchArm(hair, physics.solver, gesture)
					},
					(t) => watch.look(t),
					(what) => {
						const seen = watch.seen
						no(seen.body, limit.hand, 2, `cm that the hand gets into head or trunk, ${what}`)
						no(seen.own, limit.hand, 2, `cm that the hand gets into its own arm, ${what}`)
						no(seen.elbow, limit.hand, 2, `cm that the forearm gets into the trunk, ${what}`)
						no(seen.caught, limit.caught, 2, `s that hair is caught between hand and body, ${what}`)
						no(seen.wrist, limit.wrist, 3, `cm between the hand and its place, ${what}`)
						no(seen.thumb, limit.thumb, 2, `cm that the thumb gets into another finger, ${what}`)
						no(seen.apart, limit.apart, 0, `degrees between two fingers side by side, ${what}`)
						no(seen.turn, limit.turn, 0, `degrees per second of the fastest bone, ${what}`)
						for (const [joint, [least, most]] of Object.entries(seen.joints)) {
							const [low, high] = JOINTS[joint]
							no(most, high + 0.5, 0, `degrees at most in ${joint}, ${what}`)
							no(-least, -low + 0.5, 0, `degrees at most in ${joint} the other way, ${what}`)
						}
						expect(seen.fingers, `${style}: a finger bends farther than a person's, ${what}`)
						expect(seen.otherHangs, `${style}: the other arm does not hang, ${what}`)
					}
				)
			}
		})
	},

	speed(hair, expect, only) {
		const { system, body, generateHair } = hair
		const { physics } = system
		if (!physics) return expect(false, "there is no physics")
		for (const style of Object.keys(STYLES)) {
			if (only && only !== style) continue
			const rebuilds = Array.from({ length: 7 }, () => {
				generateHair({ style }, { drape: false })
				return system.stats.ms
			}).sort((a, b) => a - b)
			console.log(`${style}: ${rebuilds[3].toFixed(0)} ms for a rebuild, ${system.stats.triangles} triangles`)
			const frame = timeFrame(hair)
			console.log(`${style}: ${frame.toFixed(1)} ms to draw a frame`)
			if (physics.stats.tier === "high") {
				expect(rebuilds[3] <= REBUILD, `${style}: a rebuild takes ${rebuilds[3].toFixed(0)} ms, at most ${REBUILD}`)
				expect(frame <= FRAME, `${style}: a frame takes ${frame.toFixed(1)} ms, at most ${FRAME}`)
			}
			if (!resolveStyle({ style }).layers.some(isSimulated)) continue
			generateHair({ style })
			const gesture = body.play("stroke")
			const angles = [0, 0, 0]
			const times = []
			for (let f = 0; f < 400; f++) {
				body.pose({ angles: MOTIONS.nod(f / 60, angles), gesture, t: (f / 60) % gesture.duration })
				physics.update(1 / 60, body.drivers)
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

/**
 * Runs one named part, or all that do not depend on the machine. "physics" and "speed" can be limited to one preset. An array passed
 * as `report` receives what was measured, also where it is within its limit. `take` picks some of the gestures and hands (1 = left, -1 =
 * right), so that several pages can share the work.
 */
export async function check(hair, only, style, report, take) {
	Object.assign(chosen, { gestures: Object.keys(GESTURES), hands: [1, -1] }, take)
	const failures = []
	if (only && !parts[only]) return [`unknown part "${only}"`]
	for (const [name, run] of Object.entries(parts)) {
		if (only ? only !== name : ON_REQUEST.includes(name)) continue
		await run(hair, (ok, message) => ok || failures.push(`${name}: ${message}`), style, report)
	}
	return failures
}

/**
 * Average shares of light: from behind and from in front on all hair that has the head between itself and that light, from in front on the hair it shines on, and
 * of ambient light on the outermost hair, one point for every 10 degrees around the head's centre.
 */
function lightOn(blocks, { center, azimuth, radius }) {
	const front = []
	const back = []
	const outermost = new Map()
	const seen = [0, 0, 0, 0]
	for (const { position, open, light } of blocks)
		for (let i = 0; i < open.length; i++) {
			const at = new Vector3().fromArray(position, i * 3)
			light(at, seen, 0)
			const { x, y, z } = at.sub(center)
			const far = at.length()
			const behind = clamp(seen[3] - seen[2], 0, 1)
			const ahead = clamp(seen[3] + seen[2], 0, 1)
			// Its outline as a lamp in front or behind sees it, less one cell of the grid that light is counted on
			if (Math.hypot(x, y) < radius(x, y, 0.001) - 1.2) (z > 0 ? front : back).push({ behind, ahead })
			const cell = `${Math.round(azimuth(x, y, z) / 10)} ${Math.round((Math.asin(y / far) * 18) / Math.PI)}`
			if (!(far <= outermost.get(cell)?.far)) outermost.set(cell, { far, open: open[i] })
		}
	const mean = (points, key) => points.reduce((sum, point) => sum + point[key], 0) / points.length
	return { fromBehind: mean(front, "behind"), fromInFront: mean(back, "ahead"), facing: mean(front, "ahead"), around: mean([...outermost.values()], "open") }
}

/** A camera like this one, but close to head and shoulders. */
function closeUp(camera) {
	const eye = camera.clone()
	eye.position.set(40, 6, 80)
	eye.lookAt(0, 2, -2)
	Object.assign(eye, { zoom: 1.35, aspect: 1.4 })
	eye.updateProjectionMatrix()
	return eye
}

/** Median ms to draw head and shoulders at 1400 x 1000 and pixel ratio 2, waiting for the GPU. */
function timeFrame({ renderer, scene, camera }) {
	const size = renderer.getSize(new Vector3())
	const ratio = renderer.getPixelRatio()
	const gl = renderer.getContext()
	const eye = closeUp(camera)
	renderer.setPixelRatio(2)
	renderer.setSize(1400, 1000, false)
	const times = Array.from({ length: 50 }, () => {
		const start = performance.now()
		renderer.render(scene, eye)
		gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
		return performance.now() - start
	})
	renderer.setPixelRatio(ratio)
	renderer.setSize(size.x, size.y, false)
	return times.slice(10).sort((a, b) => a - b)[20]
}

/** How far skin with hair on it moves against the head of a figure when that turns and nods: hair would float there, or sink in. */
function scalpSlips({ field: { center, hairline }, body }) {
	const v = new Vector3()
	const inverse = new Matrix4()
	/** All of that skin, as the head sees it, in one pose. */
	const scalp = (angles) => {
		body.pose({ angles })
		inverse.copy(body.drivers.head).invert()
		return body.parts.map((part) =>
			Array.from({ length: part.geometry.attributes.position.count }, (_, i) => part.localToWorld(part.getVertexPosition(i, v)).applyMatrix4(inverse).clone())
		)
	}
	const rest = scalp([0, 0, 0])
	const moved = scalp([0.7, 0.35, 0.15])
	body.pose({})
	return Math.max(...rest.flatMap((part, n) => part.map((p, i) => (v.subVectors(p, center).length() < 13 && hairline(v.x, v.y, v.z) > 0 ? p.distanceTo(moved[n][i]) : 0))))
}

/** Runs a check with physics that work the same on every machine and keep nothing in mind, and puts everything back afterwards. */
function withPhysics({ system, body, generateHair }, run) {
	const had = system.physics
	const { tier, settings: { memory } = {} } = had ?? {}
	const physics = had ?? createPhysics(system)
	physics.tier = "high"
	physics.tune({ memory: 0 }) // hair has to come back to its style
	run(physics)
	body.pose({})
	if (had) {
		had.tier = tier
		had.tune({ memory })
	} else physics.dispose()
	generateHair()
}

/** Whether hair hangs down onto the shoulders: long, and not cut off above them like a bob, on which a hand only strokes to the jaw. */
const hangsLow = ({ layer }) => layer.path === "fall" && layer.length > 18 && layer.cut < -14

/** Puts a hairstyle on the head and returns what the checks do with it: play drivers, look at the hair, compare with LIMITS. */
function tryStyle({ system, field, body, generateHair }, physics, style, expect, report) {
	generateHair({ style })
	const { solver } = physics
	const longest = Math.max(...system.blocks.map(({ layer }) => (isSimulated(layer) ? layer.length : 0)))
	const limit = Object.fromEntries(Object.entries(LIMITS).map(([key, value]) => [key, key !== "stroked" && value.length ? value[longest < 5 ? 1 : 0] : value]))
	const no = (value, most, digits, what) => {
		report?.push({ style, what, value, most })
		expect(value <= most, `${style}: ${what}: ${value.toFixed(digits)}, at most ${most}`)
	}

	/** Plays `seconds` of a driver, looking at the hair ten times a second; `look` sees every frame. */
	const play = (seconds, drivers, look) => {
		const seen = { stretch: 0, stretched: 0, give: 0, given: 0, depth: 0, moved: 0, inHand: 0, fastest: 0, n: 0 }
		const rest = { ...body.drivers }
		for (let f = 1; f <= Math.round(seconds * 60); f++) {
			physics.step(1 / 60, drivers?.(f / 60) ?? rest)
			look?.(f / 60)
			seen.fastest = Math.max(seen.fastest, solver.speed())
			if (f % 6) continue
			const now = measure(solver, field, body.drivers)
			for (const key of ["stretch", "stretched", "give", "given"]) seen[key] += now[key]
			for (const key of ["depth", "moved"]) seen[key] = Math.max(seen[key], now[key])
			if (body.drivers.capsules) seen.inHand += rowsInHand(system, solver, body.drivers)
			seen.n++
		}
		for (const key of ["stretch", "stretched", "give", "given", "inHand"]) seen[key] /= seen.n
		return seen
	}
	const keeps = (seen, what) => {
		no(seen.stretch * 100, limit.stretch * 100, 3, `average stretch in percent, ${what}`)
		no(seen.stretched * 100, limit.stretched * 100, 3, `percent of segments over 5% too long, ${what}`)
		no(seen.give * 100, limit.give * 100, 2, `average stretch of springy hair in percent, ${what}`)
		no(seen.given * 100, limit.given * 100, 2, `percent of springy segments off by over 25%, ${what}`)
		no(seen.depth, limit.depth, 2, `cm inside the body, ${what}`)
	}

	/** All gestures with both hands. `begin(gesture, name)`, `look(t)` in every frame and `end(what)` may look at more than the hair. */
	const gestures = (begin, look, end) => {
		for (const name of chosen.gestures)
			for (const side of chosen.hands) {
				const what = `${name} on the side of ${side > 0 ? "+" : "-"}X`
				const gesture = body.play(name, side)
				begin?.(gesture, name)
				body.pose({})
				physics.reset()
				const seen = play(gesture.duration, (t) => (body.pose({ gesture, t }), body.drivers), look)
				body.pose({})
				keeps(seen, what)
				no(seen.inHand, limit.inHand, 1, `card rows inside the hand per frame, ${what}`)
				no(seen.fastest, limit.thrown, 0, `cm/s of the fastest point, ${what}`)
				const [least, most] = limit.stroked
				if (name === "stroke" && system.blocks.some(hangsLow)) {
					report?.push({ style, what: `cm that hair moves, ${what}`, value: seen.moved, most })
					expect(seen.moved >= least && seen.moved <= most, `${style}: ${what} moves hair by ${seen.moved.toFixed(1)} cm, expected ${least} to ${most}`)
				}
				play(2)
				no(measure(solver, field, body.drivers).away, limit.back, 3, `cm off its style 2 s after a ${what}`)
				end?.(what)
			}
	}
	return { solver, limit, no, play, keeps, gestures }
}

/** Looks at arm and hand while a figure plays a gesture: look(t) after every frame, then `seen` has the worst of everything. */
function watchArm({ field, body }, solver, gesture) {
	const { arm, take, swivels, duration } = gesture
	const other = body.arms.find((one) => one !== arm)
	const seen = {
		otherHangs: true,
		thumb: 0,
		apart: 0,
		turn: 0,
		body: 0,
		own: 0,
		elbow: 0,
		caught: 0,
		wrist: 0,
		joints: { flex: [0, 0], aside: [0, 0], twist: [0, 0], elbow: [0, 0] },
		fingers: true,
	}
	for (let n = 0; n < take.poses.length; n += 3) {
		const pose = take.poses[n]
		arm.reach(pose, swivels[n])
		seen.wrist = Math.max(seen.wrist, arm.wrist.place.distanceTo(pose.wrist))
		const bent = pose.bends.map((finger) => finger.reduce((sum, bend) => sum + bend * 57.3, 0))
		for (let f = 1; f < 4; f++) seen.apart = Math.max(seen.apart, Math.abs(bent[f] - bent[f + 1]))
		seen.fingers &&= pose.bends.every((finger) => finger.every((bend, i) => bend * 57.3 > JOINTS.bends[i][0] - 0.5 && bend * 57.3 < JOINTS.bends[i][1] + 0.5))
	}

	const [toHead, toTrunk] = [new Matrix4(), new Matrix4()]
	const [p, spot, a, b, n, upper, fore, along, thumb, palm] = Array.from({ length: 10 }, () => new Vector3())
	const free = (world) => {
		spot.copy(world).applyMatrix4(toHead)
		const head = field.distance(spot.x, spot.y, spot.z)
		spot.copy(world).applyMatrix4(toTrunk)
		return Math.min(head, field.torso(spot.x, spot.y, spot.z))
	}
	const gap = (c, o, world) => {
		b.fromArray(c, o + 4).sub(a.fromArray(c, o))
		const t = clamp(n.subVectors(world, a).dot(b) / b.lengthSq(), 0, 1)
		return n.addScaledVector(b, -t).length() - lerp(c[o + 3], c[o + 7], t)
	}
	const since = new Uint16Array(solver.lengths.length) // frames for which each point has been caught
	const notes = (joint, value) => (seen.joints[joint] = [Math.min(seen.joints[joint][0], value), Math.max(seen.joints[joint][1], value)])

	const bones = arm.joints.slice(0, arm.joints.indexOf(arm.wrist) + 1)
	let turns = null // of these, a frame ago
	const look = (t) => {
		seen.otherHangs &&= other.wrist.place.y < other.elbow.place.y - 15
		turns?.forEach((turn, i) => (seen.turn = Math.max(seen.turn, turn.angleTo(bones[i].turn) * 57.3 * 60)))
		turns = bones.map(({ turn }) => turn.clone())
		// How the arm is bent, from where its joints are
		const [index, middle, ring, little] = [1, 2, 3, 4].map((f) => arm.fingers[f][0].place)
		upper.subVectors(arm.elbow.place, arm.socket).normalize()
		fore.subVectors(arm.wrist.place, arm.elbow.place).normalize()
		along.addVectors(middle, ring).multiplyScalar(0.5).sub(arm.wrist.place).normalize()
		thumb.subVectors(index, little)
		thumb.addScaledVector(along, -thumb.dot(along)).normalize()
		palm.crossVectors(along, thumb).multiplyScalar(arm.side)
		notes("elbow", upper.angleTo(fore) * 57.3)
		notes("flex", Math.atan2(-fore.dot(palm), fore.dot(along)) * 57.3)
		notes("aside", Math.asin(clamp(-fore.dot(thumb), -1, 1)) * 57.3)

		const { capsules: c, head, torso } = body.drivers
		if (!c || t < 0.4 || t > duration - 0.4) return // where the capsules grow and shrink, the hand is far away
		notes("twist", arm.angles.twist)
		toHead.copy(head).invert()
		toTrunk.copy(torso).invert()
		const hand = arm.flat * 8
		const own = c.length - 24 // both halves of the upper arm, and the shoulder
		let reach = 0
		p.set(0, 0, 0)
		for (let o = 0; o < hand; o += 8) p.addScaledVector(a.fromArray(c, o), 8 / hand)
		const middleOfHand = p.clone()
		for (let o = 0; o < own; o += 8)
			for (const share of [0, 0.5, 1]) {
				const thick = lerp(c[o + 3], c[o + 7], share)
				p.fromArray(c, o).lerp(b.fromArray(c, o + 4), share)
				const depth = thick - free(p)
				if (o >= hand) {
					seen.elbow = Math.max(seen.elbow, depth)
					continue
				}
				reach = Math.max(reach, p.distanceTo(middleOfHand) + thick + 0.5)
				seen.body = Math.max(seen.body, depth)
				for (let k = own; k < c.length; k += 8) seen.own = Math.max(seen.own, thick - gap(c, k, p))
			}
		// The last two bones of the thumb, 17 and 18, against the twelve of the other fingers, which follow the four of the palm
		for (let o = 17 * 8; o < hand; o += 8)
			for (let k = 4 * 8; k < 16 * 8; k += 8)
				for (const share of [0, 0.5, 1]) {
					p.fromArray(c, o).lerp(b.fromArray(c, o + 4), share)
					seen.thumb = Math.max(seen.thumb, lerp(c[o + 3], c[o + 7], share) - gap(c, k, p))
				}
		const { start, position } = solver
		for (let s = 0; s < start.length - 1; s++)
			for (let i = start[s] + 2; i < start[s + 1]; i++) {
				p.fromArray(position, i * 3).applyMatrix4(head)
				let caught = false
				// The solver keeps hair 0.4 cm away from both; where it cannot, the point is caught
				if (p.distanceTo(middleOfHand) < reach) {
					for (let o = 0; o < hand && !caught; o += 8) caught = gap(c, o, p) < 0.3
					caught &&= free(p) < 0.3
				}
				since[i] = caught ? since[i] + 1 : 0
				seen.caught = Math.max(seen.caught, since[i] / 60)
			}
	}
	return { seen, look }
}

/** Gives every bone another name and other axes, without moving anything. */
function disguise(figure) {
	const bones = []
	figure.updateMatrixWorld(true)
	figure.traverse((o) => o.isBone && bones.push(o))
	const places = bones.map((bone) => bone.matrixWorld.clone())
	bones.forEach((bone, i) => {
		const turn = new Quaternion().setFromEuler(new Euler(i * 1.3, i * 2.1, i * 0.7))
		places[i].multiply(new Matrix4().makeRotationFromQuaternion(turn))
		if (bone.userData.tail) bone.userData.tail = new Vector3(...bone.userData.tail).applyQuaternion(turn.invert()).toArray()
		bone.name = "rig:" + bone.name
	})
	bones.forEach((bone, i) => {
		const above = bones.indexOf(bone.parent)
		const parent = above < 0 ? bone.parent.matrixWorld : places[above]
		parent.clone().invert().multiply(places[i]).decompose(bone.position, bone.quaternion, bone.scale)
	})
	figure.updateMatrixWorld(true)
	figure.traverse((o) => o.isSkinnedMesh && o.skeleton.calculateInverses())
}

const intoTorso = new Matrix4()
const point = new Vector3()

/** How the hair is doing: stretch, depth in the body, and how far it is from its style. Shares and cm. */
function measure({ position: x, styled, start, lengths, springy }, field, { head, torso }) {
	const seen = { stretch: 0, stretched: 0, give: 0, given: 0, depth: 0, moved: 0, away: 0 }
	const segments = [0, 0] // of ordinary and of springy hair
	if (torso) intoTorso.copy(torso).invert().multiply(head)
	for (let s = 0; s < start.length - 1; s++)
		for (let i = start[s]; i < start[s + 1]; i++) {
			const o = i * 3
			const off = Math.hypot(x[o] - styled[o], x[o + 1] - styled[o + 1], x[o + 2] - styled[o + 2])
			seen.moved = Math.max(seen.moved, off)
			seen.away += off / lengths.length
			// The bust is an open shell farther down: hair may swing in from below.
			if ((torso || x[o + 1] > -8) && i > start[s]) seen.depth = Math.max(seen.depth, -field.distance(x[o], x[o + 1], x[o + 2]))
			if (torso && i > start[s]) {
				point.fromArray(x, o).applyMatrix4(intoTorso)
				seen.depth = Math.max(seen.depth, -field.torso(point.x, point.y, point.z))
			}
			if (i === start[s + 1] - 1) continue
			const wrong = Math.abs(Math.hypot(x[o + 3] - x[o], x[o + 4] - x[o + 1], x[o + 5] - x[o + 2]) / lengths[i] - 1)
			seen[springy[s] ? "give" : "stretch"] += wrong
			if (springy[s]) seen.given += wrong > 0.25
			else seen.stretched += wrong > 0.05
			segments[springy[s]]++
		}
	for (const key of ["stretch", "stretched"]) seen[key] /= segments[0] || 1
	for (const key of ["give", "given"]) seen[key] /= segments[1] || 1
	return seen
}

const q = (rotation, i, { x, y, z }, out) => {
	const [a, b, c, w] = [rotation[i * 4], rotation[i * 4 + 1], rotation[i * 4 + 2], rotation[i * 4 + 3]]
	const u = 2 * (b * z - c * y)
	const v = 2 * (c * x - a * z)
	const t = 2 * (a * y - b * x)
	return out.set(x + w * u + b * t - c * v, y + w * v + c * u - a * t, z + w * t + a * v - b * u)
}

/**
 * Card rows of the finest level that are still inside the hand after the shader has pushed them out: follow() and pushed() of
 * follow.js, calculated here. Rows close to their root do not count, the hand may not push those.
 */
function rowsInHand(system, { position, styled, rotation }, { head, capsules: inWorld, sides }) {
	const { attributes, userData } = system.textured.levels[0].object.geometry
	const { core, bind, position: edge } = attributes
	const rows = userData.triangles / 2 + userData.cards
	const [p, r, a, b, from, along, n, level, wide, off] = Array.from({ length: 10 }, () => new Vector3())
	const toHair = head.clone().invert()
	const capsules = new Float32Array(inWorld)
	for (let o = 0; o < capsules.length; o += 4) p.fromArray(inWorld, o).applyMatrix4(toHair).toArray(capsules, o)
	const presses = Array.from({ length: (sides?.length ?? 0) / 4 }, (_, i) => new Vector3().fromArray(sides, i * 4).transformDirection(toHair))
	// Per capsule its middle, and how far from there it can reach a point at most, next to the width of the card: most rows are nowhere near
	const middles = Array.from({ length: capsules.length / 8 }, (_, i) => new Vector3().fromArray(capsules, i * 8).lerp(n.fromArray(capsules, i * 8 + 4), 0.5))
	const reaches = middles.map((middle, i) => {
		const radius = Math.max(capsules[i * 8 + 3], capsules[i * 8 + 7])
		return n.fromArray(capsules, i * 8).distanceTo(middle) + Math.hypot(1.31 * radius, Math.max(radius, sides && i < presses.length ? sides[i * 4 + 3] : 0)) + 0.2
	})
	/** Goes through the capsules: pushes the point out of each, or tells whether it is inside of any. */
	const meet = (push) => {
		const width = 2 * wide.length()
		for (let o = 0; o < capsules.length; o += 8) {
			if (p.distanceToSquared(middles[o / 8]) > (reaches[o / 8] + width) ** 2) continue
			from.fromArray(capsules, o)
			along.fromArray(capsules, o + 4).sub(from)
			n.subVectors(p, from)
			const t = clamp(n.dot(along) / along.lengthSq(), 0, 1)
			const radius = lerp(capsules[o + 3], capsules[o + 7], t)
			const press = presses[o / 8]
			if (press) {
				const down = along.dot(press)
				const w = Math.max(level.copy(along).addScaledVector(press, -down).length(), 1e-3)
				const u = clamp((n.dot(level) / w + (radius * down) / along.length()) / w, 0, 1)
				const r = lerp(capsules[o + 3], capsules[o + 7], u)
				off.copy(n).addScaledVector(along, -u)
				const above = off.dot(press)
				if (above > -sides[o / 2 + 3]) {
					const beside = Math.max(0, off.addScaledVector(press, -above).length() - 0.8 * wide.length())
					const f = (beside * beside) / (r * r * 1.7)
					const depth = f < 1 ? r * Math.sqrt(1 - f) - above : 0
					if (push) p.addScaledVector(press, Math.max(0, depth + 0.05))
					else if (depth > 0.05) return true
					continue
				}
			}
			const d = n.addScaledVector(along, -t).length()
			const free = radius + 0.1 + Math.abs(n.dot(wide)) / d
			if (push && d < free) p.addScaledVector(n, (free - d) / d)
			else if (!push && d < radius - 0.05) return true
		}
		return false
	}
	let inside = 0
	for (let row = 0; row < rows; row++) {
		const place = bind.getX(row * 2)
		if (bind.getY(row * 2) < 0.999) continue
		p.fromBufferAttribute(core, row * 2)
		wide.fromBufferAttribute(edge, row * 2).sub(p) // half of the card's width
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
			q(rotation, i, r.copy(wide), wide)
		}
		meet(true)
		meet(true)
		inside += meet(false)
	}
	return inside
}

/**
 * How well the finest cards follow the curves of their guides where hair can be seen, per layer: the farthest that a curve gets from its card (cm), and
 * the most that it turns from one cross-section to the next (degrees).
 */
function offCurves(blocks, { attributes: { core, uv, strand } }) {
	const FINE = 8 // places between two points of a guide
	const [a, b, p, d, before] = Array.from({ length: 5 }, () => new Vector3())
	let row = 0
	return blocks.map((block) => {
		const { layer, count, samples, open } = block
		const steps = (samples - 1) * FINE
		const run = new Float32Array(steps + 1)
		const worst = { layer, strays: 0, turn: 0 }
		for (let g = 0; g < count; g++, row++) {
			onCurve(block, g, 0, before, d)
			for (let k = 1; k <= steps; k++) {
				onCurve(block, g, k / FINE, p, d)
				run[k] = run[k - 1] + p.distanceTo(before)
				before.copy(p)
			}
			const jumps = run.some((far, k) => k >= FINE && far - run[k - FINE] > 5) // one hair at the bust's nape is flung through the neck as it grows
			// From one cross-section to the next; `uv` says how far from the root they are
			for (let k = 0; uv.getX(row * 2) < 1; row++) {
				a.fromBufferAttribute(core, row * 2)
				b.fromBufferAttribute(core, row * 2 + 2).sub(a)
				const end = uv.getX(row * 2 + 2) * run[steps]
				let strays = 0
				let seen = !jumps
				for (; k <= steps && run[k] <= end; k++) {
					const n = g * samples + Math.min(Math.floor(k / FINE), samples - 2)
					seen &&= open[n] >= SEEN && open[n + 1] >= SEEN
					onCurve(block, g, k / FINE, p, d)
					p.sub(a)
					strays = Math.max(strays, p.addScaledVector(b, -clamp(p.dot(b) / b.lengthSq(), 0, 1)).length())
				}
				if (!seen) continue
				worst.strays = Math.max(worst.strays, strays)
				// A bend that hardly moves the card off its curve cannot be seen, however sharp it is
				if (strays > 0.01) worst.turn = Math.max(worst.turn, d.fromBufferAttribute(strand, row * 2).angleTo(p.fromBufferAttribute(strand, row * 2 + 2)) * 57.3)
			}
		}
		return worst
	})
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
