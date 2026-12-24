// The hair page: a lit stage, named views, and the generator wired to the URL.
import {
	CanvasTexture,
	CustomToneMapping,
	DirectionalLight,
	HemisphereLight,
	MathUtils,
	PCFSoftShadowMap,
	PerspectiveCamera,
	Scene,
	ShaderChunk,
	SRGBColorSpace,
	Vector3,
	WebGLRenderer,
} from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { createGui } from "./gui.js"
import { createHairSystem, createHeadField, createPhysics, loadAtlas, loadHead, MODES, presetConfig, resolveStyle } from "./index.js"
import { BODIES, loadCharacter } from "./character.js"
import { createGesture, GESTURES } from "./gesture.js"
import { createPlainHand } from "./hand.js"
import { createGaze, createHeadDrag, ease, MOTIONS, poseHead, windAt } from "./motion.js"
import { feelHair } from "./touch.js"

const params = new URLSearchParams(location.search)
const stage = document.querySelector("#stage")
const canvas = document.querySelector("#scene")

// ---- stage (units are centimetres, the face looks along +Z) ----

// Without an alpha channel in the canvas hair is drawn twice as fast, see createHairMaterial()
const renderer = new WebGLRenderer({ canvas, context: canvas.getContext("webgl2", { alpha: false, antialias: true }) })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false // shadows are drawn only after a rebuild and while something moves
// Light hair is brighter than white where light falls on it or shines through. This is the shoulder of three's NeutralToneMapping, begun a little earlier so that
// strands stay visible there; the whole of it also takes 4% off all other colours, and that turns brown hair orange.
renderer.toneMapping = CustomToneMapping
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(
	"vec3 CustomToneMapping( vec3 color ) { return color; }",
	/* glsl */ `vec3 CustomToneMapping( vec3 color ) {
		color *= toneMappingExposure;
		float peak = max( color.r, max( color.g, color.b ) );
		if ( peak < 0.55 ) return color;
		float held = 1.0 - 0.2025 / ( peak - 0.1 );
		return mix( color * held / peak, vec3( held ), 1.0 - 1.0 / ( 0.15 * ( peak - held ) + 1.0 ) );
	}`
)

const scene = new Scene()
scene.background = createBackdrop()

const camera = new PerspectiveCamera(30, 1, 1, 500)
const controls = new OrbitControls(camera, canvas)
controls.target.set(0, 0, -6)
controls.enableDamping = true
controls.minDistance = 30
controls.maxDistance = 300

const key = addLight(0xfff6ec, 2.6, 38, 46, 52)
addLight(0xe4eaf5, 1.1, -60, 14, 25) // fill
addLight(0xffffff, 1.6, -22, 14, -70) // rim, hardly higher than the head: light hair glows all along its outline
scene.add(new HemisphereLight(0xdfe3ea, 0x4a4643, 1.2))

key.castShadow = true
key.shadow.mapSize.set(2048, 2048)
key.shadow.bias = -0.0005
key.shadow.normalBias = 0.1
Object.assign(key.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 20, far: 160 })

function addLight(color, intensity, x, y, z) {
	const light = new DirectionalLight(color, intensity)
	light.position.set(x, y, z)
	light.target.position.copy(controls.target)
	scene.add(light, light.target)
	return light
}

function createBackdrop() {
	const size = 512
	const c = document.createElement("canvas")
	c.width = c.height = size
	const g = c.getContext("2d")
	const gradient = g.createRadialGradient(size / 2, size * 0.45, 0, size / 2, size / 2, size * 0.7)
	gradient.addColorStop(0, "#45484e")
	gradient.addColorStop(1, "#141518")
	g.fillStyle = gradient
	g.fillRect(0, 0, size, size)
	// A little noise hides the bands that a dark gradient has in 8 bits.
	const image = g.getImageData(0, 0, size, size)
	for (let i = 0; i < image.data.length; i++) if (i % 4 < 3) image.data[i] += Math.random() * 3 - 1
	g.putImageData(image, 0, 0)
	const texture = new CanvasTexture(c)
	texture.colorSpace = SRGBColorSpace
	return texture
}

