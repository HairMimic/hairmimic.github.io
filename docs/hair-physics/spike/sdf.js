// True signed distance grid of a mesh: exact near triangles, then the nearest triangle is handed from cell to cell.
function meshSdf(geometry, cell = 0.8, pad = 4) {
	const P = geometry.attributes.position.array,
		I = geometry.index.array,
		NV = new Float32Array(P.length)
	const V = new Map(),
		rep = new Uint32Array(P.length / 3) // weld by position so that seams share one normal
	for (let i = 0; i < rep.length; i++) {
		const k = `${P[i * 3].toFixed(3)},${P[i * 3 + 1].toFixed(3)},${P[i * 3 + 2].toFixed(3)}`
		if (!V.has(k)) V.set(k, i)
		rep[i] = V.get(k)
	}
	for (let t = 0; t < I.length; t += 3) {
		const id = [I[t], I[t + 1], I[t + 2]],
			p = id.map((i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]),
			e = (a, b) => p[b].map((v, c) => v - p[a][c]),
			u = e(0, 1),
			v = e(0, 2)
		const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
			l = Math.hypot(...n)
		if (l < 1e-9) continue
		for (let k = 0; k < 3; k++) {
			const a = e(k, (k + 1) % 3),
				b = e(k, (k + 2) % 3),
				w = Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b) + 1e-12))))
			for (let c = 0; c < 3; c++) NV[rep[id[k]] * 3 + c] += (n[c] / l) * w
		}
	}
	geometry.computeBoundingBox()
	const { min, max } = geometry.boundingBox,
		o = [min.x - pad, min.y - pad, min.z - pad],
		nx = Math.ceil((max.x - min.x + 2 * pad) / cell) + 1,
		ny = Math.ceil((max.y - min.y + 2 * pad) / cell) + 1,
		nz = Math.ceil((max.z - min.z + 2 * pad) / cell) + 1
	const D = new Float32Array(nx * ny * nz).fill(1e9),
		T = new Int32Array(D.length).fill(-1),
		at = (i, j, k) => i + nx * (j + ny * k)
	let u = 0,
		v = 0,
		w = 0 // barycentric result
	function dist2(t, x, y, z) {
		const a = I[t] * 3,
			b = I[t + 1] * 3,
			c = I[t + 2] * 3,
			ax = P[a],
			ay = P[a + 1],
			az = P[a + 2],
			abx = P[b] - ax,
			aby = P[b + 1] - ay,
			abz = P[b + 2] - az,
			acx = P[c] - ax,
			acy = P[c + 1] - ay,
			acz = P[c + 2] - az,
			apx = x - ax,
			apy = y - ay,
			apz = z - az
		const d1 = abx * apx + aby * apy + abz * apz,
			d2 = acx * apx + acy * apy + acz * apz
		const bpx = apx - abx,
			bpy = apy - aby,
			bpz = apz - abz,
			d3 = abx * bpx + aby * bpy + abz * bpz,
			d4 = acx * bpx + acy * bpy + acz * bpz
		const cpx = apx - acx,
			cpy = apy - acy,
			cpz = apz - acz,
			d5 = abx * cpx + aby * cpy + abz * cpz,
			d6 = acx * cpx + acy * cpy + acz * cpz
		const vc = d1 * d4 - d3 * d2,
			vb = d5 * d2 - d1 * d6,
			va = d3 * d6 - d5 * d4
		if (d1 <= 0 && d2 <= 0) {
			v = 0
			w = 0
		} else if (d3 >= 0 && d4 <= d3) {
			v = 1
			w = 0
		} else if (d6 >= 0 && d5 <= d6) {
			v = 0
			w = 1
		} else if (vc <= 0 && d1 >= 0 && d3 <= 0) {
			v = d1 / (d1 - d3)
			w = 0
		} else if (vb <= 0 && d2 >= 0 && d6 <= 0) {
			v = 0
			w = d2 / (d2 - d6)
		} else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
			w = (d4 - d3) / (d4 - d3 + (d5 - d6))
			v = 1 - w
		} else {
			const s = 1 / (va + vb + vc)
			v = vb * s
			w = vc * s
		}
		u = 1 - v - w
		return (apx - abx * v - acx * w) ** 2 + (apy - aby * v - acy * w) ** 2 + (apz - abz * v - acz * w) ** 2
	}
	// edges that belong to one triangle only: the mesh is open there
	const uses = new Map(),
		key = (a, b) => (rep[a] < rep[b] ? rep[a] * 1e6 + rep[b] : rep[b] * 1e6 + rep[a])
	for (let t = 0; t < I.length; t += 3)
		for (let k = 0; k < 3; k++) {
			const e = key(I[t + k], I[t + ((k + 1) % 3)])
			uses.set(e, (uses.get(e) ?? 0) + 1)
		}
	const open = (t, a, b) => uses.get(key(I[t + a], I[t + b])) === 1
	const clampi = (q, n) => Math.max(0, Math.min(n - 1, q))
	for (let t = 0; t < I.length; t += 3) {
		const lo = [0, 0, 0],
			hi = [0, 0, 0]
		for (let c = 0; c < 3; c++) {
			const q = [P[I[t] * 3 + c], P[I[t + 1] * 3 + c], P[I[t + 2] * 3 + c]]
			lo[c] = clampi(Math.floor((Math.min(...q) - o[c]) / cell) - 1, [nx, ny, nz][c])
			hi[c] = clampi(Math.ceil((Math.max(...q) - o[c]) / cell) + 1, [nx, ny, nz][c])
		}
		for (let k = lo[2]; k <= hi[2]; k++)
			for (let j = lo[1]; j <= hi[1]; j++)
				for (let i = lo[0]; i <= hi[0]; i++) {
					const d = dist2(t, o[0] + i * cell, o[1] + j * cell, o[2] + k * cell),
						g = at(i, j, k)
					if (d < D[g]) {
						D[g] = d
						T[g] = t
					}
				}
	}
	for (let pass = 0; pass < 2; pass++)
		for (const [sx, sy, sz] of [
			[1, 1, 1],
			[-1, -1, -1],
			[1, 1, -1],
			[-1, -1, 1],
			[1, -1, 1],
			[-1, 1, -1],
			[1, -1, -1],
			[-1, 1, 1],
		])
			for (let k = sz > 0 ? 1 : nz - 2; k >= 0 && k < nz; k += sz)
				for (let j = sy > 0 ? 1 : ny - 2; j >= 0 && j < ny; j += sy)
					for (let i = sx > 0 ? 1 : nx - 2; i >= 0 && i < nx; i += sx) {
						const g = at(i, j, k)
						for (const q of [at(i - sx, j, k), at(i, j - sy, k), at(i, j, k - sz)])
							if (T[q] >= 0 && T[q] !== T[g]) {
								const d = dist2(T[q], o[0] + i * cell, o[1] + j * cell, o[2] + k * cell)
								if (d < D[g]) {
									D[g] = d
									T[g] = T[q]
								}
							}
					}
	for (let k = 0; k < nz; k++)
		for (let j = 0; j < ny; j++)
			for (let i = 0; i < nx; i++) {
				const g = at(i, j, k),
					t = T[g],
					x = o[0] + i * cell,
					y = o[1] + j * cell,
					z = o[2] + k * cell
				dist2(t, x, y, z)
				let s = 0
				for (let c = 0; c < 3; c++) {
					const near = P[I[t] * 3 + c] * u + P[I[t + 1] * 3 + c] * v + P[I[t + 2] * 3 + c] * w,
						n = NV[rep[I[t]] * 3 + c] * u + NV[rep[I[t + 1]] * 3 + c] * v + NV[rep[I[t + 2]] * 3 + c] * w
					s += ([x, y, z][c] - near) * n
				}
				const atEdge = (u < 1e-6 && open(t, 1, 2)) || (v < 1e-6 && open(t, 2, 0)) || (w < 1e-6 && open(t, 0, 1)) // nearest to an open edge: outside
				D[g] = Math.sqrt(D[g]) * (s < 0 && !atEdge ? -1 : 1)
			}
	const inv = 1 / cell
	const f = (px, py, pz, out) => {
		const x = (px - o[0]) * inv,
			y = (py - o[1]) * inv,
			z = (pz - o[2]) * inv,
			i = Math.floor(x),
			j = Math.floor(y),
			k = Math.floor(z)
		if (i < 0 || j < 0 || k < 0 || i > nx - 2 || j > ny - 2 || k > nz - 2) return 9
		const fx = x - i,
			fy = y - j,
			fz = z - k,
			q = i + nx * (j + ny * k),
			p = q + nx * ny,
			a = D[q],
			b = D[q + 1],
			e = D[q + nx],
			F = D[q + nx + 1],
			A = D[p],
			B = D[p + 1],
			C = D[p + nx],
			G = D[p + nx + 1]
		const x00 = a + (b - a) * fx,
			x10 = e + (F - e) * fx,
			x01 = A + (B - A) * fx,
			x11 = C + (G - C) * fx,
			y0 = x00 + (x10 - x00) * fy,
			y1 = x01 + (x11 - x01) * fy
		if (out) {
			const gx = ((b - a) * (1 - fy) + (F - e) * fy) * (1 - fz) + ((B - A) * (1 - fy) + (G - C) * fy) * fz,
				gy = (x10 - x00) * (1 - fz) + (x11 - x01) * fz,
				gz = y1 - y0,
				l = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) + 1e-9)
			out[0] = gx * l
			out[1] = gy * l
			out[2] = gz * l
		}
		return y0 + (y1 - y0) * fz
	}
	f.size = [nx, ny, nz]
	return f
}
