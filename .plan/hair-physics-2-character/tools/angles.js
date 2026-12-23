// How the arm is bent along the way of every gesture, as performed: with the head leaning. One line per place, for the table in
// 05a-hand/DESIGN.md. Also the extremes over the whole contact and over all styles. Evaluated in hair.html?body=..., options: styles.
;(async () => {
	const { GESTURES } = await import("/src/hair/gesture.js")
	const { LIMITS } = await import("/src/hair/arm.js")
	const { body, system, field, generateHair, renderer } = window.__hair
	const O = Object.assign({ styles: { stroke: "long-waves", comb: "long-waves", rake: "short-curly", tail: "ponytail", tuck: "long-waves" }, side: 1 }, window.__opt)
	renderer.setAnimationLoop(null)
	const out = []
	for (const name of Object.keys(GESTURES)) {
		generateHair({ style: O.styles[name] })
		body.prepare(system.blocks)
		const gesture = body.play(name, O.side)
		const { take, arm } = gesture
		const start = 1.1 - 0.25
		const over = GESTURES[name].home ? take.way.length / GESTURES[name].speed : take.duration
		const show = (t) => {
			body.pose({ gesture, t })
			const { flex, aside, twist, elbow, mended } = arm.angles
			return [flex, aside, twist, elbow, mended]
		}
		const places = Array.from({ length: 7 }, (_, i) => start + 0.3 + ((over - (GESTURES[name].home ? 0.35 : 0.75)) * i) / 6)
		for (const t of places) {
			const a = show(t)
			const at = arm.fingers[2][0].place.clone().sub(field.center)
			out.push(`${name}|${t.toFixed(2)}|${at.toArray().map((v) => v.toFixed(0)).join(" ")}|${a.slice(0, 4).map((v) => v.toFixed(0)).join("|")}`)
		}
		const most = [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]]
		for (const style of ["long-waves", "wavy-bob", "short-curly", "ponytail", "afro-fade"])
			for (const side of [1, -1]) {
				generateHair({ style })
				body.prepare(system.blocks)
				const g = body.play(name, side)
				for (let t = 0.9; t < g.duration - 0.9; t += 1 / 30) {
					body.pose({ gesture: g, t })
					const { flex, aside, twist, elbow, mended } = g.arm.angles
					;[flex, aside, twist, elbow, mended].forEach((v, i) => (most[i] = [Math.min(most[i][0], v), Math.max(most[i][1], v)]))
				}
			}
		out.push(`${name}|extremes in all styles, both hands||${most.slice(0, 4).map((m) => m.map((v) => v.toFixed(0)).join("..")).join("|")}|mended ${most[4][1].toFixed(0)}`)
	}
	out.push(`limits|||${LIMITS.flex.join("..")}|${LIMITS.aside.join("..")}|${LIMITS.twist.join("..")}|${LIMITS.elbow.join("..")}`)
	return out.join("\n")
})()
