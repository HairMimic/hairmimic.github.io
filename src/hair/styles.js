// Hairstyles as data. A style is a handful of flat parameters plus a list of layers; nothing else in the generator
// knows a style by name.
import { TILES } from "./atlas.js"
import { PATHS } from "./guides.js"

/** Flat parameters that scale the matching field of every layer. */
export const PARAMETERS = ["length", "density", "curl", "wave", "clumpSize", "gravity", "randomness"]

const STYLE_DEFAULTS = {
	length: 20, // cm
	density: 1, // guides per square centimetre of scalp
	curl: 0, // cm, radius of the coil
	wave: 0, // cm, sideways amplitude
	clumpSize: 2, // cm between the centres of neighbouring clumps
	gravity: 1,
	randomness: 0.3, // 0 to 1
	roots: "poisson",
	seed: 1,
	stiffness: 1, // physics only: factors on the `shape` and `hold` of all layers
	hold: 1,
	rootColor: "#1a1210",
	tipColor: "#3a2a24",
	shine: 1,
	// Where a ponytail is tied: position and direction in head space, radius of the bundle and of the full tail (cm).
	tie: { position: [0, 17.8, -13.2], direction: [0, 0.95, -1], radius: 1.2, bulge: 4 },
	cap: [0, 1.2], // cm inside the hairline over which the painted scalp fades in; a third number replaces the second at the nape
}

// The first seven are factors on the flat parameters, the rest are absolute. A factor of 0 makes a layer ignore its
// parameter: give `curl` and `wave` a factor wherever their slider should work, even if the preset starts at 0.
const LAYER_DEFAULTS = {
	length: 1,
	density: 1,
	curl: 0,
	wave: 0,
	clumpSize: 1,
	gravity: 1,
	randomness: 1,

	name: "layer",
	path: "fall", // "fall" | "gather" (to the tie) | "tail" (from the tie) | "wrap" (around the tie)
	region: {}, // where roots grow: ranges { inside, azimuth, height }, see scatterRoots()
	thin: 0, // cm inside the hairline over which hair gets sparser and shorter towards the edge
	samples: 20, // points per guide
	lift: 0.3, // cm between scalp and hair
	stand: 0.2, // 0 = leaves the scalp flat, 1 = straight up
	stiffness: 2, // cm the hair needs to turn towards its flow
	parting: 0, // degrees that a parting runs from the crown towards the forehead; 0 = hair leaves the crown in all directions
	cut: -Infinity, // cm above the head's centre at which hair is cut off; negative = below it
	hang: -Infinity, // cm above the head's centre below which hair stops following the head and just hangs
	sweep: 0, // pull towards the back of the head, about 1 is as strong as the flow itself
	swirl: 0, // radians by which the flow wanders
	swirlSize: 9, // cm from one whorl to the next
	hug: 0, // 0 = hangs straight down below the widest part of the head, towards 1 = is held in to its volume
	ball: 0, // cm, radius around the head's centre below which `hug` does not pull hair in
	spread: 1, // tail only: share of the tail's radius this layer fills
	pitch: 3, // cm per turn of the coil
	waveLength: 9, // cm
	waveStart: 0.1, // where along the strand waves begin
	clump: 0.4, // 0 to 1, pull towards the clump centre at the tip
	width: 1.4, // cm
	taper: [0.6, 1, 0.5], // share of the width at root, middle and tip
	roll: 0.25, // radians, random tilt around the strand
	twist: 0, // turns from root to tip
	light: 1, // brightness
	round: 0.55, // how far normals lean out at the card edges: 0 = combed flat, 1 = round lock
	tiles: ["dense", "lock"], // atlas tiles, picked per card; repeat a name to make it more likely
	colors: ["#6fb7e9"], // debug colours, picked per clump

	// Motion, for loose hair longer than 2.5 cm (see physics.js). Pairs are [root, tip]. The numbers in Hz say how fast hair
	// springs back; shorter hair needs higher ones.
	shape: [9, 3.5], // Hz, back to the way the hair bends
	hold: [1.6, 0.35], // Hz, back to its place; well below `shape`, otherwise hair looks frozen
	spring: 0, // Hz, back to its length, for coils that stretch; 0 = hair that cannot stretch
	spacing: 2.2, // cm between simulated points
	thick: 0.4, // cm that a hand keeps from the middle of a clump
}

const SHORT = { shape: [12, 6], hold: [2.5, 1.2] }

