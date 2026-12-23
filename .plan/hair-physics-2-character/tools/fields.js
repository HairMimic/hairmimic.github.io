// Are the two distance fields of a body right? For every triangle of the visible surface: 1 cm under it must be inside, 1 cm above
// it outside. Evaluated in hair.html?body=woman, prints counts and where the wrong places are. Places near the open ends (neck, arms)
// do not count.
;(async () => {
	const { Vector3 } = await import("/src/three.module.js")
	const { body, field } = __hair
	const started = performance.now()
	field.distance(0, 0, 0)
	const out = [`head field ${field.distance.size}, trunk field ${field.torso.size}, first use of the head field ${(performance.now() - started).toFixed(0)} ms`]
	const [a, b, c, n, p] = Array.from({ length: 5 }, () => new Vector3())
	body.object.updateMatrixWorld(true)
	const neck = body.object.getObjectByName("neck02").getWorldPosition(new Vector3()).y
	const socket = body.arms[0].socket
	const wrong = { under: [], above: [] }
	let count = 0
	for (const part of body.parts) {
		const { geometry } = part
		const bare = 3 * (geometry.userData.bare ?? geometry.index.count / 3)
		for (let t = 0; t < bare; t += 3) {
			;[a, b, c].forEach((v, k) => part.getVertexPosition(geometry.index.getX(t + k), v).applyMatrix4(part.matrixWorld))
			n.crossVectors(p.subVectors(b, a), c.clone().sub(a))
			if (n.length() < 0.02) continue // slivers have no direction
			n.normalize()
			const m = a.clone().add(b).add(c).divideScalar(3)
			const { skinIndex, skinWeight } = geometry.attributes
			const first = geometry.index.getX(t)
			let best = 0
			for (let k = 1; k < 4; k++) if (skinWeight.getComponent(first, k) > skinWeight.getComponent(first, best)) best = k
			const bone = part.skeleton.bones[skinIndex.getComponent(first, best)].name
			const toSocket = Math.min(m.distanceTo(socket), m.distanceTo(new Vector3(-socket.x, socket.y, socket.z)))
			if (/head|neck03|lowerarm|wrist|finger|metacarpal/.test(bone) || (/upperarm/.test(bone) && toSocket > 6) || m.y > neck) continue
			// The armpit, where arm and flank touch: 1 cm above one of them is inside the other
			if (Math.abs(m.x) > Math.abs(socket.x) - 5 && m.y < socket.y - 4) continue
			count++
			p.copy(m).addScaledVector(n, -1)
			const under = field.body(p.x, p.y, p.z) // both together, as hair feels them
			p.copy(m).addScaledVector(n, 1)
			const above = field.body(p.x, p.y, p.z)
			if (under > 0) wrong.under.push([...m.toArray().map(Math.round), +under.toFixed(1)])
			if (above < 0) wrong.above.push([...m.toArray().map(Math.round), +above.toFixed(1)])
		}
	}
	for (const [name, list] of Object.entries(wrong)) out.push(`${name}: ${list.length} of ${count} wrong (${((list.length / count) * 100).toFixed(2)}%), on the shoulders ${list.filter(([x, y]) => y > -16).length}; e.g. ${JSON.stringify(list.slice(0, 14))}`)
	return out.join("\n")
})()
