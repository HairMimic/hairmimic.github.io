// Test bench for solver.js: builds strands from the real page, moves head or hand, measures, draws filmstrips.
// Evaluated inside hair.html by run.sh; options arrive in window.__opt. Skinning runs on the CPU here, only to look at it.
const { renderer, scene, camera, head, field, system, generateHair, setView } = window.__hair
renderer.setAnimationLoop(null)
const T3 = await import("/src/three.module.js")
const { buildCards } = await import("/src/hair/cards.js")
const O = Object.assign({ style: "long", test: "rest", n: 8, hz: 60, view: "left", spacing: 2.2, tol: 6 }, window.__opt)
const P = Object.assign(
	{
		bendRoot: 9,
		bendTip: 3.5,
		holdRoot: 1.6,
		holdTip: 0.35,
		air: 1.2,
		follow: 1.5,
		visc: 25,
		keep: 0.6,
		muHead: 0.15,
		stretch: 1.05,
		muAlong: 0.12,
		muAcross: 0.5,
		grip: 150,
		depen: 150,
		direct: true,
		hairFriction: 4,
		hairPush: 60,
		crowd: 3,
		maxTurn: 14,
	},
	O.P
)
const LONG = {
	style: "custom",
	length: 44,
	density: 1.25,
	wave: 0.9,
	curl: 0.35,
	clumpSize: 1.9,
	gravity: 1,
	randomness: 0.3,
	seed: 1,
	rootColor: "#1b110b",
	tipColor: "#4b3020",
	shine: 1,
	cap: [0, 1],
	layers: [
		{
			name: "under",
			path: "fall",
			region: { inside: [0.8], azimuth: [62, 180] },
			length: 0.95,
			density: 0.9,
			samples: 26,
			lift: 0.7,
			stand: 0.08,
			stiffness: 2,
			sweep: 0.35,
			curl: 1,
			pitch: 18,
			wave: 1,
			waveLength: 15,
			waveStart: 0.3,
			clump: 0.45,
			width: 2.1,
			taper: [0.6, 1, 0.4],
			roll: 0.15,
			tiles: ["dense", "lock", "dense"],
		},
		{
			name: "top",
			path: "fall",
			region: { inside: [0.6], azimuth: [30, 180] },
			samples: 26,
			lift: 1.5,
			stand: 0.15,
			stiffness: 2.2,
			sweep: 0.45,
			curl: 1,
			pitch: 17,
			wave: 1,
			waveLength: 14,
			waveStart: 0.3,
			clump: 0.5,
			width: 1.8,
			taper: [0.5, 1, 0.4],
			roll: 0.2,
			tiles: ["dense", "lock", "streaks", "lock"],
		},
		{
			name: "wisps",
			path: "fall",
			region: { inside: [1.5], azimuth: [40, 180] },
			density: 0.18,
			samples: 26,
			lift: 1.9,
			stand: 0.2,
			stiffness: 2.4,
			sweep: 0.4,
			curl: 2,
			pitch: 15,
			wave: 1.4,
			waveLength: 13,
			clump: 0.2,
			width: 1.2,
			tiles: ["strands", "loose"],
		},
	],
}
const lit = O.lit // test for the dark hair below the jaw, see DESIGN 13
generateHair(O.style === "long" ? LONG : { ...{ style: O.style } })
const mesh = system.textured.levels[0].object
if (lit) {
	const { occlude } = await import("/src/hair/cards.js")
	for (const b of system.blocks) {
		if (lit !== "open" && b.layer.path === "fall")
			for (let o = 0; o < b.normal.length; o += 3) {
				// below the jaw "outwards" is away from the neck, not away from the head's centre
				const y = b.position[o + 1],
					f = Math.max(0, Math.min(1, (6 - y) / 10)),
					x = b.position[o],
					z = b.position[o + 2] + 6,
					l = Math.hypot(x, z) || 1
				const n = [b.normal[o] * (1 - f) + (x / l) * f, b.normal[o + 1] * (1 - f), b.normal[o + 2] * (1 - f) + (z / l) * f],
					m = Math.hypot(...n)
				for (let c = 0; c < 3; c++) b.normal[o + c] = n[c] / m
			}
	}
	occlude(system.blocks)
	if (lit !== "normals") for (const b of system.blocks) b.open.fill(1)
}
buildCards(system.blocks, { tolerance: O.tol }, mesh.geometry)
system.setDetail(0)
system.setMode("textured")

