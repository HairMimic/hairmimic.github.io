// How hair looks: the card shader, its shadow, and the cap under the cards.
import {
	Color,
	CustomBlending,
	DoubleSide,
	MaxEquation,
	MeshDepthMaterial,
	MeshStandardMaterial,
	OneFactor,
	RGBADepthPacking,
	ShaderMaterial,
	UniformsLib,
	UniformsUtils,
	ZeroFactor,
} from "three"

// Sway in the wind: slow waves, scaled by how loose each point is. Shared by the cards and their shadow.
const sway = /* glsl */ `
	attribute vec4 shade;
	uniform float time;
	uniform float wind;
	vec3 swayed(const in vec3 point) {
		vec3 wave = vec3(sin(time * 1.7 + point.y * 0.18 + point.x * 0.1), 0.25 * sin(time * 2.3 + point.x * 0.2), cos(time * 1.3 + point.y * 0.15 + point.z * 0.1));
		return point + wave * wind * shade.w;
	}
`

// `uv1` is declared by three, because the material has a map on texture channel 1.
const vertexShader = /* glsl */ `
	attribute vec3 strand;
	varying vec2 vAtlasUv;
	varying float vAlong; // 0 at the root, 1 at the tip
	varying vec3 vShade; // openness, brightness (negative = mirrored), length in cm
	varying vec3 vStrand;
	varying vec3 vNormal;
	varying vec3 vViewPosition;
	#include <common>
	#include <shadowmap_pars_vertex>
	${sway}

	void main() {
		vAtlasUv = uv1;
		vAlong = uv.x;
		vShade = shade.xyz;
		#include <beginnormal_vertex>
		#include <defaultnormal_vertex>
		vNormal = transformedNormal;
		vec3 direction = strand;
		#ifdef USE_INSTANCING
			direction = mat3(instanceMatrix) * direction;
		#endif
		vStrand = normalMatrix * direction;
		#include <begin_vertex>
		transformed = swayed(transformed);
		#include <project_vertex>
		#include <worldpos_vertex>
		#ifdef USE_SHADOWMAP
			// Look the shadow up a little outside the hair: cards lying on each other must not blacken one another.
			worldPosition.xyz += inverseTransformDirection(transformedNormal, viewMatrix) * 0.7;
		#endif
		#include <shadowmap_vertex>
		vViewPosition = -mvPosition.xyz;
	}
`

// Lights and shadows come from three's own loop: it calls RE_Direct for every light in the scene.
const fragmentShader = /* glsl */ `
	uniform sampler2D map;
	uniform sampler2D normalMap;
	uniform float bumps;
	uniform vec3 rootColor;
	uniform vec3 tipColor;
	uniform float shine;
	varying vec2 vAtlasUv;
	varying float vAlong;
	varying vec3 vShade;
	varying vec3 vStrand;
	varying vec3 vNormal;
	varying vec3 vViewPosition;
	#include <common>
	#include <packing>
	#include <alphatest_pars_fragment>
	#include <lights_pars_begin>
	#include <shadowmap_pars_fragment>

	struct HairMaterial {
		vec3 color;
		vec3 strand;
		float shift; // moves the highlight along the strand, different for every hair
		float open; // 1 on the surface of the hairstyle, towards 0 deep inside
	};

	// Kajiya-Kay: a strand is brightest where the half vector is perpendicular to it.
	float lobe(const in vec3 strand, const in vec3 halfway, const in float exponent) {
		float along = dot(strand, halfway);
		return smoothstep(-1.0, 0.0, along) * pow(max(0.0, 1.0 - along * along), exponent * 0.5);
	}

	void RE_Direct_Hair(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in HairMaterial material, inout ReflectedLight reflectedLight) {
		float wrapped = saturate((dot(geometryNormal, directLight.direction) + 0.3) / 1.3);
		vec3 light = directLight.color * wrapped * material.open;
		vec3 halfway = normalize(directLight.direction + geometryViewDir);
		float sharp = lobe(normalize(material.strand + geometryNormal * (material.shift - 0.1)), halfway, 120.0);
		float wide = lobe(normalize(material.strand + geometryNormal * (material.shift + 0.1)), halfway, 18.0);
		reflectedLight.directDiffuse += light * BRDF_Lambert(material.color);
		vec3 tint = mix(vec3(1.0), tipColor / max(max(tipColor.r, tipColor.g), max(tipColor.b, 1e-3)), 0.6);
		reflectedLight.directSpecular += light * shine * tint * (0.055 * sharp + (0.008 + 0.2 * material.color) * wide);
	}

	void RE_IndirectDiffuse_Hair(const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in HairMaterial material, inout ReflectedLight reflectedLight) {
		reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert(material.color) * material.open;
	}

	#define RE_Direct RE_Direct_Hair
	#define RE_IndirectDiffuse RE_IndirectDiffuse_Hair

	void main() {
		vec4 texel = texture2D(map, vAtlasUv);

		// Thin strands fade out in the smaller mip levels; raise alpha to keep the hair as dense as up close.
		vec2 size = vec2(textureSize(map, 0));
		vec2 dx = dFdx(vAtlasUv) * size;
		vec2 dy = dFdy(vAtlasUv) * size;
		float level = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
		// Every strand starts at its own distance from the root, up to half a centimetre, so that no card shows a straight end.
		float start = fract(sin(floor(vAtlasUv.x * 380.0) + floor(vShade.y * 97.0)) * 4375.5) * min(0.5, vShade.z * 0.15);
		float rooted = smoothstep(start, start + 0.2, vAlong * vShade.z);
		vec4 diffuseColor = vec4(1.0, 1.0, 1.0, texel.a * (1.0 + 0.3 * level) * rooted);
		#include <alphatest_fragment>

		float brightness = pow(dot(texel.rgb, vec3(1.0 / 0.39)), 1.5); // about 1 on average over an atlas, with more contrast between strands
		vec3 strand = normalize(vStrand);
		vec3 normal = normalize(vNormal);
		vec2 bump = (texture2D(normalMap, vAtlasUv).xy * 2.0 - 1.0) * bumps;
		normal = normalize(normal + cross(strand, normal) * bump.x * sign(vShade.y) + strand * bump.y);

		HairMaterial material;
		// Raising the colour to a power lightens a strand the way bleaching does: brighter and less saturated.
		material.color = pow(mix(rootColor, tipColor, vAlong), vec3(inversesqrt(abs(vShade.y)))) * brightness;
		material.strand = strand;
		material.shift = (brightness - 1.0) * 0.14 + (fract(vShade.y * 31.0) - 0.5) * 0.06;
		material.open = vShade.x * mix(0.5, 1.0, smoothstep(0.0, 0.35, vAlong)); // roots sit in each other's shade

		ReflectedLight reflectedLight = ReflectedLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
		#include <lights_fragment_begin>
		#include <lights_fragment_maps>
		#include <lights_fragment_end>

		gl_FragColor = vec4(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular, diffuseColor.a);
		#include <tonemapping_fragment>
		#include <colorspace_fragment>
	}
`