// ---- hair ----

const atlasUrl = params.get("atlas") // an image URL, or "procedural"
const bodyName = params.get("body") ?? "bust"
const [body, atlas] = await Promise.all([
	bodyName === "bust" ? loadBust() : loadCharacter(bodyName),
	atlasUrl ? loadAtlas(atlasUrl !== "procedural" && atlasUrl) : loadAtlas("/baseColor_1.png", "/normal_1.jpg"),
])
const { field, anchor } = body
const figure = Boolean(body.arms) // a whole upper body, not the bust
const head = field.mesh
const system = createHairSystem(head, { field, atlas })
anchor.add(system.group)
scene.add(body.object)
if (figure) {
	// The shadow has to reach from raised hands to the waist
	Object.assign(key.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50 })
	key.shadow.camera.updateProjectionMatrix()
	key.position.y -= 16
	key.target.position.y -= 16
}

/** The bust, with what a character from character.js has: it turns as a whole, and its hand has no arm. */
async function loadBust() {
	// ponytail: this file also carries 1.2 MB of an older hairstyle; extract the head if page weight matters
	const bust = await loadHead("/HairSilmulation.gltf", "Head")
	const field = createHeadField(bust)
	const hand = createPlainHand()
	const capsules = new Float32Array(hand.count * 8)
	const sides = new Float32Array(hand.flat * 4)
	const lean = [0, 0, 0]
	const drivers = { head: bust.matrixWorld, torso: null, capsules: null, sides: null }
	let blocks = []
	let touch = null
	bust.matrixAutoUpdate = false // pose() places it
	bust.add(hand.object)
	return {
		object: bust,
		anchor: bust,
		field,
		parts: [bust],
		drivers,
		prepare(next) {
			blocks = next
			touch = null
		},
		play(name, side = 1) {
			touch ??= feelHair(blocks, field.body)
			const take = createGesture(name, { touch, center: field.center, side })
			return { take, duration: take.duration }
		},
		pose({ angles = [0, 0, 0], gesture = null, t = 0 } = {}) {
			const playing = Boolean(gesture) && t > 0 && t < gesture.duration
			if (playing) gesture.take.lean(t, lean)
			else lean.fill(0)
			poseHead(
				angles.map((angle, i) => angle + lean[i]),
				bust.matrix
			)
			bust.updateMatrixWorld(true)
			if (playing) gesture.take.at(t, hand.pose)
			hand.show(playing, gesture?.take.side)
			drivers.capsules = playing ? hand.writeCapsules(capsules, bust.matrixWorld) : null
			const { flat, grip } = gesture?.take ?? {}
			drivers.sides = playing && (flat || grip) ? hand.writeSides(sides, bust.matrixWorld, grip) : null
		},
	}
}

const PANELS = "panels" // all three modes side by side
const HANDS = ["none", "auto", ...Object.keys(GESTURES)]
const state = {
	body: bodyName,
	mode: params.get("mode") ?? (figure ? "textured" : PANELS),
	detail: params.has("lod") ? Number(params.get("lod")) : "auto",
	strands: params.get("strands") === "1",
	physics: params.get("physics") !== "0",
	tier: params.get("tier") ?? "auto",
	motion: params.get("motion") ?? (figure ? "look" : "still"),
	...parseWind(params.get("wind")),
	...parseHand(params.get("hand") ?? (figure ? "auto,both" : "")),
	spin: params.has("view") ? false : figure ? params.get("spin") === "1" : params.get("spin") !== "0",
}
const firstStyle = params.get("style") ?? "ponytail"
const config = presetConfig(firstStyle)
// Any setting can come from the URL: hair.html?style=ponytail&length=30&seed=4
for (const key in config) {
	if (!params.has(key)) continue
	const value = params.get(key)
	if (typeof config[key] === "string") config[key] = value
	else if (typeof config[key] === "number" && Number.isFinite(Number(value))) config[key] = Number(value)
}

if (!MOTIONS[state.motion]) throw new Error(`Unknown motion "${state.motion}". Use one of: ${Object.keys(MOTIONS).join(", ")}`)
if (state.physics) createPhysics(system, { tier: state.tier })
showStrands()

