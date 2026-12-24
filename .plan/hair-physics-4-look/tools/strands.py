"""The gate of DESIGN 15.4: thin strands beside cards, times and pictures from the same page (strands.js). For times nothing else may run on the machine.

    python3 .plan/hair-physics-4-look/tools/strands.py <picture.png | -> '{"name": {way}, ...}' ['{more options}']        (from the repository root)

A way: draw (none, cards, sorted, strands), total (strands), width (cm), per (vertex, pixel), blend (as cards do), under (level of detail of the cards below them), deep (openness under
which there are no strands), order (false = as they come), rows ({error, tolerance, spacing}). Options: see strands.js. "-" = no picture.
"""
import base64, json, pathlib, subprocess, sys

HERE = pathlib.Path(__file__).parent
out, ways, more = sys.argv[1], json.loads(sys.argv[2]), json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
code = "\n".join(line for line in (HERE / "strands.js").read_text().splitlines() if not line.startswith("//"))
opt = {"ways": ways, "views": [] if out == "-" else ["quarter", "jaw", "temple"], **more}
men = "short-curly buzz crop side-part quiff slick-back curtains man-bun afro-fade".split()
body = "man" if opt.get("style") in men else "woman"
job = {"id": 1, "page": f"hair.html?ui=0&spin=0&mode=textured&hand=none&motion=still&body={body}", "size": "1400x1000", "alone": True, "eval": f"window.__opt={json.dumps(opt)};{code}"}
done = subprocess.run(["node", ".plan/hair-physics-3-styles/tools/farm.mjs", "1"], input=json.dumps([job]), capture_output=True, text=True, timeout=110)
result = json.loads(done.stdout.splitlines()[0]) if done.stdout else sys.exit(done.stderr[-1500:])
value = result.get("value") or sys.exit(result["error"])
for name, said in value["said"].items():
    print(f"{name:34}", "  ".join(f"{k} {v}" for k, v in said.items()))
if value.get("sheet"):
    pathlib.Path(out).write_bytes(base64.b64decode(value["sheet"].split(",")[1]))
