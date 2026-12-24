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
	// cm inside the hairline between which the painted scalp fades in; negative = outside of it, down to -0.6. Two more numbers replace these at the
	// temples and around the ears: with stubble there, [-0.5, 0.6] lets paint and stubble end together.
	cap: [-0.35, 0.6],
	// [skin, full]: cm above the head's centre. Hair gets shorter and sparser from the second height down to the first, below which there
	// is only skin; stubble and the painted scalp follow. For a barber's fade, high or low; null = none.
	fade: null,
	wearer: "woman", // the figure that a page shows it on by itself, one of BODIES in character.js; it suits the others, too
	gesture: "stroke", // how a hand likes to touch it, one of GESTURES in gesture.js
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
	path: "fall", // "fall" | "gather" (to the tie) | "tail" (from the tie) | "wrap" (around the tie) | "bun" (wound up at the tie)
	region: {}, // where roots grow: ranges { inside, azimuth, height, part }, see scatterRoots()
	thin: 0, // cm inside the hairline over which hair gets sparser and shorter towards the edge
	samples: 20, // points per guide
	lift: 0.3, // cm between scalp and hair
	stand: 0.2, // 0 = leaves the scalp flat, 1 = straight up
	stiffness: 2, // cm the hair needs to turn towards its flow
	parting: 0, // degrees that a parting runs from the crown towards the forehead; 0 = hair leaves the crown in all directions
	side: 0, // degrees by which that line is turned around the crown, towards the left of the head; negative = to the right
	cut: -Infinity, // cm above the head's centre at which hair is cut off; negative = below it
	hang: -Infinity, // cm above the head's centre below which hair stops following the head and just hangs
	// A list of { at, to, lift, stand, length }: at the place `at` of the head hair is combed in the direction `to` (both as directions from
	// the head's centre; without `to` it falls by itself), `lift` and, for hair that grows there, `length` are multiplied by these, and
	// `stand` is replaced. In between, it is blended.
	comb: null,
	sweep: 0, // pull towards the back of the head, about 1 is as strong as the flow itself
	swirl: 0, // radians by which the flow wanders
	swirlSize: 9, // cm from one whorl to the next
	hug: 0, // 0 = hangs straight down below the widest part of the head, towards 1 = is held in to its volume (down to `hang`, if there is one)
	ball: 0, // cm, radius around the head's centre below which `hug` does not pull hair in
	spread: 1, // tail only: share of the tail's radius this layer fills
	braid: 0, // tail only: cm within which each of three plaited locks crosses to the other side and back; 0 = loose
	pitch: 3, // cm per turn of the coil; in a bun, of the rope that it is wound from
	curlStart: 0, // where along the strand coils begin, 0 to 1
	waveLength: 9, // cm
	waveStart: 0.1, // where along the strand waves begin
	clump: 0.4, // 0 to 1, pull towards the clump centre at the tip
	width: 1.4, // cm
	taper: [0.6, 1, 0.5], // share of the width at root, middle and tip
	kink: 0, // degrees a card may turn between two cross-sections, if more than the 18 of all hair: tight coils would need too many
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

/** The same combing on both sides of the head; without a direction, hair falls by itself there. */
const both = ([x, y, z], to, more) => [
	{ at: [x, y, z], to, ...more },
	{ at: [-x, y, z], to: to && [-to[0], to[1], to[2]], ...more },
]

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

/** Long hair without a wave, close to the head, that falls from a parting on the left and is cut off straight at the chest. */
const SLEEK = {
	path: "fall",
	samples: 24,
	parting: 100,
	side: 28,
	hang: 0,
	stand: 0.05,
	stiffness: 2.5,
	hug: 0.12,
	sweep: 0.5,
	// Across the forehead to the other side, not down over the face
	comb: [
		{ at: [-0.3, 0.6, 0.9], to: [-1, 0, -0.35] },
		{ at: [-0.8, 0.4, 0.7], to: [-0.4, -0.8, -0.7] },
		{ at: [0.75, 0.5, 0.6], to: [0.5, -0.8, -0.6] },
		{ at: [0, 1, 0] },
		{ at: [1, 0.2, 0] },
		{ at: [-1, 0.2, 0] },
		{ at: [0, 0.2, -1] },
	],
	cut: -40,
	wave: 1,
	waveLength: 16,
	curl: 1,
	pitch: 17,
	clump: 0.2,
	taper: [0.7, 1, 0.75],
	roll: 0.06,
	round: 0.35,
	shape: [8, 3],
}

/** Long waves: every lock swings from side to side as one. */
const WAVES = {
	...LOOSE,
	sweep: 0.45,
	waveLength: 13,
	waveStart: 0.18,
	clump: 0.65,
}

/** Hair that is cut off in one line at the collarbone, parted in the middle and combed back from the temples. */
const LOB = {
	...LOOSE,
	samples: 20,
	cut: -18.3,
	hug: 0.1,
	comb: [
		{ at: [0, 1, 0] },
		...both([0.3, 0.65, 0.9], [1, -0.35, -0.15], { lift: 0.6 }),
		...both([0.8, 0.3, 0.6], [0.15, -1, -0.1], { lift: 0.5 }),
		...both([1, 0, 0]),
		{ at: [0, 0.2, -1] },
	],
	wave: 1,
	waveLength: 20,
	waveStart: 0.35,
	clump: 0.35,
	taper: [0.7, 1, 0.7],
	roll: 0.1,
}