/** "3" = 3 m/s, "3,90" = the same from the side: 90 degrees from the front. */
function parseWind(text) {
	const [speed, from] = (text ?? "").split(",").map(parseFloat)
	return { wind: speed || 0, windFrom: Number.isFinite(from) ? from : 60 }
}

/** `options.drape: false` leaves out what takes long, for while a slider is dragged. */
function generateHair(next = config, options) {
	const stats = system.generateHair(next, options)
	body.prepare(system.blocks)
	liked = resolveStyle(next).gesture
	startHand(figure ? 1.2 : 0) // the way over the hair is new
	showStats()
	renderer.shadowMap.needsUpdate = true
	return stats
}

function showStats() {
	const { cards, lodTriangles, ms } = system.stats
	const parts = [`${cards.toLocaleString("en")} cards, ${lodTriangles.map((n) => n.toLocaleString("en")).join(" / ")} triangles (hero / mid / far), built in ${ms.toFixed(0)} ms`]
	const moving = system.physics?.stats
	if (moving?.strands) parts.push(`${moving.strands} strands, ${moving.awake ? `${moving.ms.toFixed(1)} ms per frame in tier ${moving.tier}` : "at rest"}`)
	document.querySelector("#stats").value = parts.join(" \u00b7 ")
}

/** "stroke" = with the left hand, "stroke,right" = with the right one, "auto,both" = what the hairstyle likes, with both in turn. */
function parseHand(text) {
	const [hand = "none", side = "left"] = text.split(",").filter(Boolean)
	if (!HANDS.includes(hand)) throw new Error(`Unknown hand "${hand}". Use one of: ${HANDS.join(", ")}`)
	return { hand, side }
}

// ---- motion ----

const headDrag = createHeadDrag()
const gaze = createGaze()
const angles = [0, 0, 0] // the head as it is shown: yaw, pitch, roll
const moment = { angles, gesture: null, t: 0 } // what body.pose() shows
const moved = [0, 0, 0] // the part of it that comes from the motion, not from pointer or hand
const carried = [0, 0, 0] // what is left of the pose in which a new motion found the head
const gust = new Vector3()
const { drivers } = body // body.pose() fills in everything but the wind
const PAUSE = 2.5 // s between two gestures, for the hair to settle
let time = 0 // s of motion shown so far
let motionStart = 0
let gesture = null // the one that is played, or comes next
let handStart = 0
let liked = "none" // what the hairstyle likes
let asked = null // a gesture that a button wants to see
let hurry = false // something else was chosen while a hand was busy
let turn = 0 // with both hands, they take turns

/** Lets the head motion in `state` begin; the head goes over into it from where it is. */
function startMotion() {
	moved.forEach((angle, i) => (carried[i] = angle))
	motionStart = time
}

/** Lets a hand begin in `wait` seconds: with the gesture that was asked for, or the one in `state`. */
function startHand(wait = 0) {
	const name = asked ?? (state.hand === "auto" ? liked : state.hand)
	const right = state.side === "both" ? turn++ % 2 : state.side === "right"
	handStart = time + wait
	asked = null
	hurry = false
	gesture = name === "none" ? null : body.play(name, right ? -1 : 1)
	for (const button of document.querySelectorAll("#gestures button")) button.ariaPressed = button.value === name
}

/** Lets begin what was chosen: now, or as soon as an arm is back from the gesture before. */
function changeHand() {
	hurry = true
	if (!figure || !gesture || time < handStart || time > handStart + gesture.duration) startHand()
}

/** Everything back to the beginning, hair at rest. */
function restart() {
	time = motionStart = handStart = 0
	carried.fill(0)
	headDrag.release()
	system.physics?.reset()
	animate(0)
}

