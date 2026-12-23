// Tries settings of one gesture without touching the code: for each, the worst of what check("character") measures on some styles.
// Evaluated in hair.html?body=..., options: hand, styles, settings (a list of objects that are laid over the gesture).
;(async () => {
	const { GESTURES } = await import("/src/hair/gesture.js")
	const O = Object.assign({ hand: "tail", styles: ["ponytail"], settings: [{}] }, window.__opt)
	window.__hair.renderer.setAnimationLoop(null)
	const own = GESTURES[O.hand]
	for (const name of Object.keys(GESTURES)) if (name !== O.hand) delete GESTURES[name]
	const out = []
	for (const change of O.settings) {
		GESTURES[O.hand] = { ...own, ...change }
		const line = []
		for (const style of O.styles) {
			const report = []
			await window.__hair.check("character", style, report)
			const worst = (part) => Math.max(...report.filter(({ what }) => what.includes(part)).map(({ value }) => value))
			line.push(`${style}: rows ${worst("card rows").toFixed(1)}, fastest ${worst("fastest point").toFixed(0)}, caught ${worst("caught").toFixed(2)}, stretched ${worst("over 5%").toFixed(3)}, elbow ${worst("at most in elbow").toFixed(0)}, flex ${worst("at most in flex").toFixed(0)}`)
		}
		out.push(JSON.stringify(change) + "\n   " + line.join("\n   "))
	}
	return out.join("\n")
})()
