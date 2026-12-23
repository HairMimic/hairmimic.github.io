"""Triangles of every style on all three bodies for several ways to choose rows (rows.js):

    python3 .plan/hair-physics-4-look/tools/rows.py '{"20": {"error": 0.05, "tolerance": 20, "spacing": 2.2}}' [layers]
"""
import json, pathlib, subprocess, sys
HERE = pathlib.Path(__file__).parent
code = "\n".join(l for l in (HERE / "rows.js").read_text().splitlines() if not l.startswith("//"))
ways = json.loads(sys.argv[1])
opt = {"ways": ways, "layers": "layers" in sys.argv}
jobs = [{"id": body, "page": f"hair.html?body={body}&ui=0&mode=textured&spin=0", "eval": f"window.__opt={json.dumps(opt)};{code}"} for body in ("woman", "man", "bust")]
done = subprocess.run(["node", ".plan/hair-physics-3-styles/tools/farm.mjs", "3"], input=json.dumps(jobs), capture_output=True, text=True, timeout=60)
got = {}
for r in map(json.loads, done.stdout.splitlines()):
    if "error" in r: sys.exit(r["error"])
    for s in r["value"]: got.setdefault(s["style"], {})[r["id"]] = s
LONG = ("long-waves", "long-straight", "lob-bangs", "long-curls")
if opt["layers"]:
    for style, by in got.items():
        for name in ways: print(f"{style} [{name}] man: {by['man'][name]}")
    sys.exit()
print(f"{'':14}{'page now: hero / mid / far, worst':34}" + "".join(f"{n:>12}" for n in ways) + "   (worst of woman, man, bust; * = over the limit)")
for style, by in got.items():
    limit = 90000 if style in LONG else 60000
    worst = [max(b["now"][i] for b in by.values()) for i in range(3)]
    print(f"{style:14}{' / '.join(map(str, worst)):34}" + "".join(f"{(m := max(b[n] for b in by.values())):>11}{'*' if m > limit else ' '}" for n in ways))