/** Moves everything on by dt seconds. */
function animate(dt) {
	const step = Math.min(dt, 1 / 20)
	time += step
	const since = time - motionStart
	const yaw = angles[0]
	const pitch = angles[1]
	const roll = angles[2]
	MOTIONS[state.motion](since, moved)
	const pulled = headDrag.update(step)
	if (state.motion !== "look") gaze.look(null)
	const looking = gaze.update(step)
	for (let i = 0; i < 3; i++) {
		moved[i] += carried[i] * (1 - ease(since / 0.4))
		angles[i] = moved[i] + pulled[i] + looking[i]
	}
	if (gesture && time - handStart > gesture.duration + (hurry ? 0.2 : PAUSE)) startHand()
	const t = gesture ? time - handStart : 0
	const turned = angles[0] !== yaw || angles[1] !== pitch || angles[2] !== roll || t > 0
	moment.gesture = gesture
	moment.t = t
	body.pose(moment)
	drivers.wind = state.wind ? windAt(time, state.wind, state.windFrom, gust) : null
	if (system.physics?.update(step, drivers) || turned) renderer.shadowMap.needsUpdate = true
	if (Math.floor(time) !== Math.floor(time - step)) showStats() // once a second
}

const [pointed, ahead] = [new Vector3(), new Vector3()]
// Where the pointer is, half way between camera and head: that is what the head looks at.
stage.addEventListener("pointermove", ({ clientX, clientY }) => {
	const { left, top, width, height } = canvas.getBoundingClientRect()
	pointed.set(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2, 0.5)
	pointed.unproject(camera).sub(camera.position)
	pointed.multiplyScalar(camera.position.distanceTo(controls.target) / 2 / pointed.dot(camera.getWorldDirection(ahead)))
	gaze.look(pointed.add(camera.position))
})
stage.addEventListener("pointerleave", () => gaze.look(null))

// Shift and drag moves the head instead of the camera. Asked before the camera controls get the event.
stage.addEventListener(
	"pointerdown",
	(event) => {
		if (event.target !== canvas || !event.shiftKey) return
		controls.enabled = false
		canvas.setPointerCapture(event.pointerId)
		const drag = ({ movementX, movementY }) => headDrag.drag(movementX, movementY, controls.getAzimuthalAngle())
		const release = () => {
			headDrag.release()
			controls.enabled = true
			canvas.removeEventListener("pointermove", drag)
		}
		canvas.addEventListener("pointermove", drag)
		canvas.addEventListener("lostpointercapture", release, { once: true })
	},
	true
)

// ---- views ----

const WAIST = -57 // cm, just above where a figure ends
const VIEWS = { front: 0, quarter: 45, left: 90, back: 180, right: 270 } // degrees around the head

function setView(name) {
	if (!(name in VIEWS)) throw new Error(`Unknown view "${name}". Use one of: ${Object.keys(VIEWS).join(", ")}`)
	const angle = MathUtils.degToRad(VIEWS[name])
	camera.position.set(Math.sin(angle), 0.05, Math.cos(angle)).multiplyScalar(118).add(controls.target)
	controls.autoRotate = state.spin = false
	controls.update()
	render()
}

/** Applies mode, turntable and window size. */
function layout() {
	const panels = state.mode === PANELS
	document.querySelector("#panels").hidden = !panels
	renderer.setSize(stage.clientWidth, stage.clientHeight, false)
	camera.aspect = stage.clientWidth / (panels ? MODES.length : 1) / stage.clientHeight
	// At zoom 1 the camera sees 63 cm of height at the head. Fit 49 cm of height and 42 cm of width into the viewport; of a figure
	// everything from above the head to the waist, and 60 cm of width, so that elbows fit in. The picture ends above its lower end.
	const height = figure ? MathUtils.clamp(60 / camera.aspect, 84, 114) : Math.max(49, 42 / camera.aspect)
	if (figure) {
		const up = WAIST + height / 2 - controls.target.y
		controls.target.y += up
		camera.position.y += up
	}
	camera.zoom = (63 / height) * Number(params.get("zoom") ?? 1)
	camera.updateProjectionMatrix()
	controls.autoRotate = state.spin
	system.setDetail(state.detail === "auto" ? undefined : state.detail)
	if (!panels) show(state.mode)
	renderer.shadowMap.needsUpdate = true
}

