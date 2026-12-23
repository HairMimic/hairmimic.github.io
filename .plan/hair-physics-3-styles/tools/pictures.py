"""The pictures for the documentation: all styles on one sheet (front quarter and back, with their names), and one filmstrip per style of a
head turn, from the side and from behind, and of its own gesture, also close up.

    python3 .plan/hair-physics-3-styles/tools/pictures.py <folder> [sheet]      (from the repository root; about 1 minute, `sheet` alone 15 s)
"""
import json, pathlib, subprocess, sys, tempfile

HERE = pathlib.Path(__file__).parent
out = pathlib.Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
code = lambda name: "\n".join(line for line in (HERE / name).read_text().splitlines() if not line.startswith("//"))
PAGE = "hair.html?ui=0&spin=0&mode=textured&hand=none&motion=still&"


def farm(jobs):
    done = subprocess.run(["node", str(HERE / "farm.mjs"), "8"], input=json.dumps(jobs), capture_output=True, text=True)
    results = {r["id"]: r for r in map(json.loads, done.stdout.splitlines())}
    bad = [f"{r['id']}: {r['error']}" for r in results.values() if "error" in r]
    if bad or len(results) < len(jobs):
        sys.exit("\n".join(bad) or done.stderr[-2000:])
    return results


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *map(str, args)], check=True)


styles = farm([{"id": "s", "page": PAGE, "eval": 'import("/src/hair/styles.js").then(({ STYLES, presetConfig }) => Object.keys(STYLES).map((s) => [s, presetConfig(s).wearer]))'}])["s"]["value"]
styles.sort(key=lambda s: s[1] == "man")  # women first; the order of the presets otherwise
tmp = pathlib.Path(tempfile.mkdtemp(prefix="pictures-"))
W, H, COLUMNS = 300, 340, 3
jobs = []
for style, body in styles:
    page = PAGE + f"body={body}&style={style}"
    options = {"style": style, "label": style, "views": ["quarter", "back"], "w": W, "h": H, "cols": 2}
    jobs.append({"id": f"{style} sheet", "page": page, "eval": f"window.__opt={json.dumps(options)};{code('sheet.js')}", "out": str(tmp / f"{style}.png"), "size": f"{2 * W}x{H}"})
    if "sheet" not in sys.argv[2:]:
        jobs.append({"id": f"{style} strip", "page": page, "eval": f"window.__opt={json.dumps({'style': style})};{code('strip.js')}", "out": str(tmp / f"{style}-strip.png"), "size": "2100x1540"})
farm(jobs)
subprocess.run([sys.executable, str(HERE / "tile.py"), str(tmp / "all.png"), str(COLUMNS), *[str(tmp / f"{s}.png") for s, _ in styles]], check=True)
ffmpeg("-i", tmp / "all.png", "-q:v", 3, out / "all.jpg")
for style, _ in styles:
    if (tmp / f"{style}-strip.png").exists():
        ffmpeg("-i", tmp / f"{style}-strip.png", "-vf", "scale=1400:-2:flags=lanczos", "-q:v", 4, out / f"{style}.jpg")
print(f"{len(styles)} styles in {out}, {sum(f.stat().st_size for f in out.glob('*.jpg')) / 1e6:.1f} MB")
