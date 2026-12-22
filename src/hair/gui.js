// The control panel of the hair page.
import GUI from "three/addons/libs/lil-gui.module.min.js"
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
 * state    { mode, spin, detail, wind }, edited in place
 * onStyle  another preset was chosen; must refill `config`
 * onChange a setting that needs a rebuild; onColor one that does not; onView mode, turntable or detail
 */
export function createGui({ container, config, state, modes, onStyle, onChange, onColor, onView, onExport }) {
	const gui = new GUI({ container, title: "Hair cards" })
	const refresh = () => gui.controllersRecursive().forEach((c) => c.updateDisplay())

	gui.add(config, "style", Object.keys(STYLES)).onChange((name) => {
		onStyle(name)
		refresh()
	})
	gui.add(state, "mode", modes).onChange(onView)
	gui.add(state, "spin").name("turntable").onChange(onView)
	gui.add(state, "detail", { auto: "auto", hero: 0, mid: 1, far: 2 }).onChange(onView)

	gui.add(state, "wind", 0, 6, 0.1)

	const shape = gui.addFolder("Shape")
	for (const [key, range] of Object.entries(RANGES)) shape.add(config, key, ...range).onChange(onChange)
	shape.add(config, "roots", ["poisson", "jittered"]).onChange(onChange)
	shape.add(config, "seed", 1, 99, 1).onChange(onChange)

	const colour = gui.addFolder("Colour")
	colour.addColor(config, "rootColor").name("root").onChange(onColor)
	colour.addColor(config, "tipColor").name("tip").onChange(onColor)
	colour.add(config, "shine", 0, 3, 0.05).onChange(onColor)

	gui.add({ onExport }, "onExport").name("Export GLB")
	return gui
}