// ---- strands: one per clump centre of every loose layer, smoothed and evenly spaced ----
const strands = [],
	of = []
system.blocks.forEach((b, k) => {
	of[k] = new Int32Array(b.count).fill(-1)
	if (b.layer.path !== "fall" && b.layer.path !== "tail") return
	const at = new Map()
	for (let g = 0; g < b.count; g++) {
		if (b.clump[g] !== g) continue
		const n = b.samples,
			src = b.position.subarray(g * n * 3, (g + 1) * n * 3),
			smooth = new Float32Array(n * 3),
			w = O.smooth ?? 1
		for (let j = 0; j < n; j++)
			for (let c = 0; c < 3; c++) {
				const r = Math.min(w, j, n - 1 - j)
				let s = 0
				for (let i = -r; i <= r; i++) s += src[(j + i) * 3 + c]
				smooth[j * 3 + c] = s / (2 * r + 1)
			}
		const len = [0]
		for (let j = 1; j < n; j++) len.push(len[j - 1] + Math.hypot(smooth[j * 3] - smooth[j * 3 - 3], smooth[j * 3 + 1] - smooth[j * 3 - 2], smooth[j * 3 + 2] - smooth[j * 3 - 1]))
		const m = Math.max(4, Math.min(26, Math.round(len[n - 1] / O.spacing) + 1)),
			p = new Float32Array(m * 3)
		for (let i = 0, j = 0; i < m; i++) {
			const t = (i / (m - 1)) * len[n - 1]
			while (j < n - 2 && len[j + 1] < t) j++
			const f = (t - len[j]) / (len[j + 1] - len[j])
			for (let c = 0; c < 3; c++) p[i * 3 + c] = smooth[j * 3 + c] + (smooth[j * 3 + 3 + c] - smooth[j * 3 + c]) * f
		}
		at.set(g, strands.length)
		strands.push({ p, thick: O.thick ?? 0.4, layer: b.layer.name })
	}
	for (let g = 0; g < b.count; g++) of[k][g] = at.get(b.clump[g])
})
const tS = performance.now(),
	sdf = meshSdf(head.geometry, O.cell ?? 0.8),
	sdfMs = performance.now() - tS
const sim = makeSim(strands, sdf, P)

// ---- cards follow strands (on the CPU here, only to look at it) ----
const geo = mesh.geometry
let pos0 = geo.attributes.position.array.slice(),
	nor0 = geo.attributes.normal.array.slice(),
	str0 = geo.attributes.strand.array.slice()
const rows = geo.index.count
	? (() => {
			let r = 0
			const tri = geo.userData.triangles
			return tri / 2 + geo.userData.cards
		})()
	: 0
