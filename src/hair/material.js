// How hair looks: the shader of cards and of thin strands, their shadow, and the cap under the cards.
import {
	Color,
	CustomBlending,
	DoubleSide,
	MaxEquation,
	MeshDepthMaterial,
	MeshStandardMaterial,
	NoBlending,
	OneFactor,
	RGBADepthPacking,
	ShaderChunk,
	ShaderMaterial,
	UniformsLib,
	UniformsUtils,
	ZeroFactor,
} from "three"
import { followStrands } from "./follow.js"

// Brings a point of hair to its place on the moving strand. `own` declares what else is needed, `place` may still change mvPosition, `light` comes last.
const vertex = ({ own, place, light = "" }) =>
	followStrands(/* glsl */ `
	attribute vec3 strand;
	attribute vec3 shade;
	attribute vec4 seen;
	varying vec2 vAtlasUv;
	varying float vAlong; // 0 at the root, 1 at the tip
	varying vec3 vShade; // openness, brightness (negative = mirrored), length in cm
	varying vec4 vSeen; // light from direction l gets here with the share w + dot(xyz, l)
	varying vec3 vStrand;
	varying vec3 vNormal;
	varying vec3 vViewPosition;
	#include <common>
	${own}

	void main() {
		vAtlasUv = uv1;
		vAlong = uv.x;
		vShade = shade;
		#include <beginnormal_vertex>
		#include <defaultnormal_vertex>
		vNormal = transformedNormal;
		vec3 direction = turned(turn, strand);
		vec3 side = turned(turn, seen.xyz);
		#ifdef USE_INSTANCING
			direction = mat3(instanceMatrix) * direction;
			side = mat3(instanceMatrix) * side;
		#endif
		vStrand = normalMatrix * direction;
		side = normalMatrix * side;
		vSeen = vec4(side * length(seen.xyz) / max(length(side), 1e-6), seen.w); // the head may be scaled, light is not
		#include <begin_vertex>
		#include <project_vertex>
		${place}
		gl_Position = projectionMatrix * mvPosition;
		#include <worldpos_vertex>
		#ifdef USE_SHADOWMAP
			// Look the shadow up a little outside the hair: cards lying on each other must not blacken one another.
			worldPosition.xyz += inverseTransformDirection(transformedNormal, viewMatrix) * 0.7;
		#endif
		#include <shadowmap_vertex>
		vViewPosition = -mvPosition.xyz;
		${light}
	}
`)