/** The card material. Colours and `shine` are uniforms, so changing them needs no rebuild. */
export function createHairMaterial({ map, normalMap }) {
	const alphaTest = 0.3
	const material = new ShaderMaterial({
		vertexShader,
		fragmentShader,
		lights: true,
		side: DoubleSide,
		alphaTest,
		alphaToCoverage: true, // soft edges from multisampling, without sorting: cards write depth like solid geometry
		// Coverage is computed from a partial alpha, which must not stay in the canvas: the page would shine through every
		// hair edge. So colour replaces what was there, while alpha keeps the larger value.
		blending: CustomBlending,
		blendSrc: OneFactor,
		blendDst: ZeroFactor,
		blendEquationAlpha: MaxEquation,
		uniforms: {
			...UniformsUtils.clone(UniformsLib.lights),
			map: { value: map },
			normalMap: { value: normalMap },
			bumps: { value: normalMap ? 0.4 : 0 },
			alphaTest: { value: alphaTest },
			rootColor: { value: new Color() },
			tipColor: { value: new Color() },
			shine: { value: 1 },
			wind: { value: 0 }, // cm of travel at the tips of long hair; the page advances `time` (seconds)
			time: { value: 0 },
		},
	})
	material.map = map // the shadow pass copies this and alphaTest onto the depth material
	return material
}

/**
 * Draws the cards into the shadow map. Map and alpha test come from the card material, so strands cast shadows, not
 * whole cards, and the shadow sways along.
 */
export function createHairDepthMaterial({ uniforms }) {
	const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide })
	material.onBeforeCompile = (shader) => {
		shader.uniforms.time = uniforms.time
		shader.uniforms.wind = uniforms.wind
		shader.vertexShader = shader.vertexShader
			.replace("void main() {", `${sway}\nvoid main() {`)
			.replace("#include <begin_vertex>", "#include <begin_vertex>\n\ttransformed = swayed(transformed);")
	}
	return material
}

/**
 * Hair colour painted on the scalp, so that no skin shows between the cards. Vertex alpha says where it starts (0) and
 * where it is solid (1) and may lie outside that range: easing per pixel keeps the edge smooth on large triangles.
 */
export function createCapMaterial() {
	const material = new MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.9 })
	material.onBeforeCompile = (shader) => {
		shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n\tdiffuseColor.a = smoothstep(0.0, 1.0, diffuseColor.a);")
	}
	return material
}