const bind = new Float32Array(rows).fill(-1),
	cardOf = new Int32Array(rows)
{
	let card = -1,
		k = 0,
		g = -1
	for (let r = 0; r < rows; r++) {
		if (geo.attributes.uv.array[r * 4] === 0) {
			card++
			g++
			while (g >= system.blocks[k].count) {
				k++
				g = 0
			}
		}
		cardOf[r] = card
		const s = of[k][g]
		if (s < 0) continue
		const a = sim.start[s],
			e = sim.start[s + 1],
			c = [0, 1, 2].map((i) => (pos0[r * 6 + i] + pos0[r * 6 + 3 + i]) / 2)
		let best = 1e9
		for (let i = a; i < e - 1; i++) {
			const o = i * 3,
				d = [0, 1, 2].map((j) => sim.y[o + 3 + j] - sim.y[o + j]),
				t = Math.max(0, Math.min(1, d.reduce((q, w, j) => q + w * (c[j] - sim.y[o + j]), 0) / sim.L[i] ** 2)),
				D = Math.hypot(...d.map((w, j) => sim.y[o + j] + w * t - c[j]))
			if (D < best) {
				best = D
				bind[r] = i + Math.min(t, 0.9999)
			}
		}
	}
}
const rot = (q, o, x, y, z) => {
	const a = q[o],
		b = q[o + 1],
		c = q[o + 2],
		w = q[o + 3],
		u = 2 * (b * z - c * y),
		v = 2 * (c * x - a * z),
		t = 2 * (a * y - b * x)
	return [x + w * u + b * t - c * v, y + w * v + c * u - a * t, z + w * t + a * v - b * u]
}
function skin(caps, pushed = true) {
	sim.frames()
	const { position, normal, strand } = geo.attributes
	let inside = 0,
		tested = 0,
		still = 0
	for (let r = 0; r < rows; r++) {
		if (bind[r] < 0) continue
		const i = Math.floor(bind[r]),
			f = bind[r] - i,
			c = [0, 1, 2].map((k) => (pos0[r * 6 + k] + pos0[r * 6 + 3 + k]) / 2)
		const turn = (v) => {
			const a = rot(sim.q, i * 4, ...v),
				b = rot(sim.q, i * 4 + 4, ...v)
			return a.map((w, k) => w + (b[k] - w) * f)
		}
		const A = rot(sim.q, i * 4, c[0] - sim.y[i * 3], c[1] - sim.y[i * 3 + 1], c[2] - sim.y[i * 3 + 2]),
			B = rot(sim.q, i * 4 + 4, c[0] - sim.y[i * 3 + 3], c[1] - sim.y[i * 3 + 4], c[2] - sim.y[i * 3 + 5])
		let C = [0, 1, 2].map((k) => (sim.x[i * 3 + k] + A[k]) * (1 - f) + (sim.x[i * 3 + 3 + k] + B[k]) * f)
		if (caps) {
			let hit = false
			tested++
			for (let m = 0; m < caps.length; m += 8) {
				const d = [0, 1, 2].map((k) => caps[m + 4 + k] - caps[m + k]),
					t = Math.max(0, Math.min(1, d.reduce((q, w, k) => q + w * (C[k] - caps[m + k]), 0) / d.reduce((q, w) => q + w * w, 0))),
					n = d.map((w, k) => C[k] - caps[m + k] - w * t),
					l = Math.hypot(...n),
					R = caps[m + 3] + (caps[m + 7] - caps[m + 3]) * t
				if (caps.side && m / 8 < caps.flat) {
					const a = n.reduce((q, w, k) => q + w * caps.side[k], 0),
						f = n.reduce((q, w, k) => q + (w - a * caps.side[k]) ** 2, 0) / (R * R * 1.7),
						D = f < 1 && a > -3 ? R * Math.sqrt(1 - f) + 0.05 - a : 0
					if (D > 0.1) hit = true
					if (pushed && D > 0) C = C.map((w, k) => w + caps.side[k] * D)
					continue
				}
				if (l < R - 0.05) hit = true
				if (pushed && l < R + 0.1) C = C.map((w, k) => w + (n[k] / l) * (R + 0.1 - l))
			}
			if (hit) inside++
			if (hit && pushed) {
				for (let m = 0; m < caps.length; m += 8) {
					const d = [0, 1, 2].map((k) => caps[m + 4 + k] - caps[m + k]),
						t = Math.max(0, Math.min(1, d.reduce((q, w, k) => q + w * (C[k] - caps[m + k]), 0) / d.reduce((q, w) => q + w * w, 0))),
						l = Math.hypot(...d.map((w, k) => C[k] - caps[m + k] - w * t))
					if (l < caps[m + 3] + (caps[m + 7] - caps[m + 3]) * t - 0.05) {
						still++
						break
					}
				}
			}
		}
		for (let e = 0; e < 2; e++) {
			const v = r * 6 + e * 3,
				off = turn([pos0[v] - c[0], pos0[v + 1] - c[1], pos0[v + 2] - c[2]])
			for (let k = 0; k < 3; k++) position.array[v + k] = C[k] + off[k]
			normal.array.set(turn([nor0[v], nor0[v + 1], nor0[v + 2]]), v)
			strand.array.set(turn([str0[v], str0[v + 1], str0[v + 2]]), v)
		}
	}
	position.needsUpdate = normal.needsUpdate = strand.needsUpdate = true
	return { inside, tested, still }
}

if (O.drape) {
	// let hair fall onto the shoulders once; that pose becomes the style
	sim.free()
	const t0 = performance.now()
	for (let i = 0; i < O.drape * 60; i++) {
		sim.step(8, 1 / 480, null, null, null, [0, 0, 0])
		if (i < O.drape * 45) for (let k = 0; k < sim.v.length; k++) sim.v[k] *= 0.93
	}
	skin(null)
	sim.rebase()
	pos0 = geo.attributes.position.array.slice()
	nor0 = geo.attributes.normal.array.slice()
	str0 = geo.attributes.strand.array.slice()
	O.drapeMs = Math.round(performance.now() - t0)
}

