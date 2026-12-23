// The control panel of the hair page.
import GUI from "three/addons/libs/lil-gui.module.min.js"
import { MOTIONS } from "./motion.js"
import { TIER_NAMES } from "./physics.js"
import { STYLES } from "./styles.js"

const RANGES = {
	length: [1, 70, 0.5],
	density: [0.2, 10, 0.1],
	curl: [0, 2, 0.05],
	wave: [0, 5, 0.05],
	clumpSize: [0.3, 8, 0.1],
	gravity: [0, 3, 0.05],
	randomness: [0, 1, 0.01],
}

/**
 * config   flat style settings, edited in place
 * state    { body, mode, spin, detail, physics, tier, wind, windFrom, motion, hand, side }, edited in place
 * bodies, modes, hands   what there is to choose from; onBody another body
 * onStyle  another preset was chosen; must refill `config`
 * onChange a setting that needs a rebuild: gets false while a slider is dragged and true once it is released
 * onColor  a setting that does not; onView mode, turntable or detail
 * onPhysics   physics was switched on or off; onTier another tier; onTune stiffness or hold
 * onMotion    another head motion; onHand another gesture or side
 */
export function createGui({ container, config, state, bodies, modes, hands, onBody, onStyle, onChange, onColor, onView, onPhysics, onTier, onTune, onMotion, onHand, onExport }) {
	const gui = new GUI({ container, title: "Hair cards" })
	const refresh = () => gui.controllersRecursive().forEach((c) => c.updateDisplay())

	gui.add(state, "body", bodies).onChange(onBody)
	gui.add(config, "style", Object.keys(STYLES)).onChange((name) => {
		onStyle(name)
		refresh()
	})
	gui.add(state, "mode", modes).onChange(onView)
	gui.add(state, "spin").name("turntable").onChange(onView)
	gui.add(state, "detail", { auto: "auto", hero: 0, mid: 1, far: 2 }).onChange(onView)

	const physics = gui.addFolder("Physics")
	physics.add(state, "physics").name("on").onChange(onPhysics)
	physics.add(state, "tier", ["auto", ...TIER_NAMES]).onChange(onTier)
	physics.add(config, "stiffness", 0.2, 3, 0.05).onChange(onTune)
	physics.add(config, "hold", 0, 3, 0.05).onChange(onTune)
	physics.add(state, "wind", 0, 12, 0.1).name("wind (m/s)")
	physics.add(state, "windFrom", 0, 360, 5).name("from (degrees)")
	physics.add(state, "motion", Object.keys(MOTIONS)).name("head (or shift-drag)").onChange(onMotion)
	physics.add(state, "hand", hands).onChange(onHand)
	physics.add(state, "side", ["left", "right", "both"]).onChange(onHand)

	const shape = gui.addFolder("Shape")
	const slider = (key, range) =>
		shape
			.add(config, key, ...range)
			.onChange(() => onChange(false))
			.onFinishChange(() => onChange(true))
	for (const [key, range] of Object.entries(RANGES)) slider(key, range)
	shape.add(config, "roots", ["poisson", "jittered"]).onChange(() => onChange(true))
	slider("seed", [1, 99, 1])

	const colour = gui.addFolder("Colour")
	colour.addColor(config, "rootColor").name("root").onChange(onColor)
	colour.addColor(config, "tipColor").name("tip").onChange(onColor)
	colour.add(config, "shine", 0, 3, 0.05).onChange(onColor)

	gui.add({ onExport }, "onExport").name("Export GLB")
	return gui
}
