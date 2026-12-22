// The current hairstyle as a GLB file for game engines.
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, Mesh, MeshStandardMaterial, SRGBColorSpace } from "three"
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js"

/**
 * Exports the hero cards ("hair", alpha tested) and the cap ("cap", blended) and resolves to an ArrayBuffer.
 *
 * glTF knows no hair shader, so the look is split over what every engine understands: a grey atlas on the first UV
 * set, and hair colour from root to tip, darkened inside the hairstyle, in the vertex colours. The second UV set keeps
 * (length, width) for your own hair shader.
 */
export async function exportHair(system) {
	const { rootColor, tipColor, map, normalMap } = system.hairMaterial.uniforms
	const [hero] = system.textured.levels
	const source = hero.object.geometry
	const { count } = source.drawRange
	const index = source.index.array.slice(0, count)
	const vertices = index.reduce((max, i) => Math.max(max, i), 0) + 1
	const trimmed = (name, size) => source.attributes[name].array.slice(0, vertices * size)

	const along = source.attributes.uv
	const open = source.attributes.shade
	const colors = new Float32Array(vertices * 3)
	const color = rootColor.value.clone()
	for (let i = 0; i < vertices; i++) {
		color.lerpColors(rootColor.value, tipColor.value, along.getX(i))
		color.multiplyScalar(open.getX(i)).toArray(colors, i * 3)
	}

	const hair = new Mesh(new BufferGeometry(), new MeshStandardMaterial({ map: greyAtlas(map.value), vertexColors: true, alphaTest: 0.4, roughness: 0.75, side: DoubleSide }))
	hair.name = "hair"
	hair.geometry.setIndex(new BufferAttribute(index, 1))
	hair.geometry.setAttribute("position", new BufferAttribute(trimmed("position", 3), 3))
	hair.geometry.setAttribute("normal", new BufferAttribute(trimmed("normal", 3), 3))
	hair.geometry.setAttribute("uv", new BufferAttribute(trimmed("uv1", 2), 2))
	hair.geometry.setAttribute("uv1", new BufferAttribute(trimmed("uv", 2), 2))
	hair.geometry.setAttribute("color", new BufferAttribute(colors, 3))
	if (normalMap.value) {
		hair.material.normalMap = normalMap.value.clone()
		hair.material.normalMap.channel = 0
		hair.material.normalScale.set(0.4, 0.4)
	}

	const cap = system.cap.clone()
	cap.name = "cap"
	cap.visible = true
	cap.geometry = system.cap.geometry.clone()
	const alpha = cap.geometry.attributes.color
	for (let i = 0; i < alpha.count; i++) alpha.setW(i, Math.min(Math.max(alpha.getW(i), 0), 1))

	const group = new Group()
	group.name = "hairstyle"
	group.add(hair, cap)
	const glb = await new GLTFExporter().parseAsync(group, { binary: true })
	hair.material.map.dispose()
	return glb
}

/** The atlas without its own colour, bright enough that vertex colours alone decide the hair colour. */
function greyAtlas(map) {
	const { image, flipY } = map
	const canvas = document.createElement("canvas")
	canvas.width = image.width
	canvas.height = image.height
	const c = canvas.getContext("2d", { willReadFrequently: true })
	if (image.data) c.putImageData(new ImageData(new Uint8ClampedArray(image.data), image.width, image.height), 0, 0)
	else c.drawImage(image, 0, 0)
	const pixels = c.getImageData(0, 0, canvas.width, canvas.height)
	const { data } = pixels
	for (let i = 0; i < data.length; i += 4) data[i] = data[i + 1] = data[i + 2] = Math.min(255, (data[i] + data[i + 1] + data[i + 2]) * 0.82)
	c.putImageData(pixels, 0, 0)
	const texture = new CanvasTexture(canvas)
	texture.flipY = flipY
	texture.colorSpace = SRGBColorSpace
	return texture
}
