// How far the forearm twists in a gesture, for variants of a style: window.__opt = { style, gesture, side, variants: [{ layer: {...} }] }.
// Evaluated in hair.html?body=...
;(async () => {
	const { STYLES } = await import("/src/hair/styles.js")
	const { system, body, generateHair, renderer } = window.__hair
	const O = Object.assign({ side: 1, variants: [{}] }, window.__opt)
	renderer.setAnimationLoop(null)
	return "\n" + O.variants.map((variant) => {
		generateHair({ style: O.style, layers: STYLES[O.style].layers.map((l) => ({ ...l, ...variant[l.name], ...variant.all })) })
		const gesture = body.play(O.gesture, O.side)
		let [least, most, when, where] = [0, 0, 0, null]
		for (let f = 0; f < gesture.duration * 60; f++) {
			body.pose({ gesture, t: f / 60 })
			const { twist } = gesture.arm.angles
			if (twist < least) [least, when, where] = [twist, f / 60, gesture.arm.fingers[2][0].place.toArray().map((v) => v.toFixed(1)).join(" ")]
			most = Math.max(most, twist)
		}
		body.pose({})
		return `${JSON.stringify(variant).slice(0, 150)}: twist ${least.toFixed(1)} to ${most.toFixed(1)}, least at ${when.toFixed(2)} s of ${gesture.duration.toFixed(2)}, middle finger at ${where}`
	}).join("\n")
})()