// ---- a left hand made of capsules on the +X side; two gestures ----
const hullAt = (y, z) => {
	const c = []
	for (let i = 0; i < sim.N; i++) {
		const o = i * 3
		if (Math.abs(sim.y[o + 1] - y) < 2.5 && Math.abs(sim.y[o + 2] - z) < 2.5 && sim.y[o] > 0) c.push(sim.y[o])
	}
	c.sort((a, b) => a - b)
	let body = 26
	while (body > 0 && sdf(body, y, z) > 0.9) body -= 0.3
	if (!O.blind && body > 0) c.push(...Array(1 + (c.length >> 3)).fill(body + 1))
	c.sort((a, b) => a - b)
	const hair = c.length ? c[Math.floor(c.length * 0.9)] : 0
	return O.blind ? hair : Math.max(hair, body > 0 ? body + 1 : 0)
}
const Y0 = 20,
	Z0 = 6,
	NY = 29,
	NZ = 14,
	hullT = new Float32Array(NY * NZ)
for (let j = 0; j < NY; j++) for (let k = 0; k < NZ; k++) hullT[j * NZ + k] = hullAt(Y0 - j * 2, Z0 - k * 2)
for (let pass = 0; pass < 4; pass++) {
	const c = hullT.slice()
	for (let j = 0; j < NY; j++)
		for (let k = 0; k < NZ; k++) {
			let s = 0,
				w = 0
			for (let a = -1; a < 2; a++)
				for (let b = -1; b < 2; b++) {
					const v = c[Math.max(0, Math.min(NY - 1, j + a)) * NZ + Math.max(0, Math.min(NZ - 1, k + b))]
					if (v > 0) {
						s += v
						w++
					}
				}
			hullT[j * NZ + k] = w ? s / w : 0
		}
}
function bilinear(table, y, z) {
	const j = Math.max(0, Math.min(NY - 1.001, (Y0 - y) / 2)),
		k = Math.max(0, Math.min(NZ - 1.001, (Z0 - z) / 2)),
		a = Math.floor(j),
		b = Math.floor(k),
		f = j - a,
		g = k - b
	const v = (m, n) => table[m * NZ + n]
	return (v(a, b) * (1 - g) + v(a, b + 1) * g) * (1 - f) + (v(a + 1, b) * (1 - g) + v(a + 1, b + 1) * g) * f
}
const hull = (y, z = -5) => bilinear(hullT, y, z)
// Outer skin with a look-ahead of 6 cm down the path, smoothed but never below the real skin.
const skinT = new Float32Array(NY * NZ)
for (let j = 0; j < NY; j++)
	for (let k = 0; k < NZ; k++) {
		let x = 26
		while (x > 0 && sdf(x, Y0 - j * 2, Z0 - k * 2) > 0) x -= 0.1
		skinT[j * NZ + k] = x
	}
