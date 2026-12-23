// The head: loading it, and fast questions about its surface.
import { DoubleSide, MathUtils, Mesh, MeshStandardMaterial, Vector3 } from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { meshSdf } from "./sdf.js"

/** Loads one node of a glTF file as a single clay mesh with its transform baked in. */
export async function loadHead(url, nodeName) {
	const { scene } = await new GLTFLoader().loadAsync(url)
	scene.updateMatrixWorld(true)
	const node = scene.getObjectByName(nodeName)
	if (!node) throw new Error(`${url} has no node named "${nodeName}".`)
	const parts = []
	node.traverse((o) => {
		if (o.isMesh) parts.push(o.geometry.applyMatrix4(o.matrixWorld))
	})
	const geometry = mergeGeometries(parts)
	geometry.computeBoundingBox()
	const head = new Mesh(geometry, new MeshStandardMaterial({ color: 0xa8a4a0, roughness: 0.75, side: DoubleSide }))
	head.castShadow = head.receiveShadow = true
	return head
}

const ROWS = 128
const COLUMNS = 256

// Polar angle of the bundled bust's hairline every 11.25 degrees: forehead, temple, sideburn, over the ear, nape.
const HAIRLINE = [87, 86, 86, 90, 92, 99, 105, 107, 101, 80, 75, 77, 84, 93, 102, 107, 108]

/**
 * Answers "how far is the surface in this direction?" in constant time, for a head whose scalp can be seen
 * completely from one inner point (every real skull). All directions are measured from `center`; they need not
 * be normalised.
 *
 * Directions are stored by polar angle from the crown axis and azimuth around it (0 = front, 180 = nape). The
 * hairline is then one curve: the polar angle at which the scalp ends, given at evenly spaced azimuths from front
 * to nape and mirrored left to right.
 *
 * The defaults fit the bundled bust. For another head pass its own `center`, `crown` and `hairline`.
 *
 * One surface per direction knows skull, ears and neck, but no shoulders: for those there are `distance` and `body`.
 *
 * `distance` is the field of the head from meshSdf(), if it has to be baked in a special way.
 *
 * Shoulders that do not turn with the head are a mesh of their own. Pass their distance field, from meshSdf(), as `torso`:
 * hair then grows, falls and moves around them too, and a stroking hand feels them.
 */
export function createHeadField(mesh, { center = [0, 9.5, -4], crown = [0, 0.8, -0.6], hairline = HAIRLINE, torso = null, distance } = {}) {
	if (!mesh.geometry.index) throw new Error("The head needs an indexed geometry; run mergeVertices() on it first.")
	const origin = new Vector3(...center)
	const up = new Vector3(...crown).normalize()
	const front = new Vector3(0, 0, 1).addScaledVector(up, -up.z).normalize()
	const side = new Vector3().crossVectors(up, front)
	const table = bakeRadius(mesh.geometry, origin, up, front, side)
	let body

	// Result of the last locate(): shared on purpose, lookups run hundreds of thousands of times per rebuild.
	let polar = 0
	let around = 0

	function locate(x, y, z) {
		const length = Math.sqrt(x * x + y * y + z * z)
		polar = Math.acos(MathUtils.clamp((x * up.x + y * up.y + z * up.z) / length, -1, 1))
		around = Math.atan2(x * side.x + y * side.y + z * side.z, x * front.x + y * front.y + z * front.z)
	}

	function sample(polarAngle, azimuth) {
		const r = MathUtils.clamp((polarAngle / Math.PI) * ROWS - 0.5, 0, ROWS - 1.001)
		const c = (azimuth / (2 * Math.PI) + 0.5) * COLUMNS - 0.5 + COLUMNS
		const r0 = Math.floor(r)
		const c0 = Math.floor(c)
		const fr = r - r0
		const fc = c - c0
		const a = r0 * COLUMNS + (c0 % COLUMNS)
		const b = r0 * COLUMNS + ((c0 + 1) % COLUMNS)
		const t00 = table[a]
		const t01 = table[b]
		const t10 = table[a + COLUMNS]
		const t11 = table[b + COLUMNS]
		if (!(t00 && t01 && t10 && t11)) return 0
		return (t00 * (1 - fc) + t01 * fc) * (1 - fr) + (t10 * (1 - fc) + t11 * fc) * fr
	}

	return {
		mesh,
		center: origin,
		crown: up,

		/** Centimetres from the centre to the outer surface; 0 where the head is open. */
		radius(x, y, z) {
			locate(x, y, z)
			return sample(polar, around)
		},

		/** Outward unit normal of the surface in this direction. */
		normal(x, y, z, out) {
			locate(x, y, z)
			const p = polar
			const a = around
			const h = 0.04
			const sin = Math.max(Math.sin(p), 0.05)
			const r = sample(p, a) || 1
			const dPolar = (sample(p + h, a) - sample(p - h, a)) / (2 * h * r)
			const dAround = (sample(p, a + h / sin) - sample(p, a - h / sin)) / (2 * h * r)
			const cosP = Math.cos(p)
			const cosA = Math.cos(a)
			const sinA = Math.sin(a)
			return out
				.set(x, y, z)
				.normalize()
				.addScaledVector(up, dPolar * Math.sin(p))
				.addScaledVector(front, -dPolar * cosP * cosA + dAround * sinA)
				.addScaledVector(side, -dPolar * cosP * sinA - dAround * cosA)
				.normalize()
		},

		/** Signed centimetres along the scalp to the hairline: positive inside the scalp region. */
		hairline(x, y, z) {
			locate(x, y, z)
			const t = (Math.abs(around) / Math.PI) * (hairline.length - 1)
			const i = Math.min(Math.floor(t), hairline.length - 2)
			const at = (k) => hairline[k < 0 ? -k : k >= hairline.length ? 2 * hairline.length - 2 - k : k]
			const edge = catmullRom(at(i - 1), at(i), at(i + 1), at(i + 2), t - i)
			return (MathUtils.degToRad(edge) - polar) * (sample(polar, around) || 10) // no surface: still "outside"
		},

		torso,

		/** (x, y, z, out?) => cm to the whole mesh of the head, from meshSdf(). In the mesh's space; baked on first use. */
		get distance() {
			return (distance ??= meshSdf(mesh.geometry))
		},

		/** The same for everything solid at rest: head and torso. */
		get body() {
			return (body ??= torso ? nearer(this.distance, torso) : this.distance)
		},

		/** Degrees around the crown axis: 0 at the front, 180 at the nape, positive towards +X. */
		azimuth(x, y, z) {
			locate(x, y, z)
			return MathUtils.radToDeg(around)
		},
	}
}

