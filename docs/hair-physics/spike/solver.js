// Hair solver, tested reference (docs/hair-physics/DESIGN.md, section 5). Plain typed arrays, no imports.
// Everything lives in HAIR SPACE: the head stands still and the world moves around it. Units: cm, s; every particle has mass 1.
function makeSim(strands, sdf, P) {
	const S = strands.length,
		start = new Uint32Array(S + 1)
	strands.forEach((s, k) => (start[k + 1] = start[k] + s.p.length / 3))
	const N = start[S],
		f = (k) => new Float32Array(N * k)
	const y = f(3),
		x = f(3),
		xo = f(3),
		xp = f(3),
		v = f(3),
		E = f(3),
		L = f(1),
		sup = f(3),
		q = f(4),
		fb = f(1),
		fh = f(1),
		lo = f(1),
		th = f(1),
		near = new Uint8Array(N),
		touched = new Uint8Array(N)
	const G = -981
	strands.forEach((s, k) => y.set(s.p, start[k] * 3))
	const bake = (free) =>
		strands.forEach((s, k) => {
			const a = start[k],
				n = start[k + 1] - a
			for (let i = 0; i < n; i++) {
				const u = i / (n - 1),
					o = (a + i) * 3
				fb[a + i] = P.bendRoot + (P.bendTip - P.bendRoot) * Math.min(1, u * 2) // Hz
				fh[a + i] = P.holdRoot + (P.holdTip - P.holdRoot) * u // Hz
				th[a + i] = s.thick * Math.min(1, u * 5)
				const d0 = sdf(y[o], y[o + 1], y[o + 2])
				lo[a + i] = free ? Math.max(0.15, Math.min(P.keep * d0, 1.2)) : Math.min(d0, Math.max(0.05, Math.min(P.keep * d0, 1.2)))
				if (i < n - 1) {
					for (let c = 0; c < 3; c++) E[o + c] = y[o + 3 + c] - y[o + c]
					L[a + i] = Math.hypot(E[o], E[o + 1], E[o + 2])
				}
			}
			// Closed-form sag-free support, tip to root: tension carries what it can, the style carries the rest.
			let Tx = 0,
				Ty = 0,
				Tz = 0
			for (let i = n - 1; i > 0; i--) {
				const o = (a + i) * 3,
					l = 1 / L[a + i - 1]
				const ex = E[o - 3] * l,
					ey = E[o - 2] * l,
					ez = E[o - 1] * l
				const lx = Tx,
					ly = Ty + G,
					lz = Tz
				const t = Math.max(0, lx * ex + ly * ey + lz * ez)
				Tx = t * ex
				Ty = t * ey
				Tz = t * ez
				sup[o] = Tx - lx
				sup[o + 1] = Ty - ly
				sup[o + 2] = Tz - lz
			}
		})
	bake(false)
	x.set(y)
	xo.set(y)
	xp.set(y)
	const cp = new Float64Array(64),
		dp = new Float64Array(64),
		nx = new Float64Array(64),
		ny = new Float64Array(64),
		nz = new Float64Array(64)
	const g3 = new Float64Array(4)
	let leave = 0
	const sim = {
		S,
		N,
		start,
		x,
		y,
		v,
		q,
		L,
		th,
		stats: { contacts: 0 },
		frames,
		step,
		reset() {
			x.set(y)
			v.fill(0)
		},
		free() {
			bake(true)
		},
		rebase() {
			y.set(x)
			v.fill(0)
			bake(false)
			splat()
			for (let i = 0; i < rest.length; i++) rest[i] = grid[i * 4]
		},
	}

	// D: rigid motion of the world seen from the head during one substep (row-major 3x3 + translation), or null.
	// caps: Float32Array [ax ay az ra  bx by bz rb]*M at the start and at the end of the frame, in head space.
	function step(n, h, head, caps0, caps1, wind) {
		const M = caps0 ? caps0.length / 8 : 0
		const pairs = M ? candidates(caps0, caps1, M) : null
		let fast = 0
		for (let m = 0; m < M * 8; m += 4) fast = Math.max(fast, Math.hypot(caps1[m] - caps0[m], caps1[m + 1] - caps0[m + 1], caps1[m + 2] - caps0[m + 2]) / (n * h))
		leave = 40 + 1.2 * fast
		touched.fill(0)
		sim.stats.contacts = pairs ? pairs.length / 2 : 0
		for (let o = 0, i = 0; i < N; i++, o += 3) near[i] = sdf(x[o], x[o + 1], x[o + 2]) < 3 ? 1 : 0
		if (P.hairFriction || P.hairPush) share(n * h)
		for (let s = 0; s < n; s++) substep(h, head?.(s), pairs, caps0, caps1, s / n, (s + 1) / n, wind)
	}

	const CELL = 2.5,
		GX = 20,
		GY = 28,
		GZ = 20,
		OX = -25,
		OY = -46,
		OZ = -29,
		grid = new Float32Array(GX * GY * GZ * 4),
		rest = new Float32Array(GX * GY * GZ),
		mass = f(1)
	strands.forEach((s, k) => mass.fill(s.mass ?? 1, start[k], start[k + 1]))
	const wt = new Float64Array(8),
		id = new Int32Array(8)
	function cells(o) {
		const a = (x[o] - OX) / CELL,
			b = (x[o + 1] - OY) / CELL,
			c = (x[o + 2] - OZ) / CELL,
			i = Math.floor(a),
			j = Math.floor(b),
			k = Math.floor(c)
		if (i < 0 || j < 0 || k < 0 || i > GX - 2 || j > GY - 2 || k > GZ - 2) return false
		const fx = a - i,
			fy = b - j,
			fz = c - k,
			base = i + GX * (j + GY * k)
		for (let n = 0; n < 8; n++) {
			id[n] = base + (n & 1) + (n & 2 ? GX : 0) + (n & 4 ? GX * GY : 0)
			wt[n] = (n & 1 ? fx : 1 - fx) * (n & 2 ? fy : 1 - fy) * (n & 4 ? fz : 1 - fz)
		}
		return true
	}
	function splat() {
		grid.fill(0)
		for (let i = 0, o = 0; i < N; i++, o += 3)
			if (cells(o))
				for (let n = 0; n < 8; n++) {
					const w = wt[n] * mass[i],
						g = id[n] * 4
					grid[g] += w
					grid[g + 1] += w * v[o]
					grid[g + 2] += w * v[o + 1]
					grid[g + 3] += w * v[o + 2]
				}
	}
	splat()
	for (let i = 0; i < rest.length; i++) rest[i] = grid[i * 4]
	function share(dt) {
		splat()
		const kf = 1 - Math.exp(-P.hairFriction * dt),
			kr = (P.hairPush * dt) / CELL
		for (let k = 0; k < S; k++)
			for (let i = start[k] + 1; i < start[k + 1]; i++) {
				const o = i * 3
				if (!cells(o)) continue
				let m = 0,
					vx = 0,
					vy = 0,
					vz = 0,
					gx = 0,
					gy = 0,
					gz = 0
				for (let n = 0; n < 8; n++) {
					const g = id[n] * 4,
						w = wt[n]
					m += w * grid[g]
					vx += w * grid[g + 1]
					vy += w * grid[g + 2]
					vz += w * grid[g + 3]
					const over = Math.min(3, Math.max(0, grid[g] - 1.3 * rest[id[n]] - 1) / P.crowd)
					gx += n & 1 ? over : -over
					gy += n & 2 ? over : -over
					gz += n & 4 ? over : -over
				}
				if (m < 1e-3) continue
				v[o] += (vx / m - v[o]) * kf - gx * kr
				v[o + 1] += (vy / m - v[o + 1]) * kf - gy * kr
				v[o + 2] += (vz / m - v[o + 2]) * kf - gz * kr
			}
	}

	function candidates(c0, c1, M) {
		const out = []
		let lx = 1e9,
			ly = 1e9,
			lz = 1e9,
			hx = -1e9,
			hy = -1e9,
			hz = -1e9
		for (const c of [c0, c1])
			for (let m = 0; m < M * 8; m += 4) {
				const r = c[m + 3] + 4
				lx = Math.min(lx, c[m] - r)
				ly = Math.min(ly, c[m + 1] - r)
				lz = Math.min(lz, c[m + 2] - r)
				hx = Math.max(hx, c[m] + r)
				hy = Math.max(hy, c[m + 1] + r)
				hz = Math.max(hz, c[m + 2] + r)
			}
		for (let k = 0; k < S; k++)
			for (let i = start[k]; i < start[k + 1] - 1; i++) {
				const o = i * 3,
					mx = (x[o] + x[o + 3]) / 2,
					my = (x[o + 1] + x[o + 4]) / 2,
					mz = (x[o + 2] + x[o + 5]) / 2
				if (mx < lx || my < ly || mz < lz || mx > hx || my > hy || mz > hz) continue
				for (let m = 0; m < M; m++) {
					const b = m * 8,
						ax = c1[b],
						ay = c1[b + 1],
						az = c1[b + 2],
						dx = c1[b + 4] - ax,
						dy = c1[b + 5] - ay,
						dz = c1[b + 6] - az
					const t = Math.max(0, Math.min(1, ((mx - ax) * dx + (my - ay) * dy + (mz - az) * dz) / (dx * dx + dy * dy + dz * dz)))
					const r = Math.max(c1[b + 3], c1[b + 7]) + L[i] / 2 + th[i] + 2.5
					if ((mx - ax - dx * t) ** 2 + (my - ay - dy * t) ** 2 + (mz - az - dz * t) ** 2 < r * r) out.push(i, m)
				}
			}
		return out
	}

	function substep(h, D, pairs, c0, c1, t0, t1, wind) {
		const ih = 1 / h
		xo.set(x)
		const gx = D ? D.g[0] : 0,
			gy = D ? D.g[1] : G,
			gz = D ? D.g[2] : 0
		if (D) {
			const m = D.m,
				t = D.t
			for (let o = 0; o < N * 3; o += 3) {
				let a = x[o],
					b = x[o + 1],
					c = x[o + 2]
				x[o] = m[0] * a + m[1] * b + m[2] * c + t[0]
				x[o + 1] = m[3] * a + m[4] * b + m[5] * c + t[1]
				x[o + 2] = m[6] * a + m[7] * b + m[8] * c + t[2]
				a = v[o]
				b = v[o + 1]
				c = v[o + 2]
				v[o] = m[0] * a + m[1] * b + m[2] * c
				v[o + 1] = m[3] * a + m[4] * b + m[5] * c
				v[o + 2] = m[6] * a + m[7] * b + m[8] * c
			}
		}
		const kd = 1 - Math.exp(-P.air * h),
			wh2 = (2 * Math.PI * h) ** 2
		for (let k = 0; k < S; k++) {
			const a = start[k],
				n = start[k + 1] - a
			// root
			for (let c = 0; c < 3; c++) x[a * 3 + c] = xp[a * 3 + c] = y[a * 3 + c]
			// predict
			for (let i = 1; i < n; i++) {
				const o = (a + i) * 3
				xp[o] = x[o]
				xp[o + 1] = x[o + 1]
				xp[o + 2] = x[o + 2]
				let vx = v[o] + h * (gx + sup[o]),
					vy = v[o + 1] + h * (gy + sup[o + 1]),
					vz = v[o + 2] + h * (gz + sup[o + 2])
				vx += (wind[0] - vx) * kd
				vy += (wind[1] - vy) * kd
				vz += (wind[2] - vz) * kd
				x[o] += h * vx
				x[o + 1] += h * vy
				x[o + 2] += h * vz
			}
			// local shape, root to tip: every edge wants its styled direction in the frame carried from the edge before
			let qx = 0,
				qy = 0,
				qz = 0,
				qw = 1
			for (let i = 0; i < n - 1; i++) {
				const o = (a + i) * 3,
					ex = E[o],
					ey = E[o + 1],
					ez = E[o + 2]
				const ux = 2 * (qy * ez - qz * ey),
					uy = 2 * (qz * ex - qx * ez),
					uz = 2 * (qx * ey - qy * ex)
				const tx = ex + qw * ux + qy * uz - qz * uy,
					ty = ey + qw * uy + qz * ux - qx * uz,
					tz = ez + qw * uz + qx * uy - qy * ux
				const w0 = i ? 1 : 0,
					fr = fb[a + i],
					k1 = 1 / (w0 + 1 + 1 / (wh2 * fr * fr))
				let dx = x[o + 3] - x[o],
					dy = x[o + 4] - x[o + 1],
					dz = x[o + 5] - x[o + 2]
				const cx = (tx - dx) * k1,
					cy = (ty - dy) * k1,
					cz = (tz - dz) * k1
				x[o + 3] += cx
				x[o + 4] += cy
				x[o + 5] += cz
				if (w0) {
					x[o] -= cx
					x[o + 1] -= cy
					x[o + 2] -= cz
				}
				dx += cx * (1 + w0)
				dy += cy * (1 + w0)
				dz += cz * (1 + w0)
				const l = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) * L[a + i] + 1e-12)
				let rw = 1 + (tx * dx + ty * dy + tz * dz) * l
				let rx = (ty * dz - tz * dy) * l,
					ry = (tz * dx - tx * dz) * l,
					rz = (tx * dy - ty * dx) * l
				if (rw < 1e-4) {
					rw = 0
					rx = 1
					ry = 0
					rz = 0
				}
				const s = 1 / Math.sqrt(rx * rx + ry * ry + rz * rz + rw * rw)
				rx *= s
				ry *= s
				rz *= s
				rw *= s
				const ax = rw * qx + rx * qw + ry * qz - rz * qy,
					ay = rw * qy - rx * qz + ry * qw + rz * qx,
					az = rw * qz + rx * qy - ry * qx + rz * qw,
					aw = rw * qw - rx * qx - ry * qy - rz * qz
				qx = ax
				qy = ay
				qz = az
				qw = aw
			}
			// hold: weak pull to the styled place
			for (let i = 1; i < n; i++) {
				const o = (a + i) * 3,
					fr = fh[a + i],
					k1 = 1 / (1 + 1 / (wh2 * fr * fr))
				x[o] += (y[o] - x[o]) * k1
				x[o + 1] += (y[o + 1] - x[o + 1]) * k1
				x[o + 2] += (y[o + 2] - x[o + 2]) * k1
			}
			// length: all edges of the strand at once (tridiagonal, Thomas)
			let pc = 0,
				pd = 0
			for (let i = 0; i < n - 1; i++) {
				const o = (a + i) * 3,
					dx = x[o + 3] - x[o],
					dy = x[o + 4] - x[o + 1],
					dz = x[o + 5] - x[o + 2],
					l = Math.sqrt(dx * dx + dy * dy + dz * dz),
					r = 1 / l
				nx[i] = dx * r
				ny[i] = dy * r
				nz[i] = dz * r
				const C = Math.max(-0.3 * L[a + i], Math.min(0.3 * L[a + i], L[a + i] - l))
				if (P.direct) {
					const sub = i ? -(nx[i - 1] * nx[i] + ny[i - 1] * ny[i] + nz[i - 1] * nz[i]) : 0
					const den = 1 / ((i ? 2 : 1) - sub * pc)
					dp[i] = (C - sub * pd) * den
					pd = dp[i]
					if (i < n - 2) {
						const e = o + 3,
							fx = x[e + 3] - x[e],
							fy = x[e + 4] - x[e + 1],
							fz = x[e + 5] - x[e + 2],
							m = 1 / Math.sqrt(fx * fx + fy * fy + fz * fz)
						pc = -(nx[i] * fx + ny[i] * fy + nz[i] * fz) * m * den
						cp[i] = pc
					}
				} else {
					const c = C * (i ? 0.5 : 1)
					x[o + 3] += nx[i] * c
					x[o + 4] += ny[i] * c
					x[o + 5] += nz[i] * c
					if (i) {
						x[o] -= nx[i] * c
						x[o + 1] -= ny[i] * c
						x[o + 2] -= nz[i] * c
					}
				}
			}
			if (P.direct) {
				let lam = 0
				for (let i = n - 2; i >= 0; i--) {
					lam = i === n - 2 ? dp[i] : dp[i] - cp[i] * lam
					const o = (a + i) * 3
					x[o + 3] += nx[i] * lam
					x[o + 4] += ny[i] * lam
					x[o + 5] += nz[i] * lam
					if (i) {
						x[o] -= nx[i] * lam
						x[o + 1] -= ny[i] * lam
						x[o + 2] -= nz[i] * lam
					}
				}
			}
		}
		// hand and body: hair segments against capsules, friction lower along the hair than across it
		if (pairs) for (let e = 0; e < pairs.length; e += 2) contact(pairs[e], pairs[e + 1] * 8, h, c0, c1, t0, t1)
		// head: distance grid
		const mu = P.muHead
		for (let k = 0; k < S; k++)
			for (let i = start[k] + 1; i < start[k + 1]; i++) {
				if (!near[i]) continue
				const o = i * 3
				const pen = lo[i] - sdf(x[o], x[o + 1], x[o + 2])
				if (pen <= 0) continue
				sdf(x[o], x[o + 1], x[o + 2], g3) // the direction, only where something touches
				const m = Math.min(pen, P.depen * h)
				x[o] += g3[0] * m
				x[o + 1] += g3[1] * m
				x[o + 2] += g3[2] * m
				slide(o, g3[0], g3[1], g3[2], mu * m)
			}
		// whatever contact stretched is let out from root to tip, so that hair never looks like rubber
		for (let k = 0; k < S; k++)
			for (let i = start[k]; i < start[k + 1] - 1; i++) {
				const o = i * 3,
					dx = x[o + 3] - x[o],
					dy = x[o + 4] - x[o + 1],
					dz = x[o + 5] - x[o + 2],
					l2 = dx * dx + dy * dy + dz * dz,
					m = P.stretch * L[i]
				if (l2 <= m * m) continue
				const r = m / Math.sqrt(l2)
				x[o + 3] = x[o] + dx * r
				x[o + 4] = x[o + 1] + dy * r
				x[o + 5] = x[o + 2] + dz * r
			}
		// Velocity of the world along the head's axes, in one pass: damped towards the head's motion; a squeezed strand leaves
		// no faster than the hand moves; neighbours share velocity, which kills jitter but keeps the swing.
		const kv = (1 - Math.exp(-P.visc * h)) * 0.5
		for (let k = 0; k < S; k++) {
			let px = 0,
				py = 0,
				pz = 0
			const first = start[k] + 1
			for (let i = first; i < start[k + 1]; i++) {
				const o = i * 3
				let vx = (x[o] - xp[o]) * ih - (x[o] - xo[o]) * P.follow,
					vy = (x[o + 1] - xp[o + 1]) * ih - (x[o + 1] - xo[o + 1]) * P.follow,
					vz = (x[o + 2] - xp[o + 2]) * ih - (x[o + 2] - xo[o + 2]) * P.follow
				if (touched[i]) {
					const l = Math.sqrt(vx * vx + vy * vy + vz * vz)
					if (l > leave) {
						vx *= leave / l
						vy *= leave / l
						vz *= leave / l
					}
				}
				if (i > first) {
					const mx = (vx - px) * kv,
						my = (vy - py) * kv,
						mz = (vz - pz) * kv
					vx -= mx
					vy -= my
					vz -= mz
					v[o - 3] = px + mx
					v[o - 2] = py + my
					v[o - 1] = pz + mz
				}
				v[o] = px = vx
				v[o + 1] = py = vy
				v[o + 2] = pz = vz
			}
		}
	}

	// Takes back sliding over the head, up to `limit` cm.
	function slide(o, a, b, c, limit) {
		let dx = x[o] - xo[o],
			dy = x[o + 1] - xo[o + 1],
			dz = x[o + 2] - xo[o + 2]
		const d = dx * a + dy * b + dz * c
		dx -= d * a
		dy -= d * b
		dz -= d * c
		const l = Math.sqrt(dx * dx + dy * dy + dz * dz)
		if (l < 1e-9) return
		const s = Math.min(1, limit / l)
		x[o] -= dx * s
		x[o + 1] -= dy * s
		x[o + 2] -= dz * s
	}

	function contact(i, b, h, c0, c1, t0, t1) {
		const o = i * 3,
			w0 = i === start[owner(i)] ? 0 : 1
		const lerp = (k, t) => c0[b + k] + (c1[b + k] - c0[b + k]) * t
		const ax = lerp(0, t1),
			ay = lerp(1, t1),
			az = lerp(2, t1),
			bx = lerp(4, t1),
			by = lerp(5, t1),
			bz = lerp(6, t1)
		const ux = x[o + 3] - x[o],
			uy = x[o + 4] - x[o + 1],
			uz = x[o + 5] - x[o + 2],
			vx = bx - ax,
			vy = by - ay,
			vz = bz - az
		const rx = x[o] - ax,
			ry = x[o + 1] - ay,
			rz = x[o + 2] - az
		const A = ux * ux + uy * uy + uz * uz,
			e = vx * vx + vy * vy + vz * vz,
			F = vx * rx + vy * ry + vz * rz,
			c = ux * rx + uy * ry + uz * rz,
			B = ux * vx + uy * vy + uz * vz
		const den = A * e - B * B
		let s = den > 1e-6 * A * e ? Math.max(0, Math.min(1, (B * F - c * e) / den)) : 0.5
		let t = (B * s + F) / e
		if (t < 0) {
			t = 0
			s = Math.max(0, Math.min(1, -c / A))
		} else if (t > 1) {
			t = 1
			s = Math.max(0, Math.min(1, (B - c) / A))
		}
		let nx = rx + ux * s - vx * t,
			ny = ry + uy * s - vy * t,
			nz = rz + uz * s - vz * t
		const R = c1[b + 3] + (c1[b + 7] - c1[b + 3]) * t + th[i],
			side = b / 8 < (c1.flat ?? 0) ? c1.side : null
		let depth
		if (side) {
			// a palm presses hair to its own side only, and closed fingers leave no gap
			const a = nx * side[0] + ny * side[1] + nz * side[2],
				lx = nx - a * side[0],
				ly = ny - a * side[1],
				lz = nz - a * side[2],
				f = (lx * lx + ly * ly + lz * lz) / (R * R * 1.7)
			if (f >= 1 || a < -3) return
			depth = R * Math.sqrt(1 - f) - a
			if (depth <= 0) return
			nx = side[0]
			ny = side[1]
			nz = side[2]
		} else {
			const l = Math.sqrt(nx * nx + ny * ny + nz * nz)
			if (l >= R || l < 1e-6) return
			depth = R - l
			nx /= l
			ny /= l
			nz /= l
		}
		const p = 1 - s,
			m = Math.max(0.25, w0 * p * p + s * s) // never let a contact beside a pinned root act as a lever
		touched[i] = touched[i + 1] = 1
		const push = Math.min(depth, P.depen * h),
			k = push / m
		const f0 = w0 * p * k,
			f1 = s * k
		x[o] += nx * f0
		x[o + 1] += ny * f0
		x[o + 2] += nz * f0
		x[o + 3] += nx * f1
		x[o + 4] += ny * f1
		x[o + 5] += nz * f1
		// friction: motion of the contact point on the hair relative to the skin during this substep
		const D = (j) => (x[o + j] - xo[o + j]) * p + (x[o + 3 + j] - xo[o + 3 + j]) * s - ((c1[b + j] - c0[b + j]) * (1 - t) + (c1[b + 4 + j] - c0[b + 4 + j]) * t) * (t1 - t0)
		let dx = D(0),
			dy = D(1),
			dz = D(2)
		const dn = dx * nx + dy * ny + dz * nz
		dx -= dn * nx
		dy -= dn * ny
		dz -= dn * nz
		const al = 1 / Math.sqrt(A),
			hx = ux * al,
			hy = uy * al,
			hz = uz * al,
			along = dx * hx + dy * hy + dz * hz
		let sx = dx - along * hx,
			sy = dy - along * hy,
			sz = dz - along * hz
		const across = Math.sqrt(sx * sx + sy * sy + sz * sz),
			N0 = push + P.grip * h * h
		const fa = Math.min(1, (P.muAlong * N0) / (Math.abs(along) + 1e-9)),
			fc = Math.min(1, (P.muAcross * N0) / (across + 1e-9))
		sx = (sx * fc + hx * along * fa) / m
		sy = (sy * fc + hy * along * fa) / m
		sz = (sz * fc + hz * along * fa) / m
		x[o] -= sx * p * w0
		x[o + 1] -= sy * p * w0
		x[o + 2] -= sz * p * w0
		x[o + 3] -= sx * s
		x[o + 4] -= sy * s
		x[o + 5] -= sz * s
	}
	const own = new Uint32Array(N)
	for (let k = 0; k < S; k++) own.fill(k, start[k], start[k + 1])
	const owner = (i) => own[i]

	// Rotation from the styled to the current pose per particle, for the cards. Once per frame.
	function frames() {
		for (let k = 0; k < S; k++) {
			let qx = 0,
				qy = 0,
				qz = 0,
				qw = 1
			const a = start[k],
				n = start[k + 1] - a
			for (let i = 0; i < n; i++) {
				const px = qx,
					py = qy,
					pz = qz,
					pw = qw
				if (i < n - 1) {
					const o = (a + i) * 3,
						ex = E[o],
						ey = E[o + 1],
						ez = E[o + 2]
					const ux = 2 * (qy * ez - qz * ey),
						uy = 2 * (qz * ex - qx * ez),
						uz = 2 * (qx * ey - qy * ex)
					const tx = ex + qw * ux + qy * uz - qz * uy,
						ty = ey + qw * uy + qz * ux - qx * uz,
						tz = ez + qw * uz + qx * uy - qy * ux
					const dx = x[o + 3] - x[o],
						dy = x[o + 4] - x[o + 1],
						dz = x[o + 5] - x[o + 2],
						l = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) * L[a + i])
					let rw = 1 + (tx * dx + ty * dy + tz * dz) * l,
						rx = (ty * dz - tz * dy) * l,
						ry = (tz * dx - tx * dz) * l,
						rz = (tx * dy - ty * dx) * l
					const s = 1 / Math.sqrt(rx * rx + ry * ry + rz * rz + rw * rw)
					rx *= s
					ry *= s
					rz *= s
					rw *= s
					const Ax = rw * qx + rx * qw + ry * qz - rz * qy,
						Ay = rw * qy - rx * qz + ry * qw + rz * qx,
						Az = rw * qz + rx * qy - ry * qx + rz * qw,
						Aw = rw * qw - rx * qx - ry * qy - rz * qz
					qx = Ax
					qy = Ay
					qz = Az
					qw = Aw
				}
				const mx = i ? px + qx : qx,
					my = i ? py + qy : qy,
					mz = i ? pz + qz : qz,
					mw = i ? pw + qw : qw,
					s = 1 / Math.sqrt(mx * mx + my * my + mz * mz + mw * mw),
					o = (a + i) * 4
				q[o] = mx * s
				q[o + 1] = my * s
				q[o + 2] = mz * s
				q[o + 3] = mw * s
			}
		}
	}
	return sim
}
