// How fast an arm moves during a gesture, every 0.1 s: wrist and elbow in cm/s, turn of the hand, of the wrist joint and of the fastest
// finger joint in degrees per second. People who stroke their hair stay under about 80 cm/s, 250 degrees/s for the hand and 300 for a
// finger. Evaluated in hair.html?body=..., options in window.__opt: style, hand, side, every (frames), short.
;(async () => {
	const T = await import("/src/three.module.js")
	const { body, system, generateHair, renderer } = window.__hair
	const O = Object.assign({ style: "long-waves", hand: "stroke", side: 1, every: 6 }, window.__opt)
	renderer.setAnimationLoop(null)
	generateHair({ style: O.style })
	body.prepare(system.blocks)
	const gesture = body.play(O.hand, O.side)
	const { arm } = gesture
	const deg = 180 / Math.PI
	const joints = arm.fingers.flat()
	const now = () => ({ wrist: arm.wrist.place.clone(), elbow: arm.elbow.place.clone(), hand: arm.wrist.turn.clone(), bend: arm.wrist.q.clone(), fingers: joints.map(({ q }) => q.clone()) })
	const out = [`${O.style}, ${O.hand}, side ${O.side}, ${gesture.duration.toFixed(2)} s`, "   t |  wrist  elbow cm/s |  hand  wrist finger deg/s"]
	const most = [0, 0, 0, 0, 0]
	body.pose({ gesture, t: 1 / 60 })
	let before = now()
	let row = [0, 0, 0, 0, 0]
	for (let f = 2; f < gesture.duration * 60; f++) {
		body.pose({ gesture, t: f / 60 })
		const next = now()
		const v = [next.wrist.distanceTo(before.wrist), next.elbow.distanceTo(before.elbow), next.hand.angleTo(before.hand) * deg, next.bend.angleTo(before.bend) * deg, Math.max(...next.fingers.map((q, i) => q.angleTo(before.fingers[i]) * deg))].map((d) => d * 60)
		v.forEach((x, i) => {
			row[i] = Math.max(row[i], x)
			most[i] = Math.max(most[i], x)
		})
		before = next
		if (f % O.every) continue
		out.push(`${(f / 60).toFixed(2).padStart(5)}| ${row.slice(0, 2).map((x) => x.toFixed(0).padStart(6)).join("")}       | ${row.slice(2).map((x) => x.toFixed(0).padStart(6)).join("")}`)
		row = [0, 0, 0, 0, 0]
	}
	out.push(`most: wrist ${most[0].toFixed(0)} and elbow ${most[1].toFixed(0)} cm/s; hand ${most[2].toFixed(0)}, wrist ${most[3].toFixed(0)}, finger ${most[4].toFixed(0)} degrees/s`)
	return O.short ? out[0] + ": " + out.at(-1) : out.join("\n")
})()