/** Spiral locks as thick as a finger that bounce, with more and more volume towards the shoulders. */
const RINGLETS = {
	path: "fall",
	samples: 58,
	parting: 100,
	hang: -5,
	stand: 0.2,
	stiffness: 3,
	sweep: 0.6,
	comb: [
		{ at: [0, 1, 0] },
		...both([0.08, 0.7, 0.9], [1, 0, -0.4]),
		...both([0.4, 0.6, 0.8], [1, -0.3, -0.5], { lift: 0.9 }),
		{ at: [0, 0.3, -1] },
		...both([0.8, 0.2, 0.6], [0.35, -1, -0.8], { lift: 0.8 }),
		...both([1, -0.2, -0.2], [0.55, -1, -0.1], { lift: 1.4 }),
		{ at: [0, -0.4, -1], to: [0, -1, -0.45], lift: 1.5 },
	],
	wave: 0.3,
	waveLength: 17,
	curl: 1,
	curlStart: 0.1,
	pitch: 6.4,
	clump: 0.95,
	width: 1.5,
	taper: [0.7, 1, 0.65],
	roll: 0.2,
	round: 0.5,
	tiles: ["lock", "streaks", "lock", "split"],
	colors: ["#f2ab4e", "#f0b768", "#7fcf6e", "#a98bf0"],
	spring: 18,
	thick: 0.9,
}

/** Short hair that is swept from a parting on the left over the forehead, round at the back of the head and tapered to the nape. */
const PIXIE = {
	path: "fall",
	samples: 14,
	parting: 100,
	side: 32,
	stand: 0.12,
	stiffness: 2,
	hug: 0.85,
	comb: [
		{ at: [0.3, 0.75, 0.75], to: [-1, 0, 0.15], lift: 0.6, stand: 0.03 },
		{ at: [-0.15, 0.7, 0.9], to: [-1, -0.2, 0.35], lift: 1.1 },
		{ at: [-0.75, 0.35, 0.75], to: [-0.35, -1, 0.1], length: 0.72 },
		{ at: [-1, 0.45, -0.1], to: [-0.1, -0.5, -0.8], length: 0.4, lift: 0.7 },
		{ at: [0.75, 0.4, 0.65], to: [0.1, -1, 0.05], length: 0.52, lift: 0.8 },
		{ at: [1, 0.45, -0.1], to: [0.1, -0.5, -0.8], length: 0.36, lift: 0.6 },
		...both([0.95, 0, 0.31], [0, -1, 0.3], { length: 0.3, lift: 0.4 }), // before the ear
		...both([0.97, 0.04, -0.24], [0, 0.1, -1], { length: 0.2, lift: 0.4 }), // right above it
		{ at: [-0.3, 1, 0], to: [-0.9, 0, -0.45], lift: 1.2, length: 0.9 },
		{ at: [0, 0.55, -1], to: [0, -1, -0.3], lift: 1.6, length: 0.75 },
		...both([0.7, 0, -0.8], [-0.15, -1, -0.1], { length: 0.45, lift: 0.7 }),
		{ at: [0, -0.5, -1], to: [0, -1, 0.35], length: 0.2, lift: 0.25 },
	],
	wave: 1,
	waveLength: 14,
	curl: 1,
	pitch: 12,
	clump: 0.3,
	width: 1.3,
	taper: [0.7, 1, 0.45],
	roll: 0.1,
	round: 0.4,
	...SHORT,
}