const aheadT = skinT.map((_, i) => Math.max(...[0, 1, 2, 3].map((d) => skinT[Math.min(NY - 1, Math.floor(i / NZ) + d) * NZ + (i % NZ)])))
for (let pass = 0; pass < 3; pass++) {
	const c = aheadT.slice()
	for (let j = 1; j < NY - 1; j++)
		for (let k = 0; k < NZ; k++) aheadT[j * NZ + k] = Math.max(skinT[j * NZ + k], (c[(j - 1) * NZ + k] + 2 * c[j * NZ + k] + c[(j + 1) * NZ + k]) / 4)
}
const clear = (y, z) => bilinear(aheadT, y, z)
const FINGERS = [
	[-3.0, 8.0, 0.8],
	[-1.0, 8.9, 0.82],
	[1.0, 8.3, 0.78],
	[2.9, 6.6, 0.68],
] // offset across the knuckles, length, radius
const add = (p, ...q) => q.reduce((r, [v, k]) => r.map((w, i) => w + v[i] * k), p)
const unit = (v) => {
	const l = Math.hypot(...v)
	return v.map((w) => w / l)
}
function handAt(t) {
	const { t0, t1, top, bottom } = STROKE,
		u = Math.max(0, Math.min(1, (t - t0) / (t1 - t0))),
		y = top + (bottom - top) * ease(u)
	const away = 14 * (1 - ease(Math.min(1, t / t0))) + 22 * ease(Math.max(0, Math.min(1, (t - t1) / 0.5)))
	const out = [],
		cap = (a, ra, b, rb) => out.push(...a, ra, ...b, rb),
		press = O.press ?? 0.8
	if ((O.gesture ?? "stroke") === "stroke") {
		// palm on the hair: every joint sits on the hair's outer surface
		const F = unit([0, O.tilt ?? 0.28, -1]),
			U = [0, F[2] * -1, F[1]],
			on = (p, r) => [hull(p[1], p[2]) + r - press + away, p[1], p[2]]
		const K = [0, y, 0.5]
		for (const [o, len, r] of FINGERS) {
			const a = on(add(K, [U, o]), 1.05),
				step = (p, l, rr) => {
					const q = on(add(p, [F, l]), rr),
						d = unit(q.map((w, i) => w - p[i]))
					return add(p, [d, l])
				}
			const b = step(a, len * 0.55, r),
				c = step(b, len * 0.45, r * 0.85),
				w = on(add(K, [U, o * 0.75], [F, -8.5]), 1.6)
			cap(w, 1.3, a, 1.05)
			cap(a, r * 1.1, b, r)
			cap(b, r, c, r * 0.85)
		}
		const w = on(add(K, [F, -9.5]), 2.2),
			th = on(add(K, [U, -5.2], [F, -3]), 1.1)
		cap(on(add(K, [U, -2.6], [F, -7]), 1.5), 1.4, th, 1.05)
		cap(th, 1.05, on(add(K, [U, -5.8], [F, 0.8]), 0.9), 0.85)
		cap(w, 2.4, add(w, [unit([0.55, -0.35, 1]), 24]), 3.8)
	} else {
		// fingers reach into the hair, strands pass between them
		const F = unit([-1, -(O.dip ?? 0.25), -0.25]),
			U = unit([-0.25, 0, 1]),
			B = [0, 1, 0],
			z = -5
		const tipX = (p, r) => Math.max(hull(p[1], p[2]) - (O.depth ?? 4.5), clear(p[1], p[2]) + r + 0.3) + away,
			tip = [tipX([0, y, z], 0.7), y, z]
		for (const [o, len, r] of FINGERS) {
			const at = add(tip, [U, -o * 1.12]),
				c = [tipX(at, r * 0.8), at[1], at[2]],
				b = add(c, [unit([1, 0.1, 0.25]), len * 0.45]),
				a = add(b, [unit([1, 0.45, 0.25]), len * 0.55]),
				w = add(a, [unit([1, 0.15, 0.3]), 8.5], [U, o * 0.25])
			cap(w, 1.3, a, 1.05)
			cap(a, r * 1.1, b, r)
			cap(b, r, c, r * 0.8)
		}
		const w = add(tip, [unit([1, 0.3, 0.25]), 17.5]),
			th = add(tip, [unit([1, -0.15, 0.7]), 10])
		cap(add(w, [F, 2.5]), 1.4, th, 1.05)
		cap(th, 1.05, add(th, [unit([-1, -0.2, -0.1]), 3.6]), 0.85)
		cap(w, 2.4, add(w, [unit([0.8, -0.75, 0.5]), 24]), 3.8)
	}
	const caps = new Float32Array(out)
	if ((O.gesture ?? "stroke") === "stroke" && O.oneSided !== false) {
		const e = 1.5,
			z = -3,
			n = unit([1, -(hull(y + e, z) - hull(y - e, z)) / (2 * e), -(hull(y, z + e) - hull(y, z - e)) / (2 * e)])
		caps.side = n.map((w) => -w)
		caps.flat = caps.length / 8 - 1
	}
	return caps
}
const STROKE = { t0: 0.5, t1: 0.5 + (O.strokeTime ?? 1.8), top: O.top ?? 15, bottom: O.bottom ?? -26 }
const ease = (t) => t * t * (3 - 2 * t)
const group = new T3.Group()
head.add(group)
function showHand(caps) {
	group.clear()
	if (!caps) return
	const mat = new T3.MeshStandardMaterial({ color: 0xd8a98c, roughness: 0.6 })
	for (let m = 0; m < caps.length; m += 8) {
		const a = new T3.Vector3(caps[m], caps[m + 1], caps[m + 2]),
			b = new T3.Vector3(caps[m + 4], caps[m + 5], caps[m + 6]),
			n = 10
		for (let i = 0; i <= n; i++) {
			const s = new T3.Mesh(ball, mat)
			s.position.lerpVectors(a, b, i / n)
			s.scale.setScalar(caps[m + 3] + (caps[m + 7] - caps[m + 3]) * (i / n))
			s.castShadow = s.receiveShadow = true
			group.add(s)
		}
	}
}
const ball = new (await import("/src/geometries/SphereGeometry.js")).SphereGeometry(1, 14, 10)

