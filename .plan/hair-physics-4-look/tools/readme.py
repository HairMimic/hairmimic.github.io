"""Runs the examples of src/hair/README.md as they stand there, a crowd of instances and thin strands with a shadow, with three.js as npm has it.

    python3 .plan/hair-physics-4-look/tools/readme.py <folder> [170,175,188]        (from the repository root)

<folder> gets a small project per version (three is fetched with `npm pack` when it is not there yet) and a picture per example: open them.
"""
import json, pathlib, re, shutil, subprocess, sys

REPO = pathlib.Path.cwd()
OUT = pathlib.Path(sys.argv[1]).resolve()
VERSIONS = (sys.argv[2] if len(sys.argv) > 2 else "170,175,188").split(",")
CROWD = """
import { InstancedMesh, Matrix4 } from "three"
renderer.setAnimationLoop(null)
hair.setDetail(1)
scene.remove(head)
for (const [geometry, material] of [[hair.textured.levels[1].object.geometry, hair.hairMaterial], [hair.cap.geometry, hair.cap.material], [head.geometry, head.material]]) {
	const crowd = new InstancedMesh(geometry, material, 6)
	for (let i = 0; i < 6; i++) crowd.setMatrixAt(i, new Matrix4().makeRotationY(i).setPosition(0, 0, i * 30 - 75))
	crowd.frustumCulled = false
	scene.add(crowd)
}
camera.position.set(260, 30, 0)
camera.lookAt(0, 0, 0)
renderer.render(scene, camera)
"""
# Every pixel of the canvas has to stay opaque, or the page shines through the edges of hair: these canvases have an alpha channel, unlike that of hair.html
CLOSED = """
window.__open = () => {
	renderer.render(scene, camera)
	const gl = renderer.getContext()
	const pixels = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
	gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
	return [gl.getContextAttributes().alpha, pixels.reduce((sum, v, i) => sum + (i % 4 === 3 && v < 255), 0)]
}
window.__ready = true
"""
STRANDS = """
renderer.shadowMap.enabled = true
key.castShadow = true
Object.assign(key.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40 })
hair.setStrands(30000)
camera.position.set(60, 8, 30)
camera.lookAt(0, 3, -6)
"""
blocks = [b for b in re.findall(r"```js\n(.*?)```", (REPO / "src/hair/README.md").read_text(), re.S) if "createHairSystem" in b and "import {" in b]
examples = dict(zip(("first", "physics", "character"), blocks)) | {"crowd": blocks[0] + CROWD, "strands": blocks[0] + STRANDS}
assert len(examples) == 5, "the README has other examples than this script knows"
bad = 0
for version in VERSIONS:
    root = OUT / f"r{version}"
    three = root / "node_modules/three"
    if not three.exists():
        three.mkdir(parents=True)
        subprocess.run(["npm", "pack", f"three@0.{version}.0", "--silent"], cwd=root, check=True, capture_output=True)
        subprocess.run(["tar", "-xzf", f"three-0.{version}.0.tgz", "-C", str(three), "--strip-components=1"], cwd=root, check=True)
    shutil.rmtree(root / "hair", ignore_errors=True)
    shutil.copytree(REPO / "src/hair", root / "hair")
    if not (root / "public").exists():
        (root / "public").symlink_to(REPO / "public")
    (root / "vite.config.js").write_text("export default { optimizeDeps: { noDiscovery: true } }\n")
    jobs = []
    for name, code in examples.items():
        code = code.replace("/head.gltf", "/HairSilmulation.gltf")
        (root / f"{name}.js").write_text(code + CLOSED)
        (root / f"{name}.html").write_text(f'<!doctype html><style>body {{ margin: 0 }}</style><script type="module" src="/{name}.js"></script>\n')
        jobs.append({"id": f"r{version} {name}", "page": f"{name}.html", "size": "640x480", "eval": "new Promise((r) => setTimeout(() => { const [alpha, open] = window.__open(); r(alpha && !open ? 'ok' : `alpha ${alpha}, ${open} pixels let the page through`) }, 1500))", "out": str(OUT / f"r{version}-{name}.png")})
    done = subprocess.run(["node", str(REPO / ".plan/hair-physics-3-styles/tools/farm.mjs"), "4"], input=json.dumps(jobs), capture_output=True, text=True, cwd=root)
    for r in map(json.loads, done.stdout.splitlines()):
        bad += r.get("value") != "ok"
        print(r["id"], r.get("value") or r["error"])
    if len(done.stdout.splitlines()) < len(jobs):
        bad += 1
        print(done.stderr[-1500:])
sys.exit(bool(bad))
