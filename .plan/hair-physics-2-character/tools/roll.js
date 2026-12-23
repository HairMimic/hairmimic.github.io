// Does any bone of an arm jump? The fastest turn of every bone above the hand, in degrees per second, and when, for every gesture and
// both hands. People stay under about 500. Evaluated in hair.html?body=...
;(async () => {
	const { GESTURES } = await import("/src/hair/gesture.js")
	const { body, system, renderer, generateHair } = window.__hair
	const styles = { stroke: ["long-waves", "wavy-bob"], comb: ["long-waves", "wavy-bob"], rake: ["short-curly", "wavy-bob"], tail: ["ponytail", "long-waves"], tuck: ["long-waves", "wavy-bob"] }
	renderer.setAnimationLoop(null)
	const NAMES = ["clavicle", "shoulder", "upper arm 1", "upper arm 2", "forearm 1", "forearm 2", "wrist"]
	const out = []
	for (const name of Object.keys(GESTURES))
		for (const style of styles[name]) {
			generateHair({ style })
			for (const side of [1, -1]) {
				const gesture = body.play(name, side)
				const joints = gesture.arm.joints.slice(0, 7)
				const most = joints.map(() => [0, 0])
				let before = null
				for (let f = 1; f < gesture.duration * 60; f++) {
					body.pose({ gesture, t: f / 60 })
					const now = joints.map(({ turn }) => turn.clone())
					before?.forEach((q, i) => {
						const v = q.angleTo(now[i]) * 57.3 * 60
						if (v > most[i][0]) most[i] = [v, f / 60]
					})
					before = now
				}
				const fast = most.map(([v, t], i) => (v > 450 ? `${NAMES[i]} ${v.toFixed(0)} at ${t.toFixed(2)} s` : "")).filter(Boolean)
				out.push(`${name}, ${style}, ${side > 0 ? "left" : "right"}: ${fast.length ? "FAST " + fast.join("; ") : "calm, at most " + Math.max(...most.map(([v]) => v)).toFixed(0)}`)
			}
		}
	return out.join("\n")
})()