// ---- head motion as the world's rigid motion per substep ----
const H = (t) => {
	if (O.test !== "turn" && O.test !== "nod") return null
	const w = Math.min(1, t * 3) * (O.snap ? (t > 2.2 ? 0 : 1) : 1 - ease(Math.max(0, Math.min(1, (t - (O.stop ?? 2)) / 0.5))))
	return O.test === "turn" ? { yaw: 0.75 * w * Math.sin(2 * Math.PI * 0.75 * t), pitch: 0 } : { yaw: 0, pitch: 0.4 * w * Math.sin(2 * Math.PI * 0.8 * t) }
}
const pivot = [0, -8, -6],
	m4 = (t) => {
		const a = H(t)
		const cy = Math.cos(a.yaw),
			sy = Math.sin(a.yaw),
			cp = Math.cos(a.pitch),
			sp = Math.sin(a.pitch)
		return [cy, sy * sp, sy * cp, 0, cp, -sp, -sy, cy * sp, cy * cp]
	}
const mulT = (A, B) => {
	const r = []
	for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(A[i] * B[j] + A[3 + i] * B[3 + j] + A[6 + i] * B[6 + j])
	return r
} // A^T B
function motion(t0, h) {
	return (s) => {
		const A = m4(t0 + s * h),
			B = m4(t0 + (s + 1) * h)
		let m = mulT(B, A)
		const ang = Math.acos(Math.max(-1, Math.min(1, (m[0] + m[4] + m[8] - 1) / 2))),
			lim = P.maxTurn * h
		if (ang > lim) {
			const f = lim / ang,
				S = [(m[7] - m[5]) / 2, (m[2] - m[6]) / 2, (m[3] - m[1]) / 2],
				l = Math.hypot(...S) || 1,
				[ax, ay, az] = S.map((v) => v / l),
				c = Math.cos(ang * f),
				q = Math.sin(ang * f),
				C = 1 - c
			m = [
				c + ax * ax * C,
				ax * ay * C - az * q,
				ax * az * C + ay * q,
				ay * ax * C + az * q,
				c + ay * ay * C,
				ay * az * C - ax * q,
				az * ax * C - ay * q,
				az * ay * C + ax * q,
				c + az * az * C,
			]
		}
		const t = [0, 1, 2].map((i) => pivot[i] - (m[i * 3] * pivot[0] + m[i * 3 + 1] * pivot[1] + m[i * 3 + 2] * pivot[2]))
		return { m, t, g: [B[3] * -981, B[4] * -981, B[5] * -981] }
	}
}

// ---- the same picture twice: cards skinned on the CPU, then by the vertex shader ----
let update
function gpuShot(caps) {
	const { attributes: a } = geo
	if (!update) {
		const core = new Float32Array(rows * 6),
			on = new Float32Array(rows * 6).fill(-1)
		for (let r = 0; r < rows; r++)
			for (let e = 0; e < 2; e++)
				for (let c = 0; c < 3; c++) {
					core[r * 6 + e * 3 + c] = (pos0[r * 6 + c] + pos0[r * 6 + 3 + c]) / 2
					if (!c) on[r * 6 + e * 3] = bind[r]
				}
		geo.setAttribute("core", new T3.BufferAttribute(core, 3))
		geo.setAttribute("bind", new T3.BufferAttribute(on, 3))
		for (let k = 3; k < a.shade.array.length; k += 4) a.shade.array[k] = 1 // the CPU version pushes at full strength
		a.shade.needsUpdate = true
		update = gpuFollow(T3, mesh, sim)
		update.on = on.slice()
	}
	const shot = () => {
		renderer.shadowMap.needsUpdate = true
		renderer.render(scene, camera)
		const g = renderer.getContext(),
			p = new Uint8Array(g.drawingBufferWidth * g.drawingBufferHeight * 4)
		g.readPixels(0, 0, g.drawingBufferWidth, g.drawingBufferHeight, g.RGBA, g.UNSIGNED_BYTE, p)
		return p
	}
	const switchTo = (gpu) => {
		a.bind.array.set(gpu ? update.on : new Float32Array(rows * 6).fill(-1))
		a.bind.needsUpdate = true
		update(gpu ? caps : null)
	}
	switchTo(false)
	const cpu = shot()
	const moved = [a.position, a.normal, a.strand].map((x) => x.array.slice())
	a.position.array.set(pos0)
	a.normal.array.set(nor0)
	a.strand.array.set(str0)
	const still = (switchTo(false), (a.position.needsUpdate = a.normal.needsUpdate = a.strand.needsUpdate = true), shot())
	switchTo(true)
	const gpu = shot(),
		diff = (p, q) => {
			let n = 0
			for (let k = 0; k < p.length; k += 4) if (Math.abs(p[k] - q[k]) + Math.abs(p[k + 1] - q[k + 1]) + Math.abs(p[k + 2] - q[k + 2]) > 24) n++
			return +((n / (p.length / 4)) * 100).toFixed(3)
		}
	;(report.gpu ??= []).push({ differsFromCpu: diff(gpu, cpu) + "%", differsFromStyledPose: diff(gpu, still) + "%", glError: renderer.getContext().getError() })
	void moved
}

