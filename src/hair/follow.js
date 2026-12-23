// Hair that moves: everything that draws hair finds its place in the vertex shader, from one small texture with all
// particles of the solver. Hair that is not simulated runs through the same shader and stays where it is.
import { DataTexture, FloatType, RGBAFormat } from "three"

const PER_ROW = 512 // particles per row of the texture, two texels each
const MAX_CAPSULES = 32

// `core` is the centre of a card's cross-section, so that both edges of a ribbon move together. `bind` holds its place on its
// strand (see createStrands, negative = not simulated) and how far a hand may push it, 0 to 1.
const FUNCTIONS = /* glsl */ `
	uniform highp sampler2D strandMap; // per particle: where the styled origin went, and the rotation
	uniform vec4 hand[${MAX_CAPSULES * 2}]; // capsules: one end and its radius, the other end and its radius
	uniform int capsules;
	uniform vec4 presses[${MAX_CAPSULES}]; // where each of the first capsules presses hair, and from how far behind its middle
	uniform int pressing; // how many these are
	uniform vec4 around; // sphere around all capsules: most hair is nowhere near
	attribute vec2 bind;
	#ifndef LINES
		attribute vec3 core;
	#endif

	vec3 turned(const in vec4 q, const in vec3 p) {
		return p + 2.0 * cross(q.xyz, cross(q.xyz, p) + q.w * p);
	}

	vec4 particle(const in int i, const in int part) {
		return texelFetch(strandMap, ivec2((i % ${PER_ROW}) * 2 + part, i / ${PER_ROW}), 0);
	}

	// Carries a point along with its strand, blended between the two nearest particles. Also returns their rotation.
	vec3 follow(const in float at, const in vec3 p, out vec4 turn) {
		int i = int(at);
		float f = fract(at);
		vec4 a = particle(i, 1);
		vec4 b = particle(i + 1, 1);
		turn = normalize(mix(a, dot(a, b) < 0.0 ? -b : b, f));
		return mix(turned(a, p) + particle(i, 0).xyz, turned(b, p) + particle(i + 1, 0).xyz, f);
	}

	// Out of the hand: the few cards that the strands did not take along. Twice, because the way out of one finger may lead into
	// the next. No part of a card may lie in a finger, so half of its width counts, which is the vector wide.
	vec3 pushed(vec3 p, const in float give, const in vec3 wide) {
		if (capsules == 0 || distance(p, around.xyz) > around.w) return p;
		for (int k = 0; k < 2 * capsules; k++) {
			int m = k % capsules;
			vec4 a = hand[2 * m];
			vec4 b = hand[2 * m + 1];
			vec3 along = b.xyz - a.xyz;
			vec3 n = p - a.xyz;
			float t = clamp(dot(n, along) / dot(along, along), 0.0, 1.0);
			float radius = mix(a.w, b.w, t);
			if (m < pressing) {
				// Where the way out in this direction is longest: on a slanting finger that is not the point nearest to p
				vec3 side = presses[m].xyz;
				float down = dot(along, side);
				vec3 level = along - down * side;
				float w = max(length(level), 1e-3);
				float u = clamp((dot(n, level) / w + radius * down / length(along)) / w, 0.0, 1.0);
				float r = mix(a.w, b.w, u);
				vec3 q = n - along * u;
				float at = dot(q, side);
				if (at > -presses[m].w) {
					float l = max(0.0, length(q - at * side) - 0.8 * length(wide));
					float f = l * l / (r * r * 1.7);
					if (f < 1.0) p += side * max(0.0, r * sqrt(1.0 - f) + 0.05 - at) * give;
					continue;
				}
			}
			n -= along * t;
			float d = max(length(n), 1e-4);
			p += n / d * max(0.0, radius + 0.1 + abs(dot(n, wide)) / d - d) * give;
		}
		return p;
	}
`

const PLACE = /* glsl */ `
		vec4 turn = vec4(0.0, 0.0, 0.0, 1.0);
		vec3 styled = core;
		vec3 centre = bind.x < 0.0 ? styled : follow(bind.x, styled, turn);
		centre = pushed(centre, bind.y, turned(turn, position - styled));
`

