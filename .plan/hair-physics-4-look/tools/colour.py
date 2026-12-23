"""The colour of hair in numbers, as it was and as it is (colour.js): brightness (linear, times 1000), of the darkest tenth and the brightest twentieth, red and
blue against green, how much it varies, clipped pixels.

    python3 .plan/hair-physics-4-look/tools/colour.py long-waves,ponytail [--colors own,blond] [--lamp page] [--view both|front|back] [--try '{"a": {"f": [...]}}'] [--short]
"""
import json, os, pathlib, subprocess, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from look import BEFORE, COLORS, FARM, GROUPS, MEN, REPO

args = sys.argv[1:]
option = lambda name, other: args[args.index(name) + 1] if name in args else other
VIEWS = {"both": [[42, 6, 50, 0, 2, -4], [180, 8, 50, 0, 1, -6]], "front": [[42, 6, 50, 0, 2, -4]], "back": [[180, 8, 50, 0, 1, -6]]}
styles = [s for part in args[0].split(",") for s in GROUPS.get(part, [part])]
colors = {c: COLORS[c] for c in option("--colors", "own").split(",")}
tries = json.loads(option("--try", '{"new": {}}'))
code = "\n".join(l for l in (pathlib.Path(__file__).parent / "colour.js").read_text().splitlines() if not l.startswith("//"))
factors = "\n".join(l for l in (pathlib.Path(__file__).parent / "factors.js").read_text().splitlines() if not l.startswith("//"))


def run(root, tries):
    jobs = []
    for body, some in (("woman", [s for s in styles if s not in MEN]), ("man", [s for s in styles if s in MEN])):
        for part in (some[::3], some[1::3], some[2::3]):
            if part:
                o = json.dumps({"styles": part, "colors": colors, "lamp": option("--lamp", "page"), "views": VIEWS[option("--view", "both")], **({"tries": tries} if tries else {})})
                apply = f"window.__opt.apply = async (hair, O) => {{ {factors} }};" if tries else ""
                jobs.append({"id": len(jobs), "page": f"hair.html?ui=0&spin=0&mode=textured&hand=none&motion=still&body={body}", "eval": f"(async () => {{ window.__opt={o}; {apply} return await {code.strip().lstrip(';')} }})()"})
    done = subprocess.run(["node", FARM, "6"], input=json.dumps(jobs), capture_output=True, text=True, cwd=root)
    out = {}
    for r in map(json.loads, done.stdout.splitlines()):
        out.update(r.get("value") or sys.exit(r["error"]))
    return out


kept = BEFORE.parent / f"colour-{option('--lamp', 'page')}-{option('--view', 'both')}.json"
old = json.loads(kept.read_text()) if kept.exists() else {}
if any(f"{s} {c}" not in old for s in styles for c in colors):
    old.update(run(BEFORE, None))
    kept.write_text(json.dumps(old))
line = lambda v: f"{v['light'] * 1000:7.1f} {v['low'] * 1000:6.1f} {v['top'] * 1000:6.0f}   r/g {v['rgb'][0] / v['rgb'][1]:.2f} b/g {v['rgb'][2] / v['rgb'][1]:.2f}   {v['spread']:.2f}   {v['clipped']:.1f}%"
print(f"{'':32}{'mean':>7} {'dark':>6} {'bright':>6}")
new = run(REPO, tries)
if "--json" in args:
    pathlib.Path(option("--json", "")).write_text(json.dumps({"old": {k: v for k, v in old.items() if any(k == f"{s} {c}" for s in styles for c in colors)}, "new": new}))
for key in [f"{s} {c}" for s in styles for c in colors]:
    print(f"{key:20} {'old':10} {line(old[key])}")
    for name in tries:
        v = new[f"{key}|{name}"]
        print(f"{'':20} {name:10} {line(v)}   mean x {v['light'] / old[key]['light']:.2f}, bright x {v['top'] / old[key]['top']:.2f}")