// What hair does with light. Lights and shadows come from three's own loop: it calls RE_Direct for every light in the scene.
const LIGHT = /* glsl */ `
	struct HairMaterial {
		vec3 color;
		vec3 strand;
		float shift; // moves the highlight along the strand, different for every hair
		float open; // 1 on the surface of the hairstyle, towards 0 deep inside
		float rooted; // roots sit in each other's shade
		vec3 sheen; // colour of the highlight: white mixed with the hair's own, as bright as the card
	};

	float bell(const in float width, const in float x) {
		return exp(-0.5 * x * x / (width * width)) / (2.5066 * width);
	}

	float fresnel(const in float c) {
		return 0.0466 + 0.9534 * pow(1.0 - c, 5.0);
	}

	// The three ways of light through a hair: x = off its surface (R), y = straight through (TT), z = in, off the back wall and out again (TRT). On the
	// last two it takes on colour, tt and trt. After Marschner 2003, in the cheap form of Karis 2016, but wider: the hairs of a lock do not all lie in the
	// same direction, and light that shines through has passed more than one of them.
	vec3 ways(const in vec3 T, const in vec3 L, const in vec3 V, const in vec3 color, const in float shift, out vec3 tt, out vec3 trt) {
		float sl = dot(T, L);
		float sv = dot(T, V);
		float cd = cos(0.5 * abs(asin(clamp(sv, -1.0, 1.0)) - asin(clamp(sl, -1.0, 1.0))));
		vec3 lp = L - sl * T;
		vec3 vp = V - sv * T;
		float cp = dot(lp, vp) * inversesqrt(dot(lp, lp) * dot(vp, vp) + 1e-4); // 1 = light and eye on the same side of the hair, -1 = light behind it
		float ch = sqrt(saturate(0.5 + 0.5 * cp));
		float along = sl + sv - shift; // 0 where a hair mirrors the light
		float r = 0.38 * bell(0.14, along + 0.07 * ch) * ch * fresnel(sqrt(saturate(0.5 + 0.5 * dot(V, L))));
		float a = 1.0 / (1.19 / cd + 0.36 * cd);
		float h = ch * (1.0 + a * (0.6 - 0.8 * cp));
		float f = fresnel(cd * sqrt(saturate(1.0 - h * h)));
		tt = pow(color, vec3(1.3 * sqrt(max(0.0, 1.0 - h * h * a * a)) / cd));
		float through = 1.2 * bell(0.25, along - 0.035) * exp(-3.65 * cp - 3.98) * (1.0 - f) * (1.0 - f);
		f = fresnel(cd * 0.5);
		trt = pow(color, vec3(0.8 / cd));
		return vec3(r, through, 6.0 * bell(0.4, along - 0.14) * exp(4.0 * cp - 3.95) * (1.0 - f) * (1.0 - f) * f);
	}

	void RE_Direct_Hair(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in HairMaterial material, inout ReflectedLight reflectedLight) {
		vec3 light = directLight.color * saturate(vSeen.w + dot(vSeen.xyz, directLight.direction));
		float wrapped = saturate((dot(geometryNormal, directLight.direction) + 0.3) / 1.3) * material.rooted;
		vec3 tt, trt;
		vec3 way = ways(material.strand, directLight.direction, geometryViewDir, clamp(material.color, 0.001, 0.99), material.shift, tt, trt);
		// Hairs pass light on to each other: dark hair looks brighter for it, white hair can only give back what it gets
		reflectedLight.directDiffuse += light * wrapped * BRDF_Lambert(material.color * 1.6 / (1.0 + 0.6 * material.color));
		// What comes through from behind does so wherever a lock faces, and at the roots as well, where hair is thinnest: only the rest is wrapped around it
		reflectedLight.directSpecular += light * shine * (wrapped * (way.x * material.sheen + way.z * trt) + way.y * tt);
	}

	void RE_IndirectDiffuse_Hair(const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in HairMaterial material, inout ReflectedLight reflectedLight) {
		reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert(material.color) * material.open;
	}

	#define RE_Direct RE_Direct_Hair
	#define RE_IndirectDiffuse RE_IndirectDiffuse_Hair
`

// From `strand`, `normal`, `brightness` and the varyings of a place to `lit`, the light that comes from there
const LOOK = /* glsl */ `
		HairMaterial material;
		// Raising the colour to a power lightens a strand the way bleaching does: brighter and less saturated.
		material.color = pow(mix(rootColor, tipColor, vAlong), vec3(inversesqrt(abs(vShade.y)))) * brightness;
		material.strand = strand;
		material.shift = (brightness - 1.0) * 0.14 + (fract(vShade.y * 31.0) - 0.5) * 0.06;
		material.rooted = mix(0.5, 1.0, smoothstep(0.0, 0.35, vAlong));
		material.open = vShade.x * material.rooted;
		material.sheen = mix(vec3(1.0), tipColor / max(max(tipColor.r, tipColor.g), max(tipColor.b, 1e-3)), 0.6) * abs(vShade.y);

		ReflectedLight reflectedLight = ReflectedLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
		#include <lights_fragment_begin>
		#include <lights_fragment_maps>
		#include <lights_fragment_end>
		vec3 lit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular;
`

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
	varying vec4 vSeen;
	varying vec3 vStrand;
	varying vec3 vNormal;
	varying vec3 vViewPosition;
	#include <common>
	#include <packing>
	#include <alphatest_pars_fragment>
	#include <lights_pars_begin>
	#include <shadowmap_pars_fragment>

	${LIGHT}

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

		${LOOK}
		gl_FragColor = vec4(lit, diffuseColor.a);
		#include <tonemapping_fragment>
		#include <colorspace_fragment>
	}