/** Loose wavy locks that end at the jaw, where they stand off the most. */
const BOB = {
	...LOB,
	parting: 100,
	side: -14,
	cut: -9.8,
	stand: 0.2,
	hug: 0.35,
	comb: [
		{ at: [0, 1, 0], lift: 0.55 }, // flat beside the parting
		...both([0.3, 0.65, 0.9], [1, -0.3, -0.1], { lift: 0.8 }),
		...both([0.8, 0.3, 0.6], [0.3, -1, 0]),
		...both([1, -0.1, 0], [0.35, -1, 0.1], { lift: 1.3 }),
		{ at: [0, 0.2, -1] },
	],
	waveLength: 7.5,
	waveStart: 0.1,
	curl: 1,
	pitch: 9,
	curlStart: 0.15,
	clump: 0.85,
	width: 1.3,
	roll: 0.1,
	round: 0.35,
	tiles: ["lock", "streaks", "dense", "lock"],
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

/** Hair pulled back to a bun, not tightly. */
const PULLED = {
	name: "scalp",
	path: "gather",
	density: 1.2,
	lift: 1,
	clump: 0.35,
	width: 1.5,
	taper: [0.1, 1, 0.45],
	roll: 0.05,
	round: 0.15,
	tiles: ["lock", "dense", "streaks", "lock"],
	colors: ["#d9d36a", "#8fd17a", "#6fb7e9", "#f0a25a"],
}

/** Finer cards over it behind the forehead, which hide where the others start. */
const FRONT = { name: "crown", density: 1, lift: 1.1, clump: 0.2, width: 1.2, taper: [0.6, 1, 0.35], tiles: ["streaks", "lock"], colors: ["#8fc8ee"] }

/** The rope a bun is wound from. */
const BUN = {
	name: "bun",
	path: "bun",
	density: 0.42,
	samples: 44,
	pitch: 16,
	clump: 0.2,
	width: 1.3,
	taper: [0.6, 1, 0.6],
	roll: 0.1,
	round: 0.35,
	tiles: ["dense", "lock", "lock", "streaks"],
	colors: ["#6fb7e9", "#57c4a4", "#f08048", "#7fd38a"],
}

/** Two locks in front of the ears that were not tied up. */
const WISPS = {
	name: "wisps",
	path: "fall",
	region: { inside: [0.3, 1.6], azimuth: [46, 62] },
	length: 0.36,
	density: 3.4,
	samples: 20,
	lift: 0.8,
	stand: 0.35,
	comb: [...both([0.7, 0.4, 0.8], [0.45, -1, 0.35]), ...both([0.85, -0.3, 0.6], [0.1, -1, 0])],
	randomness: 1,
	wave: 1,
	waveLength: 10,
	curl: 1,
	pitch: 8,
	clump: 0.75,
	width: 0.6,
	taper: [0.1, 1, 0.25],
	tiles: ["strands", "streaks", "split"],
	colors: ["#a98bf0"],
	...SHORT,
}

/** A lock of hair wound around the tie. */
const WRAP = {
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
}

/** Fine short hair along the hairline of tied hair, or it would begin like a cap. */
const HAIRLINE = {
	name: "hairline",
	path: "gather",
	region: { inside: [0, 2] },
	length: 0.14,
	density: 9,
	samples: 10,
	thin: 0.3,
	lift: 0.2,
	randomness: 1.5,
	clump: 0.1,
	width: 0.6,
	taper: [1, 1, 0.5],
	roll: 0.04,
	round: 0.1,
	tiles: ["wavy", "loose", "wavy", "streaks"],
	colors: ["#ff7389"],
}

/**
 * Single fine hairs along the hairline of loose hair, or it would begin like a cap. Put it over the layer it grows in front of, so that it is combed the
 * same way: { ...LAYER, ...EDGE, length, density }, 1.5 to 2.5 cm long: longer hair would be simulated. Where a lock lies along the hairline, comb these
 * a little farther down, so that some come out below it. Dense or all as long, they look like a trim of fur.
 */
const EDGE = {
	name: "edge",
	region: { inside: [0, 1], azimuth: [0, 100] },
	samples: 8,
	thin: 0.5,
	lift: 0.15,
	stand: 0.1,
	wave: 0.1,
	curl: 0,
	clump: 0.2,
	width: 0.45,
	taper: [0.9, 1, 0.3],
	roll: 0.1,
	round: 0.15,
	light: 0.7, // these are roots, not tips
	tiles: ["wavy", "loose", "strands", "streaks"],
	colors: ["#ff7389"],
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

/** Men's sides: a centimetre long, lying close, up to where the hair on top begins. */
const SIDES = {
	...STUBBLE,
	name: "sides",
	region: { height: [-99, 5.5], azimuth: [38, 180] },
	samples: 4,
	stand: 0.15,
	lift: 0.35,
	width: 0.6,
	clump: 0.2,
	colors: ["#e8b45a", "#f0a040"],
}

/** Behind the crown hair is short: narrow cards with thin ends, or it looks like shingles on a roof. */
const BEHIND = { name: "behind", width: 0.7, roll: 0.05, taper: [0.7, 1, 0.35], tiles: ["streaks", "split", "wavy", "lock"], colors: ["#8fd17a"] }

/** Neat hair combed over from a parting on the left to the other side, lifted a little in front. */
const OVER = {
	path: "fall",
	samples: 14,
	region: { height: [3.6] },
	parting: 100,
	side: 40,
	stand: 0.15,
	stiffness: 1.6,
	hug: 0.8,
	comb: [
		// The large side: across the head, in front a little up and back
		{ at: [0.25, 0.7, 0.85], to: [-1, 0.35, -0.3], lift: 1.2, stand: 0.3 },
		{ at: [-0.45, 0.65, 0.8], to: [-1, 0, -0.45], lift: 1.6, stand: 0.35 },
		{ at: [-0.1, 1, 0], to: [-1, 0, -0.4] },
		{ at: [-0.85, 0.55, 0.1], to: [-0.3, -0.8, -0.7], length: 0.5, lift: 0.7 },
		{ at: [0, 0.6, -0.8], to: [-0.4, -1, -0.3], length: 0.55, lift: 0.7 },
		// The small side: short, down and back
		{ at: [0.75, 0.6, 0.45], to: [0.4, -0.9, -0.6], length: 0.4, lift: 0.35 },
		{ at: [0.6, 0.6, -0.5], to: [0.3, -1, -0.4], length: 0.45, lift: 0.35 },
	],
	wave: 1,
	waveLength: 9,
	curl: 1,
	pitch: 9,
	clump: 0.35,
	width: 1.2,
	taper: [0.7, 1, 0.5],
	roll: 0.1,
	round: 0.35,
	tiles: ["dense", "lock", "streaks"],
	colors: ["#6fb7e9", "#f2ab4e", "#7fcf6e"],
	...SHORT,
}

/** Loose hair that stands up high over the forehead, sweeps to one side and drops quickly to short hair behind it. */
const UP = {
	path: "fall",
	samples: 16,
	region: { height: [4.4] },
	stand: 0.2,
	stiffness: 4,
	hug: 0.65,
	comb: [
		// The forehead lies 5 cm lower than the top of the head: the front has to rise above that to stand out
		{ at: [0.1, 0.58, 1], to: [-0.35, 1, -0.5], lift: 5.2, stand: 1, length: 1.45 },
		{ at: [0.6, 0.55, 0.85], to: [-0.35, 1, -0.4], lift: 4, stand: 0.95, length: 1.1 },
		{ at: [-0.6, 0.55, 0.85], to: [-0.5, 0.6, -0.6], lift: 4, stand: 0.85, length: 0.95 },
		{ at: [0, 1, 0.45], to: [-0.3, 0.1, -1], lift: 1.6, stand: 0.5, length: 0.6 },
		{ at: [0, 1, -0.2], to: [-0.2, -0.2, -1], lift: 0.7, length: 0.42 },
		{ at: [0, 0.4, -1], to: [0, -1, -0.3], lift: 0.5, length: 0.32 },
		...both([0.9, 0.3, 0.65], [0, 0.25, -1], { lift: 0.8, stand: 0.35, length: 0.42 }),
		...both([0.9, 0.55, 0.1], [0.05, -0.4, -1], { lift: 0.5, length: 0.4 }),
	],
	wave: 1,
	waveLength: 9,
	curl: 1,
	pitch: 9,
	clump: 0.6,
	width: 1.05,
	taper: [0.7, 1, 0.45],
	roll: 0.3,
	round: 0.4,
	tiles: ["lock", "split", "streaks", "wedge"],
	colors: ["#6fb7e9", "#f2ab4e", "#7fcf6e", "#f08fb8"],
	...SHORT,
}

/** Hair combed back side by side from the hairline over the head, close to it. */
const BACK = {
	path: "fall",
	samples: 18,
	region: { height: [4.8] },
	stand: 0.15,
	stiffness: 1.5,
	hug: 0.85,
	comb: [
		{ at: [0, 0.6, 1], to: [0, 0.6, -1], stand: 0.35, lift: 1.25 },
		...both([0.7, 0.55, 0.8], [0.05, 0.3, -1], { stand: 0.3 }),
		{ at: [0, 1, 0], to: [0, 0, -1] },
		...both([1, 0.5, 0], [0, -0.12, -1], { lift: 0.7, length: 0.85 }),
		{ at: [0, 0.5, -1], to: [0, -1, -0.4], length: 0.6 },
		{ at: [0, -0.3, -1], to: [0, -1, 0], length: 0.4 },
	],
	wave: 1,
	waveLength: 14,
	curl: 1,
	pitch: 14,
	clump: 0.2,
	width: 1.3,
	taper: [0.8, 1, 0.5],
	roll: 0.06,
	round: 0.3,
	tiles: ["dense", "lock", "streaks"],
	colors: ["#6fb7e9", "#f2ab4e", "#7fcf6e", "#f08fb8"],
	...SHORT,
}

/** Hair that falls from a middle parting in two wings over the temples and ends at the ears. */
const WINGS = {
	path: "fall",
	samples: 18,
	region: { height: [3.5] },
	parting: 100,
	stand: 0.2,
	stiffness: 2,
	hug: 0.6,
	ball: 9.8,
	comb: [
		// Out of the parting a little up, then over the brow in an arc and back to the ear
		...both([0.12, 0.7, 0.85], [1, 0.05, 0.35], { lift: 1.5, stand: 0.45 }),
		...both([0.5, 0.5, 0.85], [0.6, -0.9, 0.05], { lift: 1.4 }),
		...both([0.85, 0.1, 0.6], [0.1, -1, -0.5], { lift: 1, length: 0.5 }),
		// Shorter and shorter behind them
		...both([0.45, 1, 0], [1, -0.2, -0.15], { lift: 1.1, length: 0.8 }),
		...both([1, 0.4, -0.1], [0.1, -1, -0.35], { lift: 0.6, length: 0.34 }),
		{ at: [0, 0.6, -0.9], to: [0, -1, -0.4], length: 0.42, lift: 0.8 },
		{ at: [0, 0, -1], to: [0, -1, 0], length: 0.22, lift: 0.4 },
	],
	wave: 1,
	waveLength: 13,
	waveStart: 0.3,
	curl: 1,
	pitch: 12,
	clump: 0.45,
	width: 1.3,
	taper: [0.7, 1, 0.45],
	roll: 0.12,
	round: 0.4,
	tiles: ["lock", "dense", "streaks"],
	colors: ["#6fb7e9", "#f2ab4e", "#7fcf6e"],
	...SHORT,
}

/** Short choppy pieces combed forward from the crown. */
const FORWARD = {
	path: "fall",
	samples: 10,
	region: { height: [4.2] },
	stand: 0.3,
	stiffness: 1.2,
	hug: 0.7,
	comb: [
		{ at: [0, 1, 0.2], to: [0, -0.05, 1] },
		{ at: [0, 0.9, -0.45], to: [0, 0.1, 1], lift: 0.8, length: 0.7, stand: 0.75 }, // the crown, where hair divides
		{ at: [0, 0.65, 0.95], to: [0, -0.7, 1], lift: 0.9 },
		...both([0.8, 0.6, 0.35], [0.25, -0.6, 0.8], { length: 0.75, lift: 0.75 }),
		...both([0.7, 0.6, -0.5], [0.35, -1, 0], { length: 0.5, lift: 0.5 }),
		{ at: [0, 0.5, -0.9], to: [0, -1, -0.3], length: 0.5, lift: 0.6, stand: 0.4 },
	],
	wave: 1,
	waveLength: 6,
	curl: 1,
	pitch: 7,
	clump: 0.7,
	width: 0.9,
	taper: [0.8, 1, 0.45],
	roll: 0.3,
	round: 0.45,
	tiles: ["wedge", "lock", "streaks"],
	colors: ["#6fb7e9", "#f2ab4e", "#7fcf6e", "#f08fb8"],
	shape: [14, 8],
	hold: [3.5, 2.2],
	spacing: 1.4,
}

export const STYLES = {
	ponytail: {
		length: 46,
		density: 1.17,
		curl: 0.5,
		wave: 2.1,
		clumpSize: 2.6,
		gravity: 1,
		randomness: 0.35,
		rootColor: "#110d10",
		tipColor: "#1d191b",
		shine: 0.95,
		cap: [0.15, 1.3],
		gesture: "tail",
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
			{ ...HAIRLINE, density: 8, thin: 0.7 },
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
			WRAP,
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
		seed: 2, // with 1 a lock comes to lie on the very edge of the bust's shoulder and slips off it later
		length: 44,
		density: 1.25,
		curl: 0.2,
		wave: 1.6,
		clumpSize: 2.8,
		gravity: 1,
		randomness: 0.16,
		rootColor: "#22160e",
		tipColor: "#442b1d",
		gesture: "stroke",
		layers: [
			{
				...WAVES,
				name: "under",
				region: { inside: [0.8], azimuth: [50, 180] },
				length: 0.95,
				density: 0.95,
				lift: 0.6,
				stand: 0.08,
				sweep: 0.45,
				width: 2.1,
				tiles: ["dense", "lock", "dense"],
				colors: ["#5aa9e0", "#6fb7e9"],
			},
			{
				...WAVES,
				name: "top",
				region: { inside: [0.7] },
				density: 1.3,
				lift: 2,
				width: 1.8,
				tiles: ["dense", "lock", "streaks", "lock"],
				colors: ["#f2ab4e", "#f0b768"],
			},
			{
				...WAVES,
				name: "parting",
				region: { part: [-0.35, 0.35] },
				length: 0.9,
				density: 5,
				lift: 1.6,
				stand: 0.1,
				width: 1.5,
				taper: [0.9, 1, 0.4],
				roll: 0.1,
				tiles: ["dense", "lock"], // the first of these cards lies along the forehead: with streaks skin shines through it in stripes
				colors: ["#f08fb8", "#f3a8c8"],
			},
			{
				...WAVES,
				name: "front",
				region: { inside: [0, 1.5], azimuth: [0, 80] },
				length: 0.95,
				density: 4.4,
				thin: 0.35,
				randomness: 1.3, // some shorter strands around the face, instead of an edge like a rope
				lift: 1.4,
				stand: 0.1,
				sweep: 0.5,
				width: 1.4,
				roll: 0.1,
				tiles: ["wavy", "streaks", "lock"],
				colors: ["#7fcf6e"],
			},
			{
				...WAVES,
				name: "wisps",
				region: { inside: [1.5] },
				density: 0.13,
				lift: 2.4,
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

	"long-straight": {
		length: 50,
		density: 1.3,
		clumpSize: 2.4,
		randomness: 0.15,
		rootColor: "#1d130d",
		tipColor: "#412b1d",
		shine: 1.7,
		gesture: "stroke",
		layers: [
			{
				...SLEEK,
				name: "under",
				region: { inside: [0.8], azimuth: [40, 180] },
				density: 0.8,
				lift: 0.4,
				width: 2.2,
				tiles: ["dense"],
				colors: ["#5aa9e0", "#6fb7e9"],
			},
			{ ...SLEEK, name: "top", region: { inside: [0.6] }, density: 1.3, lift: 1.2, width: 1.9, tiles: ["dense", "dense", "lock"], colors: ["#f2ab4e", "#f0b768"] },
			{
				...SLEEK,
				name: "parting",
				region: { part: [-0.35, 0.35] },
				density: 5,
				lift: 0.9,
				width: 1.4,
				taper: [0.9, 1, 0.7],
				tiles: ["dense", "lock"],
				colors: ["#f08fb8", "#f3a8c8"],
			},
			{
				...SLEEK,
				name: "front",
				region: { inside: [0, 1], azimuth: [0, 85] },
				density: 4,
				thin: 0.5,
				randomness: 2,
				lift: 0.5,
				width: 0.9,
				taper: [0.5, 1, 0.75],
				tiles: ["streaks", "lock", "wavy"],
				colors: ["#7fcf6e"],
			},
		],
	},

	"lob-bangs": {
		length: 33,
		density: 1.4,
		wave: 1,
		clumpSize: 2.3,
		randomness: 0.25,
		rootColor: "#241912",
		tipColor: "#66503d",
		shine: 1.2,
		gesture: "comb",
		layers: [
			{
				...LOB,
				name: "under",
				region: { inside: [0.8], azimuth: [45, 180] },
				density: 0.8,
				lift: 0.6,
				width: 2.1,
				tiles: ["dense"],
				colors: ["#5aa9e0", "#6fb7e9"],
			},
			{ ...LOB, name: "top", region: { inside: [0.6] }, density: 1.2, lift: 1.7, width: 1.9, tiles: ["dense", "lock", "streaks", "lock"], colors: ["#f2ab4e", "#f0b768"] },
			{
				...LOB,
				name: "parting",
				region: { part: [-0.35, 0.35] },
				density: 4.6,
				lift: 1.4,
				width: 1.4,
				taper: [0.9, 1, 0.7],
				tiles: ["dense", "lock"],
				colors: ["#f08fb8", "#f3a8c8"],
			},
			{
				...LOB,
				name: "front",
				region: { inside: [0, 1.6], azimuth: [36, 95] },
				density: 3,
				thin: 0.5, // with 0.8 a lock slips off the bust's shoulder late
				lift: 1,
				hug: 0.3,
				width: 1.1,
				tiles: ["lock", "streaks", "dense"],
				colors: ["#a98bf0"],
			},
			{
				...LOB,
				name: "fringe",
				region: { inside: [0, 2], azimuth: [0, 48] },
				length: 0.46,
				density: 3.8,
				thin: 0.6,
				lift: 1.9,
				stand: 0.12,
				stiffness: 2,
				cut: -Infinity,
				hug: 0.3,
				// Short in the middle and longer towards the temples
				comb: [
					...both([0.12, 0.7, 0.9], [0.75, -0.4, 0.45], { length: 0.85 }),
					...both([0.5, 0.4, 0.85], [0.6, -1, 0.1]),
					...both([0.75, 0, 0.75], [0.4, -1, -0.3], { length: 1.2 }),
				],
				waveLength: 14,
				clump: 0.5,
				width: 1.1,
				taper: [0.35, 1, 0.5],
				light: 0.85,
				tiles: ["lock", "streaks", "wedge"],
				colors: ["#7fcf6e"],
				...SHORT,
			},
		],
	},

	"long-curls": {
		length: 33,
		density: 1.2,
		curl: 1.05,
		wave: 1,
		clumpSize: 2.5,
		randomness: 0.35,
		rootColor: "#1a100a",
		tipColor: "#52301c",
		gesture: "comb",
		layers: [
			{
				...RINGLETS,
				name: "under",
				region: { inside: [0.8] },
				length: 0.85,
				density: 0.65,
				samples: 28,
				lift: 0.9,
				curl: 0,
				wave: 1.2,
				waveLength: 10,
				width: 2.4,
				tiles: ["dense", "lock", "dense"],
				colors: ["#5aa9e0", "#6fb7e9"],
			},
			{
				...RINGLETS,
				name: "parting",
				region: { part: [-0.35, 0.35] },
				length: 0.8,
				density: 3.4,
				samples: 44,
				lift: 1.3,
				curl: 0.8,
				curlStart: 0.25,
				taper: [0.9, 1, 0.5],
				colors: ["#f08fb8", "#f3a8c8"],
			},
			{ ...RINGLETS, name: "ringlets", region: { inside: [0.6] }, density: 0.75, lift: 2.1 },
			{ ...RINGLETS, ...EDGE, length: 0.07, density: 7, thin: 0.6, randomness: 1.4, wave: 0.18, waveLength: 2.4, spring: 0, light: 0.6 },
			{
				...RINGLETS,
				name: "loose",
				region: { inside: [1] },
				density: 0.08,
				lift: 3,
				curl: 1.2,
				clump: 0,
				width: 1.1,
				randomness: 1.5,
				tiles: ["strands", "loose"],
				colors: ["#a98bf0"],
			},
		],
	},

	pixie: {
		length: 13,
		density: 2.6,
		clumpSize: 1.8,
		gravity: 0.8,
		randomness: 0.25,
		rootColor: "#160d0c",
		tipColor: "#3a1f1c",
		shine: 1.5,
		gesture: "rake",
		layers: [
			{ ...PIXIE, name: "all", region: { height: [-7.5] }, lift: 1.2, tiles: ["dense", "lock", "streaks"], colors: ["#f2ab4e", "#f0b768", "#7fcf6e"] },
			{ ...PIXIE, name: "parting", region: { part: [-0.35, 0.35] }, density: 3.4, lift: 1.2, stand: 0.05, taper: [1, 1, 0.45], tiles: ["dense", "lock"], colors: ["#f08fb8"] },
			{
				...PIXIE,
				name: "fringe",
				region: { inside: [0, 1.4], azimuth: [0, 42], part: [-20, 0] },
				density: 0.35,
				length: 0.85,
				lift: 1.35,
				randomness: 1,
				// A few locks that fall a little lower onto the forehead than the rest
				comb: [
					{ at: [0.3, 0.75, 0.75], to: [-1, -0.2, 0.3] },
					{ at: [-0.15, 0.7, 0.9], to: [-1, -0.75, 0.4] },
					{ at: [-0.75, 0.35, 0.75], to: [-0.3, -1, 0.15] },
				],
				clump: 0.7,
				width: 1.1,
				taper: [0.4, 1, 0.3],
				tiles: ["wedge", "split", "lock"],
				colors: ["#a98bf0"],
			},
		],
	},

	"low-bun": {
		length: 40,
		density: 1.3,
		clumpSize: 2.4,
		wave: 0.7,
		randomness: 0.4,
		rootColor: "#1b120e",
		tipColor: "#4a3022",
		shine: 1.1,
		cap: [0.25, 0.9],
		gesture: "stroke",
		tie: { position: [0, 4.6, -12.7], direction: [0, -0.1, -1], radius: 1.8, bulge: 5.7 },
		layers: [
			{ ...PULLED, region: { inside: [0.6] } },
			{ ...PULLED, ...FRONT, region: { inside: [0.2, 4], azimuth: [0, 60] } },
			{ ...HAIRLINE, region: { inside: [0, 2], azimuth: [0, 70] }, light: 0.8 },
			BUN,
			WISPS,
		],
	},
	braid: {
		length: 48,
		density: 1.3,
		clumpSize: 2.4,
		wave: 0.6,
		randomness: 0.35,
		rootColor: "#3a2415",
		tipColor: "#74502f",
		shine: 1,
		cap: [0.25, 0.9],
		gesture: "tail",
		tie: { position: [0, 6.8, -14.9], direction: [0, -0.5, -0.87], radius: 1.2, bulge: 2.7 },
		layers: [
			{ ...PULLED, region: { inside: [0.6] }, lift: 0.6 },
			{ ...PULLED, ...FRONT, region: { inside: [0.2, 4], azimuth: [0, 60] }, lift: 0.7 },
			{ ...HAIRLINE, region: { inside: [0, 2], azimuth: [0, 70] }, light: 0.75 },
			{ ...WISPS, length: 0.3 },
			{ ...WRAP, density: 0.03 },
			{
				name: "plait",
				path: "tail",
				braid: 9,
				density: 0.12,
				samples: 90,
				randomness: 0.1,
				clumpSize: 20,
				clump: 0,
				thick: 1.35,
				width: 1.3,
				taper: [0.8, 1, 0.4],
				roll: 0.1,
				round: 0.4,
				tiles: ["dense", "lock", "streaks"],
				colors: ["#6fb7e9", "#57c4a4", "#f08048"],
			},
		],
	},

	"wavy-bob": {
		length: 22,
		density: 1.2,
		wave: 1.2,
		curl: 0.55,
		clumpSize: 3.2,
		gravity: 0.8,
		randomness: 0.3,
		rootColor: "#1c1008",
		tipColor: "#553621",
		shine: 0.7, // more shows every turn of these strands as a patch
		gesture: "stroke",
		layers: [
			{ ...BOB, name: "under", region: { inside: [0.8], azimuth: [45, 180] }, density: 0.75, lift: 1.2, width: 2, tiles: ["dense", "lock"], colors: ["#5aa9e0", "#6fb7e9"] },
			{ ...BOB, name: "main", region: { inside: [0.4] }, density: 1.55, lift: 2, width: 1.5 },
			{ ...BOB, name: "parting", region: { part: [-0.35, 0.35] }, density: 4.4, lift: 2, width: 1.4, taper: [0.9, 1, 0.6], tiles: ["dense", "lock"], colors: ["#f08fb8"] },
			{
				...BOB,
				name: "fringe",
				region: { inside: [0, 2.4], azimuth: [0, 40] },
				length: 0.62,
				wave: 0.4,
				curl: 0.2,
				density: 2.6,
				lift: 1.7,
				cut: -1,
				// Down over the forehead, a little to both sides
				comb: [...both([0.2, 0.65, 0.9], [0.3, -1, 0.5]), ...both([0.7, 0.4, 0.75], [0.6, -1, 0.2])],
				width: 1.1,
				taper: [0.4, 1, 0.5],
				tiles: ["lock", "wedge", "streaks"],
				colors: ["#7fcf6e"],
			},
		],
	},

	"short-curly": {
		wearer: "man",
		length: 3.8,
		density: 3.6,
		curl: 0.68,
		clumpSize: 1,
		gravity: 0.6,
		randomness: 0.9,
		rootColor: "#15100d",
		tipColor: "#3b2c23",
		shine: 1.3,
		fade: [-9, -2],
		gesture: "stroke",
		layers: [
			{
				...COILS,
				name: "coils",
				kink: 27,
				pitch: 3,
				lift: 1,
				thin: 1.5,
				width: 0.75,
				samples: 14,
				// Fuller on the top, close at the sides, and some of it falls onto the forehead
				comb: [
					{ at: [0, 1, 0], lift: 1.5, length: 1.15 },
					{ at: [0, 0.6, 1], to: [0, -1, 0.8], lift: 1.3, length: 1.35 },
					{ at: [0, 0.4, -1], lift: 1.1 },
					...both([1, 0, 0], undefined, { lift: 0.7, length: 0.65 }),
					{ at: [0, -0.6, -1], lift: 0.6, length: 0.55 },
				],
			},
		],
	},

	buzz: {
		wearer: "man",
		length: 0.95, // of which the shader hides a third at the root: 0.6 cm stand out
		density: 26,
		clumpSize: 1,
		randomness: 0.5,
		// Dark hair over a lighter scalp that shows through
		rootColor: "#3a3028",
		tipColor: "#0e0a08",
		shine: 0.3,
		cap: [-0.4, 0.35],
		gesture: "stroke",
		layers: [{ ...STUBBLE, name: "all", length: 1, density: 1, samples: 3, stand: 0.25, lift: 0.3, width: 0.6, clump: 0.2, curl: 1, wave: 1 }],
	},

	crop: {
		wearer: "man",
		length: 4.8,
		density: 3.4,
		clumpSize: 1.4,
		randomness: 0.7,
		rootColor: "#1c130d",
		tipColor: "#4a3323",
		cap: [0, 0.8, -0.5, 0.6],
		fade: [-7, 1.5],
		gesture: "rake",
		layers: [
			{ ...SIDES, length: 0.24, density: 2.8 },
			{ ...FORWARD, name: "under", length: 0.45, density: 0.5, lift: 0.6, width: 1.3, clump: 0.1, samples: 6, tiles: ["dense"], colors: ["#5aa9e0"] },
			{ ...FORWARD, name: "top", density: 0.92, lift: 1.5 },
			// Where hair divides behind the crown a slot would open: this lies flat below it, all around
			{
				...FORWARD,
				name: "crown",
				region: { inside: [8.3] },
				comb: null,
				swirl: 0.5,
				density: 1.2,
				length: 0.6,
				lift: 0.6,
				stand: 0.1,
				width: 1.3,
				tiles: ["dense", "lock"],
				colors: ["#f08fb8"],
			},
			{ ...FORWARD, name: "pieces", density: 0.31, lift: 2.1, width: 1.1, clump: 0.85, tiles: ["wedge", "split"], colors: ["#a98bf0"] },
		],
	},

	"side-part": {
		wearer: "man",
		length: 7,
		density: 3.8,
		clumpSize: 1.5,
		randomness: 0.25,
		rootColor: "#20160f",
		tipColor: "#4d3a2b",
		shine: 1.6,
		cap: [0, 0.7, -0.5, 0.6],
		fade: [-9, -1.5],
		gesture: "rake",
		layers: [
			{ ...SIDES, length: 0.2, density: 4 },
			{ ...OVER, ...EDGE, region: { ...OVER.region, ...EDGE.region }, length: 0.257, density: 2.6, randomness: 2 },
			{ ...OVER, name: "over", region: { height: [3.6], azimuth: [0, 120] }, lift: 1.4, taper: [0.25, 1, 0.5] }, // wide roots end in a row of shards above the forehead
			{ ...OVER, ...BEHIND, region: { height: [3.6], azimuth: [115, 180] }, density: 1.7, lift: 1.3 },
			{
				...OVER,
				name: "parting",
				region: { part: [-0.35, 0.35], height: [3.6] },
				density: 2.6,
				lift: 1.2,
				width: 1,
				taper: [1, 1, 0.5],
				tiles: ["dense", "lock"],
				colors: ["#f08fb8"],
			},
		],
	},

	quiff: {
		wearer: "man",
		length: 9,
		density: 3,
		clumpSize: 1.6,
		gravity: 0.5,
		randomness: 0.55,
		rootColor: "#1a120d",
		tipColor: "#463225",
		shine: 0.9,
		cap: [0, 0.7, -0.5, 0.6],
		fade: [-6, 3],
		gesture: "rake",
		layers: [
			{ ...SIDES, length: 0.14, density: 3.8 },
			{ ...UP, ...EDGE, region: { ...UP.region, ...EDGE.region }, length: 0.2, density: 3.3, randomness: 0.9 },
			{ ...UP, name: "under", density: 0.32, length: 0.75, lift: 0.9, width: 1.5, clump: 0.2, tiles: ["dense"], colors: ["#5aa9e0"] },
			{ ...UP, name: "top", region: { height: [4.4], azimuth: [0, 105] }, density: 1.15, lift: 1.45, taper: [0.25, 1, 0.45] },
			{ ...UP, ...BEHIND, region: { height: [4.4], azimuth: [100, 180] }, density: 1.7, lift: 1.3, clump: 0.3 },
			{
				...UP,
				name: "pieces",
				region: { inside: [0, 6], azimuth: [0, 60], height: [4.4] },
				density: 0.32,
				lift: 1.75,
				clump: 0.9,
				randomness: 1.2,
				width: 1.2,
				taper: [0.25, 1, 0.45],
				tiles: ["wedge", "split"],
				colors: ["#a98bf0"],
			},
		],
	},

	"slick-back": {
		wearer: "man",
		length: 13,
		density: 2.6,
		clumpSize: 1.8,
		gravity: 0.6,
		randomness: 0.2,
		rootColor: "#110d0b",
		tipColor: "#2b211b",
		shine: 2.1,
		cap: [0, 0.7, -0.5, 0.6],
		fade: [-9, -3.5],
		gesture: "rake",
		layers: [
			{ ...SIDES, length: 0.085, density: 7, light: 0.6 },
			{ ...BACK, name: "top", lift: 1.3 },
			{ ...BACK, ...EDGE, region: { ...BACK.region, ...EDGE.region }, length: 0.138, density: 3.8, randomness: 2.5 },
			{ ...BACK, name: "front", region: { inside: [0, 1], azimuth: [0, 55] }, density: 2, lift: 1, width: 0.9, tiles: ["lock", "streaks"], colors: ["#a98bf0"] },
		],
	},

	curtains: {
		wearer: "man",
		length: 15,
		density: 2.4,
		wave: 0.7,
		clumpSize: 1.9,
		randomness: 0.25,
		rootColor: "#20160f",
		tipColor: "#5a4430",
		shine: 1.2,
		cap: [-0.35, 0.5, -0.5, 0.6],
		fade: [-9.5, -3],
		gesture: "comb",
		layers: [
			{ ...SIDES, length: 0.1, density: 5.2, region: { height: [-99, 5], azimuth: [55, 180] } },
			{ ...WINGS, name: "under", density: 0.42, lift: 0.7, length: 0.85, width: 1.7, tiles: ["dense"], colors: ["#5aa9e0"] },
			{ ...WINGS, name: "wings", region: { height: [3.5], azimuth: [0, 120] }, lift: 1.4 },
			{ ...WINGS, ...BEHIND, region: { height: [3.5], azimuth: [115, 180] }, density: 1.8, lift: 1.3, clump: 0.25 },
			{ ...WINGS, name: "parting", region: { part: [-0.35, 0.35] }, density: 2.8, lift: 1.4, width: 1.2, taper: [0.9, 1, 0.45], tiles: ["dense", "lock"], colors: ["#f08fb8"] },
		],
	},
	"man-bun": {
		wearer: "man",
		length: 30,
		density: 1.6,
		clumpSize: 2.2,
		wave: 0.6,
		randomness: 0.4,
		rootColor: "#1d140f",
		tipColor: "#4d3727",
		shine: 0.9,
		cap: [0.25, 0.8, -0.5, 0.6],
		fade: [-8, 2],
		gesture: "stroke",
		tie: { position: [0, 17.9, -13.6], direction: [0, 0.62, -0.78], radius: 1.4, bulge: 3.9 },
		layers: [
			{ ...SIDES, length: 0.045, density: 4.6, samples: 3 },
			{ ...PULLED, region: { height: [4.8] }, density: 0.9, lift: 0.5, wave: 0.4, waveLength: 11, curl: 0.3, pitch: 12 },
			{ ...PULLED, ...FRONT, region: { height: [4.8], inside: [0, 4], azimuth: [0, 100] }, density: 0.8, lift: 0.45, taper: [0.2, 1, 0.35] },
			{ ...HAIRLINE, region: { height: [4.8], inside: [0, 1.6], azimuth: [0, 90] }, length: 0.1, density: 9, thin: 0.25, light: 0.8 },
			{ ...BUN, density: 0.33, samples: 36 },
		],
	},

	"afro-fade": {
		wearer: "man",
		length: 3,
		density: 6.2,
		curl: 0.38,
		clumpSize: 1,
		gravity: 0.6,
		randomness: 0.9,
		rootColor: "#0c0a0a",
		tipColor: "#221e1d",
		shine: 0.7,
		cap: [-0.3, 0.5],
		fade: [-6.5, 4],
		gesture: "stroke",
		layers: [
			{
				...COILS,
				name: "coils",
				kink: 39,
				density: 0.76,
				samples: 11,
				stand: 0.8,
				lift: 1.1,
				pitch: 1.5,
				// Stands off the head, most on the top: round from every side
				region: { height: [3] },
				comb: [
					{ at: [0, 1, 0], lift: 2, length: 1.2 },
					{ at: [0, 0.6, 1], lift: 1.5, length: 1.05 },
					{ at: [0, 0.45, -1], lift: 1.4 },
					...both([1, 0.4, 0], undefined, { length: 0.85 }),
					// Down to the line above the ears, where the fade begins
					...both([1, 0.15, 0], undefined, { lift: 0.4, length: 0.42 }),
					...both([0.7, 0.15, -0.8], undefined, { lift: 0.4, length: 0.42 }),
				],
			},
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
	// Stubble is as long and as dense in every style, whatever its other hair is like: these are cm and roots per square centimetre.
	if (style.fade)
		style.layers.push({ ...LAYER_DEFAULTS, ...STUBBLE, name: "fade", length: 0.85, density: 22, samples: 3, width: 0.55, region: { height: [style.fade[0] - 1.3, style.fade[1]] } })
	return style
}

function fail(what, value, allowed) {
	throw new Error(`Unknown ${what} "${value}". Use one of: ${allowed.join(", ")}`)
}
