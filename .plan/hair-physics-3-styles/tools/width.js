// How far hair stands off sideways at several heights: median and widest |x| of all guide points there, and the head's own half width.
// Evaluated in hair.html?body=...; window.__opt: style, drape (false = as it grows).
(() => {
	const { system, field, generateHair } = window.__hair
	const O = Object.assign({ style: "long-straight", drape: true }, window.__opt)
	const run = (drape) => {
		system.generateHair({ style: O.style }, { drape })
		return [18, 15, 12, 9, 6, 3, 0, -4, -8].map((y) => {
			const xs = []
			for (const { position } of system.blocks) for (let o = 0; o < position.length; o += 3) if (Math.abs(position[o + 1] - y) < 0.7 && Math.abs(position[o + 2] + 4) < 5) xs.push(Math.abs(position[o]))
			xs.sort((a, b) => a - b)
			let skin = 0
			for (let x = 0; x < 16; x += 0.1) if (field.distance(x, y, -4) < 0) skin = x
			return `y ${y}: head ${skin.toFixed(1)}, hair ${xs.length ? xs[xs.length >> 1].toFixed(1) : "-"} / ${xs.length ? xs[Math.floor(xs.length * 0.97)].toFixed(1) : "-"}`
		})
	}
	const [grown, draped] = [run(false), run(true)]
	return "\n" + grown.map((line, i) => `${line}   draped${draped[i].split(", hair")[1]}`).join("\n")
})()
