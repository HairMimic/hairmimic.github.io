// The control panel of the hair page.
import GUI from "three/addons/libs/lil-gui.module.min.js"
import { MOTIONS } from "./motion.js"
import { TIER_NAMES } from "./physics.js"
import { presetConfig, STYLES } from "./styles.js"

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
 * state    { body, mode, spin, detail, strands, physics, tier, wind, windFrom, motion, hand, side }, edited in place
 * bodies, modes, hands   what there is to choose from; onBody another body
 * onStyle  another preset was chosen; must refill `config`, and may load the figure it is made for
 * onChange a setting that needs a rebuild: gets false while a slider is dragged and true once it is released
 * onColor  a setting that does not; onView mode, turntable or detail; onStrands thin strands on or off
 * onPhysics   physics was switched on or off; onTier another tier; onTune stiffness or hold
 * onMotion    another head motion; onHand another gesture or side
 */
export function createGui({
	container,
	config,
	state,
	bodies,
	modes,
	hands,
	onBody,
	onStyle,
	onChange,
	onColor,
	onView,
	onStrands,
	onPhysics,
	onTier,
	onTune,
	onMotion,
	onHand,
	onExport,
}) {
	const gui = new GUI({ container, title: "Hair cards" })
	const refresh = () => gui.controllersRecursive().forEach((c) => c.updateDisplay())

	gui.add(state, "body", bodies).onChange(onBody)
	// Grouped by who wears them. The menu goes by the number of an option, so its list is in the order of the groups.
	const wornBy = (wearer) => Object.keys(STYLES).filter((name) => presetConfig(name).wearer === wearer)
	const groups = { Women: wornBy("woman"), Men: wornBy("man") }
	const styles = gui.add(config, "style", Object.values(groups).flat()).onChange((name) => {
		onStyle(name)
		refresh()
	})
	for (const label in groups) {
		const group = document.createElement("optgroup")
		group.label = label
		group.append(...[...styles.$select.options].filter(({ text }) => groups[label].includes(text)))
		styles.$select.append(group)
	}
	styles.updateDisplay()
	gui.add(state, "mode", modes).onChange(onView)
	gui.add(state, "spin").name("turntable").onChange(onView)
	gui.add(state, "detail", { auto: "auto", hero: 0, mid: 1, far: 2 }).onChange(onView)
	gui.add(state, "strands").name("thin strands").onChange(onStrands)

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