`

// `uv1` is declared by three, because the material has a map on texture channel 1. Under thin strands the cards move back a little, but not at their roots: skin is
// right below them.
const vertexShader = vertex({
	own: "uniform float behind;\n#include <shadowmap_pars_vertex>",
	place: "mvPosition.xyz *= 1.0 - behind * bind.y / mvPosition.z;",
})

/** The card material. Colours and `shine` are uniforms, so changing them needs no rebuild. `follow` comes from createFollow(). */
export function createHairMaterial({ map, normalMap }, follow) {
	const alphaTest = 0.3
	const material = new ShaderMaterial({
		vertexShader,
		fragmentShader,
		lights: true,
		side: DoubleSide,
		alphaTest,
		alphaToCoverage: true, // soft edges from multisampling, without sorting: cards write depth like solid geometry
		// Coverage is computed from a partial alpha, which must not stay in the canvas: the page would shine through every
		// hair edge. So colour replaces what was there, while alpha keeps the larger value. A canvas without alpha needs none of that, see below.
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
			behind: { value: 0 }, // cm away from the camera
			...follow.uniforms,
		},
	})
	material.map = map // the shadow pass copies this and alphaTest onto the depth material
	// With any blending, a GPU has to work out the light of hidden hair, too: a frame takes twice as long on an Apple M3
	material.onBeforeRender = (renderer) => {
		material.blending = renderer.getContextAttributes().alpha ? CustomBlending : NoBlending
	}
	return material
}

/**
 * The material of thin strands, see hairs.js. It shares the uniforms of the cards, and their light, but works it out per vertex: a strand is hardly wider than a pixel.
 * Geometry holds the middle of a strand, both edges in the same place; they are pulled apart here, so that it always faces the camera.
 */
export function createThinMaterial({ uniforms }, thick) {
	return new ShaderMaterial({
		vertexShader: vertex({
			own: /* glsl */ `
				attribute vec2 uv1; // brightness / 3
				uniform float thick;
				uniform float pixel;
				uniform vec3 rootColor;
				uniform vec3 tipColor;
				uniform float shine;
				varying vec3 vLit;
				// three's light code is written for pixels, some versions of it with these
				#define dFdx( x ) ( ( x ) * 0.0 )
				#define dFdy( x ) ( ( x ) * 0.0 )
				#include <packing>
				#include <lights_pars_begin>
				${ShaderChunk.shadowmap_pars_fragment.replaceAll("gl_FragCoord", "vec4( 0.0 )")}
				#if NUM_SPOT_LIGHT_COORDS > 0
					uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
				#endif
				#ifdef USE_SHADOWMAP
					#if NUM_DIR_LIGHT_SHADOWS > 0
						uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
					#endif
					#if NUM_POINT_LIGHT_SHADOWS > 0
						uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
					#endif
				#endif
				${LIGHT}`,
			// Never much thinner than a pixel, or strands flicker. Half of the width goes to each side.
			place: /* glsl */ `
				float half_ = max(0.5 * thick * (1.0 - 0.5 * uv.x * uv.x), 0.35 * -mvPosition.z * pixel);
				mvPosition.xyz += normalize(cross(vStrand, mvPosition.xyz)) * (uv.y * 2.0 - 1.0) * half_;`,
			light: /* glsl */ `
				vec3 strand = normalize(vStrand);
				vec3 normal = normalize(vNormal);
				float brightness = uv1.x * 3.0;
				${LOOK}
				vLit = lit;`,
		}),
		fragmentShader: /* glsl */ `
			varying vec3 vLit;
			#include <common>
			void main() {
				gl_FragColor = vec4(vLit, 1.0);
				#include <tonemapping_fragment>
				#include <colorspace_fragment>
			}
		`,
		defines: { LINES: "", core: "position" }, // every point is its own centre, see follow.js
		lights: true,
		side: DoubleSide,
		blending: NoBlending,
		uniforms: {
			...uniforms,
			thick: { value: thick }, // cm
			pixel: { value: 0 }, // cm that a pixel covers at a distance of 1 cm
		},
	})
}

/**
 * Draws the cards into the shadow map, moving along with them. Map and alpha test come from the material that the cards are
 * drawn with, so textured strands cast the shadows of strands, not of whole cards.
 */
export function createHairDepthMaterial(follow) {
	return follow.attach(new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide }))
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