function showStrands() {
	system.setStrands(state.strands ? 30000 : 0)
}

function show(mode) {
	system.setMode(mode)
	for (const part of body.parts) part.receiveShadow = mode !== "curves" // lines cast no shadow, so nothing may be shaded by the cards of another panel
}

function render() {
	if (state.mode !== PANELS) return renderer.render(scene, camera)
	const { clientWidth, clientHeight } = stage
	const width = clientWidth / MODES.length
	renderer.setScissorTest(true)
	// Textured comes first: the shadow map is drawn once, with the hair visible at that moment.
	for (let i = MODES.length - 1; i >= 0; i--) {
		show(MODES[i])
		renderer.setViewport(i * width, 0, width, clientHeight)
		renderer.setScissor(i * width, 0, width, clientHeight)
		renderer.render(scene, camera)
	}
	renderer.setScissorTest(false)
	renderer.setViewport(0, 0, clientWidth, clientHeight)
}

// ---- start ----

/** Head, scalp and hair system all belong to one body, so another one starts afresh. */
function startAfresh(body, style) {
	const next = new URLSearchParams(location.search)
	// Settings in the URL belong to the style it names
	if (style !== firstStyle) for (const key in config) next.delete(key)
	next.set("body", body)
	next.set("style", style)
	location.search = next
}

const controlsPanel = document.querySelector("#controls")
controlsPanel.hidden = params.get("ui") === "0"
const gui = createGui({
	container: controlsPanel,
	config,
	state,
	bodies: ["bust", ...Object.keys(BODIES)],
	modes: [PANELS, ...MODES],
	hands: HANDS,
	onBody: (name) => startAfresh(name, config.style),
	/** A hairstyle comes with the figure it is made for; `body` puts it on another one afterwards. */
	onStyle(name) {
		const preset = presetConfig(name)
		if (preset.wearer !== bodyName) return startAfresh(preset.wearer, name)
		Object.assign(config, preset)
		generateHair()
	},
	onChange: (done) => generateHair(config, { drape: done }),
	onColor: () => system.setColors(config),
	onPhysics(on) {
		if (on) createPhysics(system, { tier: state.tier })
		else system.physics.dispose()
		generateHair()
	},
	onTier(tier) {
		if (system.physics) system.physics.tier = tier
	},
	onTune: () => system.physics?.tune({ stiffness: config.stiffness, hold: config.hold }),
	onMotion: startMotion,
	onHand: changeHand,
	onView: layout,
	onStrands: showStrands,
	onExport: download,
})
if (innerWidth <= 800) gui.close()

if (figure) {
	controls.maxPolarAngle = Math.PI * 0.56 // nobody looks at it from below
	const bar = document.querySelector("#gestures")
	bar.hidden = controlsPanel.hidden
	for (const name of Object.keys(GESTURES)) {
		const button = document.createElement("button")
		button.textContent = button.value = name
		button.onclick = () => {
			asked = name
			changeHand()
		}
		bar.append(button)
	}
}

generateHair()
layout()
const { spin } = state
setView(params.get("view") ?? (figure ? "quarter" : "left"))
state.spin = controls.autoRotate = spin
controls.autoRotateSpeed = 4
addEventListener("resize", layout)

let before
renderer.setAnimationLoop((now) => {
	animate((now - (before ?? now)) / 1000)
	before = now
	controls.update()
	render()
})

async function download() {
	const { exportHair } = await import("./export.js")
	const url = URL.createObjectURL(new Blob([await exportHair(system)], { type: "model/gltf-binary" }))
	Object.assign(document.createElement("a"), { href: url, download: `${config.style}.glb` }).click()
	URL.revokeObjectURL(url)
}

function check(...which) {
	return import("./check.js").then((m) => m.check(window.__hair, ...which))
}

// Handle for the console and for the plan's render checks.
window.__hair = {
	renderer,
	scene,
	camera,
	controls,
	body,
	head,
	field,
	system,
	gui,
	state,
	generateHair,
	resolveStyle,
	setView,
	render,
	animate,
	restart,
	startMotion,
	startHand,
	check,
}
window.__ready = true