/** Long hair that falls from a centre parting over the shoulders. */
const LOOSE = {
	path: "fall",
	samples: 24,
	parting: 100,
	hang: 0,
	stand: 0.12,
	stiffness: 3,
	sweep: 0.55,
	wave: 1,
	waveLength: 14,
	waveStart: 0.3,
	curl: 1,
	pitch: 17,
	clump: 0.45,
	taper: [0.6, 1, 0.4],
	roll: 0.15,
}

/** Loose locks lying along a volume that stands well off the head. */
const LOCKS = {
	path: "fall",
	samples: 15,
	stand: 0.35,
	stiffness: 1.5,
	lift: 3,
	hug: 0.7,
	ball: 12.8,
	sweep: 0.6,
	swirl: 0.95,
	swirlSize: 11,
	wave: 1,
	waveLength: 10,
	curl: 1,
	pitch: 8,
	clump: 0.35,
	width: 1.8,
	taper: [0.4, 1, 0.6],
	roll: 0.2,
	round: 0.5,
	tiles: ["lock", "streaks", "dense", "streaks"],
	colors: ["#f2ab4e", "#f0b768"],
	...SHORT,
}

/** Short tight coils; the fade below them is optional. */
const COILS = {
	path: "fall",
	samples: 12,
	stand: 0.4,
	stiffness: 3,
	lift: 0.8,
	curl: 1,
	pitch: 1.7,
	wave: 1,
	waveLength: 3,
	clump: 0,
	width: 0.45,
	taper: [1, 1, 0.7],
	roll: 0.4,
	round: 0.4,
	tiles: ["lock", "streaks", "wavy"],
	colors: ["#6fb7e9", "#8fc8ee", "#5aa3d8"],
	shape: [16, 10],
	hold: [4, 3],
	spacing: 1,
}

/** Shaved hair lying on the skin. */
const STUBBLE = {
	path: "fall",
	length: 0.5,
	density: 1.7,
	samples: 4,
	stand: 0.06,
	stiffness: 0.6,
	lift: 0.07,
	gravity: 3,
	randomness: 0.4,
	clump: 0,
	width: 0.95,
	taper: [1, 1, 1],
	roll: 0.05,
	round: 0.1,
	tiles: ["stubble"],
	colors: ["#f0a040"],
}