/** Makes a vertex shader built from three's chunks follow the strands. `turned(turn, v)` then turns any other direction. */
export function followStrands(vertexShader) {
	return vertexShader
		.replace("void main() {", `${FUNCTIONS}\n\tvoid main() {${PLACE}`)
		.replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n\t\tobjectNormal = turned(turn, objectNormal);")
		.replace("#include <begin_vertex>", "#include <begin_vertex>\n\t\ttransformed = centre + turned(turn, position - styled);")
}

/** The strand texture and the hand, shared by all materials of one head of hair. Everything is in hair space. */
export function createFollow() {
	let texture = null
	const uniforms = {
		strandMap: { value: null },
		hand: { value: new Float32Array(MAX_CAPSULES * 8) },
		capsules: { value: 0 },
		presses: { value: new Float32Array(MAX_CAPSULES * 4) },
		pressing: { value: 0 },
		around: { value: new Float32Array(4) },
	}

	return {
		uniforms,

		/** Makes one of three's own materials follow. Lines have no width, so each point is its own centre. */
		attach(material) {
			if (material.isLineBasicMaterial) material.defines = { LINES: "", core: "position" }
			material.onBeforeCompile = (shader) => {
				Object.assign(shader.uniforms, uniforms)
				shader.vertexShader = followStrands(shader.vertexShader)
			}
			return material
		},

		/** Sends positions and rotations of a solver to the GPU. */
		upload({ count, position: x, styled: y, rotation: q }) {
			if (!count) return // a style without moving hair
			const rows = Math.ceil(count / PER_ROW)
			if (!texture || texture.image.height < rows) {
				texture?.dispose()
				texture = new DataTexture(new Float32Array(PER_ROW * 2 * rows * 4), PER_ROW * 2, rows, RGBAFormat, FloatType)
				uniforms.strandMap.value = texture
			}
			const { data } = texture.image
			for (let i = 0, o = 0, r = 0, k = 0; i < count; i++, o += 3, r += 4, k += 8) {
				// Stored is x - rotate(q, y), so that the shader only turns a point and adds.
				const a = q[r]
				const b = q[r + 1]
				const c = q[r + 2]
				const w = q[r + 3]
				const u = 2 * (b * y[o + 2] - c * y[o + 1])
				const v = 2 * (c * y[o] - a * y[o + 2])
				const t = 2 * (a * y[o + 1] - b * y[o])
				data[k] = x[o] - (y[o] + w * u + b * t - c * v)
				data[k + 1] = x[o + 1] - (y[o + 1] + w * v + c * u - a * t)
				data[k + 2] = x[o + 2] - (y[o + 2] + w * t + a * v - b * u)
				data[k + 4] = a
				data[k + 5] = b
				data[k + 6] = c
				data[k + 7] = w
			}
			texture.needsUpdate = true
		},

		/** Capsules of the hand, 8 numbers each, of which the first `flat` press towards their side, 4 numbers each. Without any: no hand. */
		setHand(capsules, count = 0, sides = null, flat = 0) {
			const used = Math.min(count, MAX_CAPSULES)
			uniforms.capsules.value = used
			for (let i = 0; i < used * 8; i++) uniforms.hand.value[i] = capsules[i]
			uniforms.pressing.value = sides ? flat : 0
			for (let i = 0; sides && i < flat * 4; i++) uniforms.presses.value[i] = sides[i]
			// 3 cm more than the capsules, because a pressing hand also takes hair along that is this deep below it
			let [x, y, z, reach] = [0, 0, 0, 0]
			for (let i = 0; i < used * 8; i += 4) {
				x += capsules[i] / (used * 2)
				y += capsules[i + 1] / (used * 2)
				z += capsules[i + 2] / (used * 2)
			}
			for (let i = 0; i < used * 8; i += 4) {
				const dx = capsules[i] - x
				const dy = capsules[i + 1] - y
				const dz = capsules[i + 2] - z
				reach = Math.max(reach, Math.sqrt(dx * dx + dy * dy + dz * dz) + capsules[i + 3] + 3)
			}
			const around = uniforms.around.value
			around[0] = x
			around[1] = y
			around[2] = z
			around[3] = reach
		},

		dispose() {
			texture?.dispose()
		},
	}
}
