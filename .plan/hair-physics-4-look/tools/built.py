"""Builds the site into a folder outside of the repository and runs the page's own checks there, then compares pictures of the built page with those of the source.

    python3 .plan/hair-physics-4-look/tools/built.py <empty folder>        (from the repository root)
"""
import json, pathlib, subprocess, sys

REPO, OUT = pathlib.Path.cwd(), pathlib.Path(sys.argv[1]).resolve()
site = OUT / "dist"
build = subprocess.run(["npx", "vite", "build", "--outDir", str(site), "--logLevel", "error"], capture_output=True, text=True, stdin=subprocess.DEVNULL)
if build.returncode: sys.exit(build.stdout + build.stderr)
farm = (REPO / ".plan/hair-physics-3-styles/tools/farm.mjs").read_text()
old = "const server = await createServer({ logLevel: \"error\", server: { open: false, port: 5300 + (process.pid % 600), hmr: false, watch: null } })\nawait server.listen()\n"
assert old in farm, "farm.mjs has changed"
farm = farm.replace(old, f"const server = await preview({{ logLevel: \"error\", build: {{ outDir: {json.dumps(str(site))} }}, preview: {{ open: false, port: 5300 + (process.pid % 600) }} }})\n").replace("{ createServer }", "{ preview }")
farm = farm.replace('from "vite"', f'from "{REPO}/node_modules/vite/dist/node/index.js"')
(OUT / "farm-built.mjs").write_text(farm)
PAGE = "hair.html?ui=0&spin=0&mode=textured&hand=none&motion=still&"
PARTS = ["field", "roots", "custom", "opaque", "skeleton", "cards", "light", "export"]
jobs = [{"id": f"{body}: {part}", "page": PAGE + f"body={body}", "eval": f"__hair.check({json.dumps(part)})"} for body in ("woman", "man", "bust") for part in PARTS]
jobs += [{"id": f"moving {style}", "page": PAGE + f"body={body}&style={style}", "eval": f"__hair.check('character', {json.dumps(style)}, [], {{ gestures: ['stroke'], hands: [1] }})"} for style, body in (("long-waves", "woman"), ("braid", "woman"), ("quiff", "man"))]
jobs += [{"id": "thin strands", "page": PAGE + "body=woman&style=long-waves&strands=1&zoom=2", "eval": "new Promise((r) => setTimeout(() => r(__hair.system.hairs.mesh.visible && __hair.system.hairs.mesh.geometry.drawRange.count > 1e6 ? [] : ['no strands']), 1500))"}]
shots = [(style, body) for style, body in (("long-waves", "woman"), ("low-bun", "woman"), ("side-part", "man"), ("afro-fade", "man"))]
for style, body in shots: jobs.append({"id": f"picture {style}", "page": PAGE + f"physics=0&body={body}&style={style}", "size": "700x700", "eval": "new Promise((r) => setTimeout(() => r([]), 400))", "out": str(OUT / f"built-{style}.png")})
bad = 0
done = subprocess.run(["node", str(OUT / "farm-built.mjs"), "8"], input=json.dumps(jobs), capture_output=True, text=True)
for r in map(json.loads, done.stdout.splitlines()):
    if r.get("value") != []: bad += 1; print(r["id"], "FAILS:", str(r.get("value") or r.get("error"))[:600])
if len(done.stdout.splitlines()) < len(jobs): sys.exit("stopped early: " + done.stderr[-800:])
source = [{**j, "out": str(OUT / f"source-{j['id'][8:]}.png")} for j in jobs if j["id"].startswith("picture")]
subprocess.run(["node", ".plan/hair-physics-3-styles/tools/farm.mjs", "4"], input=json.dumps(source), capture_output=True, text=True, check=True)
raw = lambda f: subprocess.run(["ffmpeg", "-v", "error", "-i", str(f), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
for style, _ in shots:
    a, b = raw(OUT / f"built-{style}.png"), raw(OUT / f"source-{style}.png")
    far = sum(abs(x - y) > 12 for x, y in zip(a, b)) / len(a)  # the backdrop has its own noise on every page
    print(f"{style}: {100 * far:.3f}% of the values differ by more than 12")
    bad += far > 0.001
print(f"{len(jobs)} pages of the built site, {bad} failed; {sum(f.stat().st_size for f in site.rglob('*.js')) // 1024} KB of scripts")
sys.exit(bool(bad))