/** Of two distance fields always the nearer surface, with its direction. */
function nearer(a, b) {
	const other = [0, 0, 0]
	return (x, y, z, out) => {
		const d = a(x, y, z, out)
		const e = b(x, y, z, other)
		if (d <= e) return d
		if (out) for (let c = 0; c < 3; c++) out[c] = other[c]
		return e
	}
}

function catmullRom(a, b, c, d, t) {
	return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
}

const MAX_HITS = 8
const GAP = 3 // cm

/**
 * Surface distance for every cell of the direction table; 0 where nothing is hit. Where a direction meets several
 * surfaces, it is the outer side of the first solid part: an ear counts as part of the skull (small gap), a shoulder
 * behind the neck does not.
 */
function bakeRadius(geometry, origin, up, front, side) {
	const hits = new Float32Array(ROWS * COLUMNS * MAX_HITS).fill(Infinity)
	const position = geometry.attributes.position
	const index = geometry.index
	const [a, b, c, ab, bc, ca, normal, middle, d] = Array.from({ length: 9 }, () => new Vector3())
	const rowStep = Math.PI / ROWS
	const columnStep = (2 * Math.PI) / COLUMNS

	for (let i = 0; i < index.count; i += 3) {
		a.fromBufferAttribute(position, index.getX(i)).sub(origin)
		b.fromBufferAttribute(position, index.getX(i + 1)).sub(origin)
		c.fromBufferAttribute(position, index.getX(i + 2)).sub(origin)
		// A direction hits the triangle when it lies on the same side of all three planes through the centre.
		ab.crossVectors(a, b)
		bc.crossVectors(b, c)
		ca.crossVectors(c, a)
		normal.copy(ab).add(bc).add(ca)
		const volume = normal.dot(a)
		if (Math.abs(volume) < 1e-9) continue
		const sign = Math.sign(volume)

		// Visit only the cells inside the cone around the triangle.
		middle
			.copy(a)
			.normalize()
			.addScaledVector(b, 1 / b.length())
			.addScaledVector(c, 1 / c.length())
			.normalize()
		const spread = Math.acos(Math.min(1, middle.dot(a) / a.length(), middle.dot(b) / b.length(), middle.dot(c) / c.length()))
		const p = Math.acos(MathUtils.clamp(middle.dot(up), -1, 1))
		const q = Math.atan2(middle.dot(side), middle.dot(front))
		const coversPole = p < spread || Math.PI - p < spread
		const reach = coversPole ? Math.PI : Math.asin(Math.min(1, Math.sin(spread) / Math.sin(p)))
		const row0 = Math.max(0, Math.floor((p - spread) / rowStep - 0.5))
		const row1 = Math.min(ROWS - 1, Math.ceil((p + spread) / rowStep - 0.5))
		const column0 = Math.floor((q - reach + Math.PI) / columnStep - 0.5)
		const column1 = Math.min(column0 + COLUMNS - 1, Math.ceil((q + reach + Math.PI) / columnStep - 0.5))

		for (let row = row0; row <= row1; row++) {
			const rowAngle = (row + 0.5) * rowStep
			for (let column = column0; column <= column1; column++) {
				const columnAngle = (column + 0.5) * columnStep - Math.PI
				const s = Math.sin(rowAngle)
				d.copy(up)
					.multiplyScalar(Math.cos(rowAngle))
					.addScaledVector(front, s * Math.cos(columnAngle))
					.addScaledVector(side, s * Math.sin(columnAngle))
				if (d.dot(ab) * sign < -1e-7 || d.dot(bc) * sign < -1e-7 || d.dot(ca) * sign < -1e-7) continue
				insert(volume / normal.dot(d), (row * COLUMNS + ((column + COLUMNS) % COLUMNS)) * MAX_HITS)
			}
		}
	}

	// Keeps the nearest hits of a cell in ascending order.
	function insert(distance, start) {
		for (let k = start; k < start + MAX_HITS; k++) {
			if (distance >= hits[k]) continue
			const farther = hits[k]
			hits[k] = distance
			distance = farther
		}
	}

	const table = new Float32Array(ROWS * COLUMNS)
	for (let cell = 0; cell < table.length; cell++) {
		let k = cell * MAX_HITS
		if (hits[k] === Infinity) continue
		while (k + 1 < (cell + 1) * MAX_HITS && hits[k + 1] - hits[k] < GAP) k++
		table[cell] = hits[k]
	}
	return table
}
