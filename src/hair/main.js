// The hair page: a lit stage, named views, and the generator wired to the URL.
import { CanvasTexture, DirectionalLight, HemisphereLight, MathUtils, PCFSoftShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { createGui } from "./gui.js"
import { createHairSystem, createHeadField, createPhysics, loadAtlas, loadHead, MODES, presetConfig, resolveStyle } from "./index.js"
import { createGesture, createJoints, GESTURES, HAND_CAPSULES, handCapsules } from "./gesture.js"
import { createHandMesh } from "./hand.js"
import { createHeadDrag, ease, MOTIONS, poseHead, windAt } from "./motion.js"

const params = new URLSearchParams(location.search)
const stage = document.querySelector("#stage")
const canvas = document.querySelector("#scene")

// ---- stage (units are centimetres, the face looks along +Z) ----

const renderer = new WebGLRenderer({ canvas, antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false // shadows are drawn only after a rebuild and while something moves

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
addLight(0xffffff, 1.9, -22, 42, -70) // rim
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
// ponytail: this file also carries 1.2 MB of an older hairstyle; extract the head if page weight matters
const [head, atlas] = await Promise.all([
	loadHead("/HairSilmulation.gltf", "Head"),
	atlasUrl ? loadAtlas(atlasUrl !== "procedural" && atlasUrl) : loadAtlas("/baseColor_1.png", "/normal_1.jpg"),
])
const field = createHeadField(head)
const system = createHairSystem(head, { field, atlas })
head.add(system.group)
head.matrixAutoUpdate = false // animate() places it
scene.add(head)

const PANELS = "panels" // all three modes side by side
const state = {
	mode: params.get("mode") ?? PANELS,
	detail: params.has("lod") ? Number(params.get("lod")) : "auto",
	physics: params.get("physics") !== "0",
	tier: params.get("tier") ?? "auto",
	motion: params.get("motion") ?? "still",
	...parseWind(params.get("wind")),
	...parseHand(params.get("hand")),
	spin: params.has("view") ? false : params.get("spin") !== "0",
}
const config = presetConfig(params.get("style") ?? "ponytail")
// Any setting can come from the URL: hair.html?style=ponytail&length=30&seed=4
for (const key in config) {
	if (!params.has(key)) continue
	const value = params.get(key)
	if (typeof config[key] === "string") config[key] = value
	else if (typeof config[key] === "number" && Number.isFinite(Number(value))) config[key] = Number(value)
}

if (!MOTIONS[state.motion]) throw new Error(`Unknown motion "${state.motion}". Use one of: ${Object.keys(MOTIONS).join(", ")}`)
if (state.physics) createPhysics(system, { tier: state.tier })

/** "3" = 3 m/s, "3,90" = the same from the side: 90 degrees from the front. */
function parseWind(text) {
	const [speed, from] = (text ?? "").split(",").map(parseFloat)
	return { wind: speed || 0, windFrom: Number.isFinite(from) ? from : 60 }
}

/** `options.drape: false` leaves out what takes long, for while a slider is dragged. */
function generateHair(next = config, options) {
	const stats = system.generateHair(next, options)
	startHand() // the way over the hair is new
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

/** "stroke" = with the left hand, "stroke,right" = with the right one. */
function parseHand(text) {
	const [hand = "none", side = "left"] = (text ?? "").split(",").filter(Boolean)
	if (hand !== "none" && !GESTURES[hand]) throw new Error(`Unknown hand "${hand}". Use one of: none, ${Object.keys(GESTURES).join(", ")}`)
	return { hand, side }
}

// ---- motion ----

const headDrag = createHeadDrag()
const joints = createJoints()
const capsules = new Float32Array(HAND_CAPSULES * 8)
const handMesh = createHandMesh()
head.add(handMesh.object)
const angles = [0, 0, 0] // the head as it is shown: yaw, pitch, roll
const moved = [0, 0, 0] // the part of it that comes from the motion, not from pointer or hand
const carried = [0, 0, 0] // what is left of the pose in which a new motion found the head
const gust = new Vector3()
const press = new Vector3()
const drivers = { head: head.matrixWorld, wind: null, capsules: null, side: null, flat: HAND_CAPSULES - 1 }
const PAUSE = 2.5 // s between two strokes, for the hair to settle
let time = 0 // s of motion shown so far
let motionStart = 0
let gesture = null
let handStart = 0

/** Lets the head motion in `state` begin; the head goes over into it from where it is. */
function startMotion() {
	moved.forEach((angle, i) => (carried[i] = angle))
	motionStart = time
}

/** Lets the hand in `state` begin. Its way depends on the hairstyle. */
function startHand() {
	handStart = time
	gesture = state.hand === "none" ? null : createGesture(state.hand, { points: system.blocks.map(({ position }) => position), field, side: state.side === "right" ? -1 : 1 })
}

/** Places the hand for this moment, on the head, and returns how far the head leans towards it. */
function moveHand() {
	const t = gesture && (time - handStart) % (gesture.duration + PAUSE)
	const touches = Boolean(gesture?.at(t, joints))
	handMesh.show(touches ? joints : null)
	drivers.capsules = touches ? capsules : null
	drivers.side = touches && joints.flat ? press : null
	return touches ? gesture.lean(t) : 0
}

/** Hands the capsules over in the space of the world, once the head is where it belongs. */
function handToWorld() {
	if (!drivers.capsules) return
	handCapsules(joints, undefined, capsules)
	for (let o = 0; o < capsules.length; o += 4) gust.fromArray(capsules, o).applyMatrix4(head.matrixWorld).toArray(capsules, o)
	press.copy(joints.press).transformDirection(head.matrixWorld)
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
	const [yaw, pitch, roll] = angles
	MOTIONS[state.motion](since, moved)
	const pulled = headDrag.update(step)
	for (let i = 0; i < 3; i++) {
		moved[i] += carried[i] * (1 - ease(since / 0.4))
		angles[i] = moved[i] + pulled[i]
	}
	angles[2] += moveHand()
	const turned = angles[0] !== yaw || angles[1] !== pitch || angles[2] !== roll
	poseHead(angles, head.matrix)
	head.updateMatrixWorld(true)
	handToWorld()
	drivers.wind = state.wind ? windAt(time, state.wind, state.windFrom, gust) : null
	if (system.physics?.update(step, drivers) || turned) renderer.shadowMap.needsUpdate = true
	if (Math.floor(time) !== Math.floor(time - step)) showStats() // once a second
}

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
	// At zoom 1 the camera sees 63 cm of height at the head. Fit 49 cm of height and 42 cm of width into the viewport.
	camera.zoom = Math.min(63 / 49, (63 / 42) * camera.aspect) * Number(params.get("zoom") ?? 1)
	camera.updateProjectionMatrix()
	controls.autoRotate = state.spin
	system.setDetail(state.detail === "auto" ? undefined : state.detail)
	if (!panels) show(state.mode)
	renderer.shadowMap.needsUpdate = true
}

function show(mode) {
	system.setMode(mode)
	head.receiveShadow = mode !== "curves" // lines cast no shadow, so nothing may be shaded by the cards of another panel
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

const controlsPanel = document.querySelector("#controls")
controlsPanel.hidden = params.get("ui") === "0"
const gui = createGui({
	container: controlsPanel,
	config,
	state,
	modes: [PANELS, ...MODES],
	onStyle(name) {
		Object.assign(config, presetConfig(name))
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
	onHand: startHand,
	onView: layout,
	onExport: download,
})
if (innerWidth <= 800) gui.close()

generateHair()
layout()
const { spin } = state
setView(params.get("view") ?? "left")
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

function check(part, style) {
	return import("./check.js").then((m) => m.check(window.__hair, part, style))
}

// Handle for the console and for the plan's render checks.
window.__hair = { renderer, scene, camera, controls, head, field, system, gui, state, generateHair, resolveStyle, setView, render, animate, restart, startMotion, startHand, check }
window.__ready = true
