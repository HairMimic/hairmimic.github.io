// How far a gesture goes, for variants of a style: window.__opt = { style, gesture, variants: [{ layer: {...}, all: {...} }] }, both hands.
// The longer the way, the more hair the hand touches; it ends where the hair does, or where its surface drops away. In hair.html?body=...
;(async () => {
	const { STYLES } = await import("/src/hair/styles.js")
	const { body, generateHair, renderer } = window.__hair
	const O = Object.assign({ variants: [{}], gesture: "stroke" }, window.__opt)
	renderer.setAnimationLoop(null)
	return "\n" + O.variants.map((variant) => {
		generateHair({ style: O.style, ...variant.flat, layers: STYLES[O.style].layers.map((l) => ({ ...l, ...variant.all, ...variant[l.name] })) })
		return `${JSON.stringify(variant).slice(0, 220)}: ` + [1, -1].map((side) => {
			const { duration, take } = body.play(O.gesture, side)
			const y = take.poses.slice(66, -70).map(({ wrist }) => wrist.y)
			return `${side > 0 ? "left" : "right"} ${duration.toFixed(1)} s down to y ${Math.min(...y).toFixed(0)}`
		}).join(", ")
	}).join("\n")
})()
