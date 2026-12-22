// Cards follow strands in the vertex shader (DESIGN 6). Tested: same picture as skinning on the CPU, see "gpu" in drive.js.
const FOLLOW = /* glsl */ `
	uniform highp sampler2D strandMap; // two texels per particle: moved origin, rotation
	uniform vec4 hand[48]; // capsules in hair space: end a + radius, end b + radius
	uniform int handCount;
	uniform vec4 palm; // pressing direction; the first palm.w capsules are one-sided
	attribute vec3 core; // centre of the card row in the styled pose
	attribute vec3 bind; // particle on its strand (negative: not simulated), the same on a second strand, weight of the second
	vec3 turned(const in vec4 q, const in vec3 p) { return p + 2.0 * cross(q.xyz, cross(q.xyz, p) + q.w * p); }
	vec4 strandTexel(const in int i, const in int k) { return texelFetch(strandMap, ivec2((i % 512) * 2 + k, i / 512), 0); }
	vec3 follow(const in float at, const in vec3 p, out vec4 q) {
		int i = int(at);
		float f = fract(at);
		vec4 a = strandTexel(i, 1), b = strandTexel(i + 1, 1);
		q = normalize(mix(a, dot(a, b) < 0.0 ? -b : b, f));
		return mix(turned(a, p) + strandTexel(i, 0).xyz, turned(b, p) + strandTexel(i + 1, 0).xyz, f);
	}
	vec3 pushed(vec3 c, const in float give) {
		for (int m = 0; m < handCount; m++) {
			vec4 a = hand[2 * m], b = hand[2 * m + 1];
			vec3 ab = b.xyz - a.xyz, r = c - a.xyz;
			float t = clamp(dot(r, ab) / dot(ab, ab), 0.0, 1.0), R = mix(a.w, b.w, t);
			vec3 n = r - ab * t;
			if (float(m) < palm.w) {
				float s = dot(n, palm.xyz);
				vec3 l = n - s * palm.xyz;
				float f = dot(l, l) / (R * R * 1.7);
				if (f < 1.0 && s > -3.0) c += palm.xyz * max(0.0, R * sqrt(1.0 - f) + 0.05 - s) * give;
			} else {
				float d = length(n);
				if (d < R + 0.1) c += n / max(d, 1e-4) * (R + 0.1 - d) * give;
			}
		}
		return c;
	}
`
const PLACE = /* glsl */ `
	vec4 turn = vec4(0.0, 0.0, 0.0, 1.0);
	vec3 centre = bind.x < 0.0 ? core : follow(bind.x, core, turn);
	centre = pushed(centre, shade.w);
`

function gpuFollow(T, mesh, sim) {
	const rows = Math.ceil(sim.N / 512)
	const data = new Float32Array(1024 * rows * 4)
	const map = new T.DataTexture(data, 1024, rows, T.RGBAFormat, T.FloatType)
	const uniforms = { strandMap: { value: map }, hand: { value: new Float32Array(192) }, handCount: { value: 0 }, palm: { value: new Float32Array(4) } }

	const card = mesh.material
	Object.assign(card.uniforms, uniforms)
	card.vertexShader = card.vertexShader
		.replace("void main() {", `${FOLLOW}\nvoid main() {`)
		.replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${PLACE}\nobjectNormal = turned(turn, objectNormal);`)
		.replace("vec3 direction = strand;", "vec3 direction = turned(turn, strand);")
		.replace("transformed = swayed(transformed);", "transformed = centre + turned(turn, position - core);")
	card.needsUpdate = true
	const depth = mesh.customDepthMaterial
	depth.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, uniforms)
		shader.vertexShader = shader.vertexShader
			.replace("void main() {", `attribute vec4 shade;\n${FOLLOW}\nvoid main() {`)
			.replace("#include <begin_vertex>", `#include <begin_vertex>\n${PLACE}\ntransformed = centre + turned(turn, position - core);`)
	}
	depth.needsUpdate = true

	return function update(caps) {
		const { x, y, q } = sim
		for (let i = 0; i < sim.N; i++) {
			const o = i * 3,
				r = i * 4,
				k = i * 8,
				a = q[r],
				b = q[r + 1],
				c = q[r + 2],
				w = q[r + 3]
			const ux = 2 * (b * y[o + 2] - c * y[o + 1]),
				uy = 2 * (c * y[o] - a * y[o + 2]),
				uz = 2 * (a * y[o + 1] - b * y[o])
			data[k] = x[o] - (y[o] + w * ux + b * uz - c * uy)
			data[k + 1] = x[o + 1] - (y[o + 1] + w * uy + c * ux - a * uz)
			data[k + 2] = x[o + 2] - (y[o + 2] + w * uz + a * uy - b * ux)
			data[k + 4] = a
			data[k + 5] = b
			data[k + 6] = c
			data[k + 7] = w
		}
		map.needsUpdate = true
		uniforms.handCount.value = caps ? caps.length / 8 : 0
		if (caps) uniforms.hand.value.set(caps)
		uniforms.palm.value.set(caps?.side ? [...caps.side, caps.flat] : [0, 0, 0, 0])
	}
}