export const STYLES = {
	ponytail: {
		length: 46,
		density: 1.2,
		curl: 0.5,
		wave: 2.1,
		clumpSize: 2.6,
		gravity: 1,
		randomness: 0.35,
		rootColor: "#110d10",
		tipColor: "#1d191b",
		shine: 0.7,
		cap: [0.15, 1.3],
		layers: [
			{
				name: "scalp",
				path: "gather",
				region: { inside: [0.8] },
				lift: 0.4,
				clump: 0.25,
				width: 1.7,
				taper: [0.5, 1, 0.35],
				roll: 0.04,
				round: 0.12,
				tiles: ["dense", "dense", "lock", "streaks"],
				colors: ["#d9d36a", "#8fd17a", "#6fb7e9", "#f0a25a"],
			},
			{
				name: "crown",
				path: "gather",
				region: { inside: [0.5], azimuth: [0, 55] },
				density: 1.1,
				lift: 0.8,
				clump: 0.2,
				width: 1.3,
				taper: [0.25, 1, 0.35],
				roll: 0.05,
				round: 0.15,
				tiles: ["streaks", "lock", "wavy"],
				colors: ["#6fb7e9", "#8fc8ee"],
			},
			{
				name: "hairline",
				path: "gather",
				region: { inside: [0, 2] },
				length: 0.14,
				density: 7,
				samples: 10,
				lift: 0.2,
				randomness: 1.5,
				clump: 0.1,
				width: 0.6,
				taper: [1, 1, 0.5],
				roll: 0.04,
				round: 0.1,
				tiles: ["wavy", "loose", "wavy", "streaks"],
				colors: ["#ff7389"],
			},
			{
				name: "flyaways",
				path: "gather",
				region: { inside: [1], azimuth: [0, 70] },
				density: 0.12,
				lift: 1.4,
				randomness: 2,
				clump: 0,
				width: 0.8,
				tiles: ["single", "strands", "loose"],
				colors: ["#6fb7e9"],
			},
			{
				name: "tail",
				path: "tail",
				density: 0.5,
				samples: 56,
				curl: 1,
				pitch: 17,
				wave: 1,
				waveLength: 15,
				waveStart: 0.22,
				clump: 0.6,
				width: 2.1,
				taper: [0.45, 1, 0.4],
				roll: 0.5,
				tiles: ["dense", "dense", "lock", "lock", "streaks", "split"],
				colors: ["#6fb7e9", "#6fb7e9", "#57c4a4", "#6fd0c8", "#7fd38a", "#f08048"],
			},
			{
				name: "strays",
				path: "tail",
				density: 0.06,
				samples: 56,
				spread: 1.2,
				curl: 1.4,
				pitch: 15,
				wave: 1.1,
				waveLength: 14,
				waveStart: 0.15,
				clump: 0,
				width: 1.6,
				roll: 1,
				tiles: ["single", "strands", "loose"],
				colors: ["#b8e0f5"],
			},
			{
				name: "wrap",
				path: "wrap",
				density: 0.025,
				samples: 24,
				lift: 0.7,
				randomness: 0,
				width: 0.7,
				taper: [0.8, 1, 0.8],
				roll: 0.1,
				tiles: ["dense", "lock"],
				colors: ["#e8c34a"],
			},
			{
				name: "wisps",
				path: "fall",
				region: { inside: [0, 0.7], azimuth: [118, 150] },
				length: 0.24,
				density: 0.7,
				samples: 20,
				lift: 0.15,
				stand: 0.05,
				gravity: 2,
				randomness: 0.8,
				wave: 0.6,
				waveLength: 9,
				clump: 0.6,
				width: 1,
				taper: [0.5, 1, 0.3],
				tiles: ["loose", "wavy", "tuftB"],
				colors: ["#a98bf0"],
				...SHORT,
			},
			{
				name: "nape",
				path: "fall",
				region: { inside: [0, 0.6], azimuth: [150, 180] },
				length: 0.11,
				density: 0.7,
				samples: 12,
				lift: 0.1,
				stand: 0.02,
				gravity: 2,
				randomness: 0.8,
				wave: 0.2,
				clump: 0.5,
				width: 0.7,
				tiles: ["strands", "tuftB"],
				colors: ["#a98bf0"],
				...SHORT,
			},
		],
	},

	"long-waves": {
		length: 44,
		density: 1.25,
		curl: 0.5,
		wave: 1.1,
		clumpSize: 2.5,
		gravity: 1,
		randomness: 0.3,
		rootColor: "#1b110b",
		tipColor: "#4b3020",
		cap: [0, 1],
		layers: [
			{
				...LOOSE,
				name: "under",
				region: { inside: [0.8], azimuth: [50, 180] },
				length: 0.95,
				density: 0.85,
				lift: 0.6,
				stand: 0.08,
				sweep: 0.45,
				width: 2.1,
				tiles: ["dense", "lock", "dense"],
				colors: ["#5aa9e0", "#6fb7e9"],
			},
			{
				...LOOSE,
				name: "top",
				region: { inside: [0.7] },
				density: 1.05,
				lift: 1.5,
				width: 2,
				tiles: ["dense", "lock", "streaks", "lock"],
				colors: ["#f2ab4e", "#f0b768"],
			},
			{
				...LOOSE,
				name: "parting",
				region: { inside: [0.7], height: [6] },
				length: 0.9,
				density: 1.7,
				lift: 1,
				stand: 0.05,
				width: 1.5,
				taper: [0.8, 1, 0.4],
				roll: 0.1,
				tiles: ["dense", "lock", "streaks"],
				colors: ["#f08fb8", "#f3a8c8"],
			},
			{
				...LOOSE,
				name: "front",
				region: { inside: [0.1, 1.1], azimuth: [0, 80] },
				length: 0.95,
				density: 2.4,
				lift: 0.9,
				stand: 0.1,
				sweep: 0.5,
				width: 1.4,
				roll: 0.1,
				tiles: ["streaks", "lock", "loose", "split"],
				colors: ["#7fcf6e"],
			},
			{
				...LOOSE,
				name: "wisps",
				region: { inside: [1.5] },
				density: 0.13,
				lift: 1.9,
				stand: 0.2,
				wave: 1.3,
				waveLength: 13,
				curl: 1.6,
				pitch: 15,
				clump: 0.2,
				width: 1.2,
				tiles: ["strands", "loose"],
				colors: ["#a98bf0"],
			},
		],
	},

	"wavy-bob": {
		length: 11,
		density: 1.2,
		curl: 0,
		wave: 0.7,
		clumpSize: 2.4,
		gravity: 0.35,
		randomness: 0.4,
		rootColor: "#1c1008",
		tipColor: "#553621",
		shine: 1.2,
		cap: [0, 1],
		layers: [
			{
				...LOCKS,
				name: "under",
				length: 0.75,
				density: 0.8,
				samples: 11,
				lift: 1.9,
				cut: -10,
				sweep: 0.7,
				swirl: 0.25,
				ball: 11,
				width: 2,
				tiles: ["dense", "lock"],
				colors: ["#5aa9e0", "#6fb7e9"],
			},
			{ ...LOCKS, name: "main", region: { azimuth: [36, 180] }, length: 1.2, cut: -8.5, density: 1.8 },
			{ ...LOCKS, name: "front", region: { azimuth: [0, 50], inside: [2.5] }, length: 0.9, cut: 2.6, sweep: 0.1, density: 2, swirl: 0.7 },
			{
				...LOCKS,
				name: "top",
				region: { height: [2], inside: [3] },
				length: 0.8,
				density: 0.6,
				lift: 3.5,
				swirl: 1.1,
				width: 1.2,
				tiles: ["split", "wavy", "streaks"],
				colors: ["#f08fb8", "#f3a8c8"],
			},
			{
				...LOCKS,
				name: "fringe",
				region: { azimuth: [0, 52], inside: [0, 3.2] },
				length: 0.6,
				cut: 2.2,
				sweep: 0,
				density: 2.2,
				lift: 1.9,
				swirl: 0.35,
				width: 1.1,
				tiles: ["wedge", "lock", "loose"],
				colors: ["#7fcf6e"],
			},
			{
				...LOCKS,
				name: "strands",
				region: { inside: [2.5] },
				cut: -9,
				density: 0.5,
				lift: 3.6,
				randomness: 1.4,
				clump: 0.2,
				width: 1.8,
				light: 2.4,
				tiles: ["loose", "strands", "wavy"],
				colors: ["#f7d9e6"],
			},
		],
	},

	"short-curly": {
		length: 3,
		density: 4.2,
		curl: 0.5,
		clumpSize: 1,
		gravity: 0.6,
		randomness: 0.9,
		rootColor: "#110d0c",
		tipColor: "#2b221e",
		shine: 1.3,
		cap: [0, 1.2],
		layers: [{ ...COILS, name: "coils", pitch: 2.3, lift: 1, thin: 1.5, width: 0.55, samples: 13 }],
	},

	"afro-fade": {
		length: 2.5,
		density: 6,
		curl: 0.42,
		clumpSize: 1,
		gravity: 0.6,
		randomness: 0.9,
		rootColor: "#0c0a0a",
		tipColor: "#221e1d",
		shine: 1.5,
		cap: [0.1, 1.8, 6],
		layers: [
			{ ...COILS, name: "coils", region: { height: [1.8] } },
			{ ...STUBBLE, name: "nape fade", region: { height: [-99, 2.8], azimuth: [115, 180] }, thin: 6 },
			{ ...STUBBLE, name: "side fade", region: { height: [-99, 2.8], azimuth: [30, 125] }, thin: 2, colors: ["#e8b45a"] },
		],
	},
}

