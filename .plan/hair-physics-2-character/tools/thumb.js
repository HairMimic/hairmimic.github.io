// Does the thumb run through the other fingers? Smallest gap between their capsules during each gesture (negative = overlap; flesh gives
// way a little), and when. Evaluated in hair.html?body=..., options: hands, settings (laid over the gesture, for one hand).
;(async () => {
	const T = await import("/src/three.module.js")
	const { GESTURES } = await import("/src/hair/gesture.js")
	const { body, system, renderer, generateHair } = window.__hair
	const O = Object.assign({ hands: Object.keys(GESTURES), settings: [{}] }, window.__opt)
	const styles = { stroke: ["long-waves", "wavy-bob"], comb: ["long-waves"], rake: ["short-curly", "wavy-bob"], tail: ["ponytail"], tuck: ["long-waves", "wavy-bob"] }
	renderer.setAnimationLoop(null)
	const [p, q, a] = [new T.Vector3(), new T.Vector3(), new T.Vector3()]
	const on = (c, k, t, out) => out.fromArray(c, k * 8).lerp(a.fromArray(c, k * 8 + 4), t)
	const thick = (c, k, t) => c[k * 8 + 3] + (c[k * 8 + 7] - c[k * 8 + 3]) * t
	const out = []
	for (const name of O.hands) {
		const own = { ...GESTURES[name] }
		for (const change of O.settings) {
			GESTURES[name] = { ...own, ...change }
			const line = []
			for (const style of styles[name])
				for (const side of [1, -1]) {
					generateHair({ style })
					const gesture = body.play(name, side)
					let best = [Infinity]
					for (let t = 0.5; t < gesture.duration - 0.5; t += 0.05) {
						body.pose({ gesture, t })
						const c = body.drivers.capsules
						for (const k of [17, 18])
							for (let m = 4; m < 16; m++)
								for (let i = 0; i <= 4; i++)
									for (let j = 0; j <= 4; j++) {
										const d = on(c, k, i / 4, p).distanceTo(on(c, m, j / 4, q)) - thick(c, k, i / 4) - thick(c, m, j / 4)
										if (d < best[0]) best = [d, t, k - 15, ["index", "middle", "ring", "little"][Math.floor((m - 4) / 3)] + " " + (((m - 4) % 3) + 1)]
									}
					}
					line.push(`${style} ${side > 0 ? "L" : "R"} ${best[0].toFixed(2)} (thumb ${best[2]}, ${best[3]}, ${best[1].toFixed(1)} s)`)
				}
			out.push(`${name} ${JSON.stringify(change)}: ${line.join("; ")}`)
		}
		GESTURES[name] = own
	}
	return out.join("\n")
})()