// ---- run ----
const dt = 1 / O.hz,
	h = dt / O.n,
	end = O.end ?? { rest: 4, turn: 5, nod: 5, stroke: 5 }[O.test],
	shots = O.shots ?? [],
	ms = [],
	report = { sdfMs: Math.round(sdfMs), sdfSize: sdf.size, drapeMs: O.drapeMs, strands: sim.S, particles: sim.N, cards: geo.userData.cards, triangles: geo.userData.triangles }
let bad = 0,
	maxErr = 0,
	sumErr = 0,
	cnt = 0,
	deepest = 0,
	deepestHead = 0,
	worstIn = 0,
	inBefore = 0,
	inTested = 0,
	stillIn = 0,
	maxMove = 0,
	contacts = 0,
	jitter = 0
const strip = document.createElement("canvas"),
	cols = Math.min(O.cols ?? 4, Math.max(1, shots.length)),
	W = O.w ?? 420,
	Hh = O.h ?? 520
strip.width = W * cols
strip.height = Hh * Math.ceil(Math.max(1, shots.length) / cols)
strip.style.cssText = "position:fixed;inset:0;z-index:99;background:#222"
const ctx = strip.getContext("2d")
let shot = 0
if (shots.length) {
	renderer.setPixelRatio(1)
	renderer.setSize(W, Hh, false)
	setView(O.view)
	camera.aspect = W / Hh
	camera.zoom = O.zoom ?? 0.85
	camera.updateProjectionMatrix()
}
const wind = [0, 0, 0],
	blow = O.wind ?? 0
for (let fr = 0; fr * dt < end; fr++) {
	const t = fr * dt,
		isHand = O.test === "stroke",
		c0 = isHand ? handAt(t) : null,
		c1 = isHand ? handAt(t + dt) : null
	if (blow) {
		const g = 0.6 + 0.4 * Math.sin(t * 1.9) * Math.sin(t * 0.7 + 1)
		wind[0] = -0.9 * blow * g
		wind[1] = 0.12 * blow * g
		wind[2] = 0.3 * blow * g
	}
	const live = isHand && t + dt < STROKE.t1 + 0.55
	const T = performance.now()
	sim.step(O.n, h, H(t) ? motion(t, h) : null, live ? c0 : null, live ? c1 : null, wind)
	sim.frames()
	ms.push(performance.now() - T)
	contacts = Math.max(contacts, sim.stats.contacts)
	let e = 0,
		mv = 0
	for (let k = 0; k < sim.S; k++)
		for (let i = sim.start[k]; i < sim.start[k + 1]; i++) {
			const o = i * 3
			if (i < sim.start[k + 1] - 1) {
				const r = Math.abs(Math.hypot(sim.x[o + 3] - sim.x[o], sim.x[o + 4] - sim.x[o + 1], sim.x[o + 5] - sim.x[o + 2]) / sim.L[i] - 1)
				e = Math.max(e, r)
				sumErr += r
				cnt++
				if (r > 0.05) bad++
			}
			mv = Math.max(mv, Math.hypot(sim.x[o] - sim.y[o], sim.x[o + 1] - sim.y[o + 1], sim.x[o + 2] - sim.y[o + 2]))
			const d = i > sim.start[k] ? sdf(sim.x[o], sim.x[o + 1], sim.x[o + 2]) : 0
			if (d < deepest) {
				deepest = d
				report.deepestAt = [sim.x[o], sim.x[o + 1], sim.x[o + 2]].map((c) => +c.toFixed(1))
			}
			if (sim.x[o + 1] > -8) deepestHead = Math.min(deepestHead, d) // skull, face and upper neck: a closed surface
		}
	maxErr = Math.max(maxErr, e)
	maxMove = Math.max(maxMove, mv)
	if (O.trace && fr % O.trace === 0) (report.trace ??= []).push(+mv.toFixed(2))
	if (live && fr % 6 === 0 && O.cover !== false) {
		const a = skin(c1)
		if (t > STROKE.t0) {
			inBefore += a.inside
			stillIn += a.still
			inTested++
			worstIn = Math.max(worstIn, a.inside)
		}
	}
	if (shot < shots.length && t >= shots[shot]) {
		skin(live ? c1 : null, O.push !== false)
		if (O.gpu) gpuShot(live ? c1 : null)
		showHand(isHand ? c1 : null)
		if (H(t)) {
			const a = H(t + dt)
			head.rotation.set(a.pitch, a.yaw, 0, "YXZ")
			head.position.set(0, 0, 0)
			head.updateMatrixWorld()
			const p = new T3.Vector3(...pivot).applyMatrix4(head.matrixWorld)
			head.position.set(pivot[0] - p.x, pivot[1] - p.y, pivot[2] - p.z)
		}
		renderer.shadowMap.needsUpdate = true
		renderer.render(scene, camera)
		ctx.drawImage(renderer.domElement, (shot % cols) * W, Math.floor(shot / cols) * Hh, W, Hh)
		ctx.fillStyle = "#fff"
		ctx.font = "16px sans-serif"
		ctx.fillText(`t = ${t.toFixed(2)} s`, (shot % cols) * W + 10, Math.floor(shot / cols) * Hh + 22)
		shot++
	}
}
let mean = 0,
	vmax = 0
