"""Pictures of styles with changes that are not in the file yet, all at once, one below the other in one picture:

    python3 .plan/hair-physics-3-styles/tools/try.py <out.png> <woman|man|bust> '<options as JSON>' ['<options>'...]

Options as in sheet.js, for example {"style": "long-waves", "patch": {"side": 30}, "views": ["front", "top"]}; with "strip": true those of strip.js.
Prints what the page returned for each.
"""
import json, pathlib, subprocess, sys, tempfile

HERE = pathlib.Path(__file__).parent
out, body, *variants = sys.argv[1:]
code = lambda name: "\n".join(line for line in (HERE / name).read_text().splitlines() if not line.startswith("//"))
folder = pathlib.Path(tempfile.mkdtemp(prefix="try-"))
jobs = []
for i, text in enumerate(variants):
    o = json.loads(text)
    if o.pop("strip", False):
        size = f"{o.get('w', 300) * 7}x{o.get('h', 385) * len(o.get('rows', 'four'))}"
        script = code("strip.js")
    else:
        views = o.setdefault("views", ["front", "quarter", "left", "back", "temple", "quarter-right", "right", "top", "top-back", "temple-right"])
        cols = o.setdefault("cols", min(5, len(views)))
        size = f"{o.get('w', 320) * cols}x{o.get('h', 400) * -(-len(views) // cols)}"
        script = code("sheet.js")
    b = o.pop("body", body)
    jobs.append({"id": i, "page": f"hair.html?ui=0&spin=0&mode=textured&hand=none&motion=still&body={b}", "eval": f"window.__opt={json.dumps(o)};{script}", "out": str(folder / f"{i}.png"), "size": size})
done = subprocess.run(["node", str(HERE / "farm.mjs"), "8"], input=json.dumps(jobs), capture_output=True, text=True)
results = sorted(map(json.loads, done.stdout.splitlines()), key=lambda r: r["id"])
for r in results:
    print(r["id"], r.get("value") or "ERROR " + r["error"])
files = [str(folder / f"{r['id']}.png") for r in results if "value" in r]
if not files:
    sys.exit(done.stderr[-2000:])
inputs = sum([["-i", f] for f in files], [])
widest = max(int(j["size"].split("x")[0]) for j in jobs)
stack = ["-filter_complex", "".join(f"[{i}]pad={widest}:ih[p{i}];" for i in range(len(files))) + "".join(f"[p{i}]" for i in range(len(files))) + f"vstack=inputs={len(files)}"] if len(files) > 1 else []
sys.exit(subprocess.run(["ffmpeg", "-v", "error", "-y", *inputs, *stack, "-frames:v", "1", out]).returncode)
