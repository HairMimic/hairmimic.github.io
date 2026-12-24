// The hair atlas: one image with a dozen strand patterns, and where each of them sits.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, MathUtils, NoColorSpace, SRGBColorSpace, TextureLoader } from "three"

const WIDTH = 2048
const HEIGHT = 1024

/** Strand patterns as [x, y, width, height] in pixels from the top left. Roots at the bottom of a tile, tips at the top. */
export const TILES = {
	stubble: [40, 402, 210, 196], // short separate hairs
	tuftA: [28, 632, 120, 372],
	tuftB: [194, 602, 116, 400],
	loose: [326, 104, 214, 898], // sparse and wavy
	wavy: [556, 74, 192, 928],
	single: [754, 534, 60, 458], // one or two hairs
	strands: [822, 72, 106, 924], // a few long strands
	wedge: [938, 46, 164, 958], // wide at the root, narrow at the tip
	split: [1116, 22, 214, 982],
	streaks: [1352, 22, 246, 984], // dense with gaps
	lock: [1610, 38, 174, 966],
	dense: [1808, 22, 214, 982],
}

/** Writes the atlas coordinates for a point of a card: `along` root to tip, `across` its width (both 0 to 1). */
export function tileUv(tile, along, across, out, offset) {
	const [x, y, w, h] = TILES[tile]
	out[offset] = (x + across * w) / WIDTH
	out[offset + 1] = 1 - (y + (1 - along) * h) / HEIGHT
}

/** Loads an atlas image (colour and alpha) and its optional normal map. Without a usable image it draws an atlas. */
export async function loadAtlas(url, normalUrl) {
	if (!url) return makeAtlas()
	const loader = new TextureLoader()
	try {
		const [map, normalMap] = await Promise.all([loader.loadAsync(url), normalUrl ? loader.loadAsync(normalUrl) : null])
		return prepare({ map, normalMap, source: url })
	} catch {
		console.warn(`Hair atlas ${url} could not be loaded; using a procedural one.`)
		return makeAtlas()
	}
}

// Per tile: number of strands, their width in pixels, how far they wander sideways, how much the tips draw together,
// and the share of the tile's height by which lengths differ.
export const RECIPES = {
	stubble: [16, 2, 0.06, 0, 0.5],
	tuftA: [12, 2.6, 0.03, 0.75, 0.35],
	tuftB: [8, 2.6, 0.03, 0.85, 0.35],
	loose: [16, 2, 0.14, 0.1, 0.35],
	wavy: [34, 2.2, 0.12, 0.1, 0.35],
	single: [2, 2.6, 0.12, 0, 0.2],
	strands: [9, 3, 0.05, 0.1, 0.25],
	wedge: [46, 3, 0.03, 0.7, 0.4],
	split: [46, 3, 0.05, 0.45, 0.4],
	streaks: [80, 3.2, 0.03, 0.2, 0.35],
	lock: [80, 3.2, 0.04, 0.35, 0.35],
	dense: [150, 3.4, 0.03, 0.12, 0.3],
}

/** Draws an atlas with the same tiles as the image: colour and alpha on one canvas, normals on another. */
export function makeAtlas(seed = 1) {
	const colour = createCanvas()
	const normals = createCanvas("rgb(128, 128, 255)")
	const random = MathUtils.seededRandom
	random(seed)
	for (const [name, [count, width, wander, gather, spread]] of Object.entries(RECIPES)) {
		const [x, y, w, h] = TILES[name]
		const middle = x + w / 2
		for (let i = 0; i < count; i++) {
			const root = x + w * (0.04 + 0.92 * random())
			const tip = root + (middle - root) * gather + (random() - 0.5) * w * 0.1
			const height = h * (1 - spread * random() ** 2)
			const phase = random() * 6.3
			const waves = 3 + random() * 4
			const thick = width * (0.6 + 0.8 * random())
			const light = 0.62 + 0.5 * random()
			const fill = `rgb(${139 * light}, ${95 * light}, ${63 * light})`
			let [px, py] = [root, y + h]
			const steps = 28
			for (let s = 1; s <= steps; s++) {
				const u = s / steps
				const sway = Math.sin(phase + u * waves) - Math.sin(phase)
				const nx = MathUtils.clamp(root + (tip - root) * u ** 1.4 + sway * wander * w * 0.5 * u, x + 1, x + w - 1)
				const ny = y + h - height * u
				const line = thick * (1 - 0.75 * u ** 2)
				stroke(colour, px, py, nx, ny, line, fill, 0)
				// Two halves leaning left and right turn the strand into a small cylinder.
				stroke(normals, px, py, nx, ny, line / 2, "rgb(58, 128, 210)", -line / 4)
				stroke(normals, px, py, nx, ny, line / 2, "rgb(198, 128, 210)", line / 4)
				;[px, py] = [nx, ny]
			}
		}
	}

	// Hair colour behind the strands, at zero alpha: smaller mip levels would turn dark at the edges without it.
	const image = colour.getImageData(0, 0, WIDTH, HEIGHT)
	for (let i = 0; i < image.data.length; i += 4) if (!image.data[i + 3]) image.data.set([126, 84, 51], i)
	return prepare({ map: toTexture(image), normalMap: toTexture(normals.getImageData(0, 0, WIDTH, HEIGHT)), source: "procedural" })
}

function createCanvas(background) {
	const canvas = document.createElement("canvas")
	canvas.width = WIDTH
	canvas.height = HEIGHT
	const c = canvas.getContext("2d", { willReadFrequently: true })
	if (background) {
		c.fillStyle = background
		c.fillRect(0, 0, WIDTH, HEIGHT)
	}
	c.setTransform(1, 0, 0, -1, 0, HEIGHT) // the first row of a data texture is the bottom one
	c.lineCap = "round"
	return c
}

function stroke(c, x0, y0, x1, y1, width, style, shift) {
	c.strokeStyle = style
	c.lineWidth = width
	c.beginPath()
	c.moveTo(x0 + shift, y0)
	c.lineTo(x1 + shift, y1)
	c.stroke()
}

/** Raw pixels, because a canvas premultiplies alpha and forgets the colour of transparent pixels. */
function toTexture({ data }) {
	const texture = new DataTexture(data, WIDTH, HEIGHT)
	texture.magFilter = LinearFilter
	texture.minFilter = LinearMipmapLinearFilter
	texture.generateMipmaps = true
	texture.needsUpdate = true
	return texture
}

function prepare(atlas) {
	atlas.map.colorSpace = SRGBColorSpace
	if (atlas.normalMap) atlas.normalMap.colorSpace = NoColorSpace
	for (const texture of [atlas.map, atlas.normalMap]) {
		if (!texture) continue
		texture.channel = 1 // stock materials then read `uv1`, where cards keep their atlas coordinates
		texture.anisotropy = 8
	}
	return atlas
}