for (let i = 0; i < sim.N; i++) {
	const o = i * 3
	mean += Math.hypot(sim.x[o] - sim.y[o], sim.x[o + 1] - sim.y[o + 1], sim.x[o + 2] - sim.y[o + 2]) / sim.N
	vmax = Math.max(vmax, Math.hypot(sim.v[o], sim.v[o + 1], sim.v[o + 2]))
}
ms.sort((a, b) => a - b)
Object.assign(report, {
	ms: { median: +ms[ms.length >> 1].toFixed(2), p95: +ms[Math.floor(ms.length * 0.95)].toFixed(2) },
	lengthError: { max: +(maxErr * 100).toFixed(2) + "%", mean: +((sumErr / cnt) * 100).toFixed(3) + "%", over5: +((bad / cnt) * 100).toFixed(3) + "%" },
	deepest: +deepest.toFixed(2),
	deepestInHead: +deepestHead.toFixed(2),
	maxMove: +maxMove.toFixed(2),
	endMean: +mean.toFixed(3),
	endSpeed: +vmax.toFixed(2),
	contacts,
	insidePerFrame: inTested ? { beforePush: Math.round(inBefore / inTested), afterPush: Math.round(stillIn / inTested), worst: worstIn, rows } : undefined,
	finite: sim.x.every(Number.isFinite),
})
if (O.debug) {
	const r = [...Array(sim.N).keys()].sort((a, b) => Math.hypot(...sim.v.subarray(b * 3, b * 3 + 3)) - Math.hypot(...sim.v.subarray(a * 3, a * 3 + 3)))
	const f = (a) => [...a].map((v) => +v.toFixed(1))
	report.top = r.slice(0, 6).map((i) => {
		const k = sim.start.findLastIndex((s) => s <= i)
		return {
			k,
			i: i - sim.start[k],
			of: sim.start[k + 1] - sim.start[k],
			x: f(sim.x.subarray(i * 3, i * 3 + 3)),
			y: f(sim.y.subarray(i * 3, i * 3 + 3)),
			v: f(sim.v.subarray(i * 3, i * 3 + 3)),
			d: +sdf(sim.x[i * 3], sim.x[i * 3 + 1], sim.x[i * 3 + 2]).toFixed(2),
			d0: +sdf(sim.y[i * 3], sim.y[i * 3 + 1], sim.y[i * 3 + 2]).toFixed(2),
		}
	})
	report.moving = r.filter((i) => Math.hypot(...sim.v.subarray(i * 3, i * 3 + 3)) > 5).length
}
if (shots.length) document.body.append(strip)
return JSON.stringify(report)
