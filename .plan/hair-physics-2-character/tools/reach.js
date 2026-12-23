// Can the arm bring its hand to every place around head and chest like a person? Palm on the surface, fingers in the most comfortable
// of 24 directions. Prints how many places break a limit and which. Evaluated in hair.html?body=...
;(async () => {
	const T = await import("/src/three.module.js")
	const { createHandPose, LIMITS } = await import("/src/hair/arm.js")
	const { body, field, renderer } = window.__hair
	renderer.setAnimationLoop(null)
	body.pose({})
	const out = []
	const [n, p, d, a, b] = Array.from({ length: 5 }, () => new T.Vector3())
	const g = [0, 0, 0]
	for (const arm of body.arms) {
		const { side } = arm
		const places = []
		// Around the head: from the forehead over the side to the back of the head, from under the ear to the crown
		for (let azimuth = 10; azimuth <= 150; azimuth += 10)
			for (let elevation = -35; elevation <= 80; elevation += 11.5) {
				const [az, e] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180]
				d.set(Math.sin(az) * Math.cos(e) * side, Math.sin(e), Math.cos(az) * Math.cos(e))
				places.push([d.clone().multiplyScalar(28).add(field.center), d.clone().negate(), `head ${azimuth}/${elevation}`])
			}
		// In front of shoulder and chest
		for (let x = 4; x <= 15; x += 2.2) for (let y = -8; y >= -34; y -= 3.7) places.push([new T.Vector3(x * side, y, 30), new T.Vector3(0, 0, -1), `chest ${x.toFixed(0)}/${y.toFixed(0)}`])
		const bad = []
		const seen = { error: 0, flex: 0, aside: 0, twist: 0, elbow: 0, strain: 0, inside: Infinity }
		const worst = []
		for (const [from, towards, name] of places) {
			// Inwards until the palm would lie on 1.5 cm of hair
			p.copy(from)
			for (let i = 0; i < 60; i++) {
				const free = field.body(p.x, p.y, p.z) - 2.7
				if (free < 0.02) break
				p.addScaledVector(towards, Math.min(free, 2))
			}
			field.body(p.x, p.y, p.z, g)
			n.set(...g).negate().normalize()
			a.crossVectors(n, Math.abs(n.y) > 0.9 ? b.set(0, 0, 1) : b.set(0, 1, 0)).normalize()
			b.crossVectors(n, a)
			let best = null
			for (let k = 0; k < 24; k++) {
				const pose = createHandPose()
				const t = (k * Math.PI) / 12
				pose.palm.copy(n)
				pose.along.copy(a).multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t))
				pose.wrist.copy(p).addScaledVector(pose.along, -5) // the middle of the palm lies on the place
				const { strain } = arm.reach(pose)
				if (!best || strain < best.strain) best = { strain, pose }
			}
			const angles = { ...arm.reach(best.pose) }
			body.object.updateMatrixWorld(true)
			const error = arm.wrist.bone.getWorldPosition(new T.Vector3()).distanceTo(best.pose.wrist)
			const elbow = arm.elbow.place
			const inside = field.torso(elbow.x, elbow.y, elbow.z)
			const broken = []
			if (error > 0.5) broken.push(`off by ${error.toFixed(1)}`)
			for (const key of ["flex", "aside", "twist", "elbow"]) if (angles[key] < LIMITS[key][0] || angles[key] > LIMITS[key][1]) broken.push(`${key} ${angles[key].toFixed(0)}`)
			if (inside < 0) broken.push(`elbow ${(-inside).toFixed(1)} deep`)
			seen.error = Math.max(seen.error, error)
			seen.inside = Math.min(seen.inside, inside)
			for (const key of ["flex", "aside", "twist", "elbow", "strain"]) seen[key] = Math.max(seen[key], Math.abs(angles[key]))
			if (broken.length) bad.push(`${name}: ${broken.join(", ")}`)
			worst.push([angles.strain, name, `flex ${angles.flex.toFixed(0)} aside ${angles.aside.toFixed(0)} twist ${angles.twist.toFixed(0)} elbow ${angles.elbow.toFixed(0)}`])
		}
		worst.sort((x, y) => y[0] - x[0])
		out.push(`${side > 0 ? "left" : "right"} hand, ${places.length} places: ${bad.length} break a limit; wrist off by at most ${seen.error.toFixed(3)} cm; largest flex ${seen.flex.toFixed(0)}, aside ${seen.aside.toFixed(0)}, twist ${seen.twist.toFixed(0)}, elbow ${seen.elbow.toFixed(0)}; elbow at least ${seen.inside.toFixed(1)} cm outside`)
		out.push("  broken: " + (bad.slice(0, 40).join("; ") || "none"))
		out.push("  hardest: " + worst.slice(0, 6).map(([s, name, what]) => `${name} ${s.toFixed(1)} (${what})`).join("; "))
		out.push(`  easy (below 1): ${worst.filter(([s]) => s < 1).length}, fair (1 to 3): ${worst.filter(([s]) => s >= 1 && s < 3).length}`)
	}
	return out.join("\n")
})()
