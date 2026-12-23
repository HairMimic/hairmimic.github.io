// How long every gesture touches the hair of every style, both hands: seconds, one line per style and gesture. Compare two runs after
// a change of gesture.js or of a style. In hair.html?body=...
;(async () => {
	const { STYLES } = await import("/src/hair/styles.js")
	const { GESTURES } = await import("/src/hair/gesture.js")
	const { body, generateHair, renderer } = window.__hair
	renderer.setAnimationLoop(null)
	return Object.keys(STYLES).flatMap((style) => {
		generateHair({ style })
		return Object.keys(GESTURES).map((name) => `${new URLSearchParams(location.search).get("body")} ${style} ${name} ${[1, -1].map((side) => body.play(name, side).duration.toFixed(2)).join(" ")}`)
	}).join("\n")
})()