/** The flat settings of a preset: what a UI starts from and hands back to generateHair(). */
export function presetConfig(name) {
	const { layers, ...flat } = { ...STYLE_DEFAULTS, ...STYLES[name] }
	return { style: name, ...flat }
}

/**
 * Turns a config into absolute numbers: the preset with the config on top, and every layer factor multiplied by its flat
 * parameter.
 *
 *   { style: "ponytail", length: 30 }                              a preset, with changes
 *   { style: "custom", length: 12, layers: [{ lift: 1 }, ...] }    your own layers; see LAYER_DEFAULTS for the fields
 */
export function resolveStyle(config) {
	const { style: name } = config
	if (name !== "custom" && !STYLES[name]) fail("style", name, [...Object.keys(STYLES), "custom"])
	const style = { ...STYLE_DEFAULTS, ...STYLES[name], ...config }
	if (!Array.isArray(style.layers) || !style.layers.length) throw new Error("A custom style needs `layers`: an array with at least one layer.")
	style.layers = style.layers.map((source) => {
		for (const key in source) if (!(key in LAYER_DEFAULTS)) fail("layer field", key, Object.keys(LAYER_DEFAULTS))
		const layer = { ...LAYER_DEFAULTS, ...source }
		if (!PATHS[layer.path]) fail("path", layer.path, Object.keys(PATHS))
		for (const tile of layer.tiles) if (!TILES[tile]) fail("tile", tile, Object.keys(TILES))
		for (const key of PARAMETERS) layer[key] *= style[key]
		layer.samples = Math.max(2, Math.round(layer.samples))
		return layer
	})
	return style
}

function fail(what, value, allowed) {
	throw new Error(`Unknown ${what} "${value}". Use one of: ${allowed.join(", ")}`)
}
