"""Time of a frame, old and new in turns, three rounds, the best of each (frame.js). Alone on the machine:

    python3 .plan/hair-physics-4-look/tools/frame.py [long-waves,crop] [--shadows]
"""
import json, pathlib, subprocess, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from look import BEFORE, FARM, MEN, REPO
styles = (sys.argv[1] if len(sys.argv) > 1 and sys.argv[1][0] != "-" else "long-waves").split(",")
code = "\n".join(l for l in (pathlib.Path(__file__).parent / "frame.js").read_text().splitlines() if not l.startswith("//"))
got = {}
for turn in range(3):
    for name, root in (("old", BEFORE), ("new", REPO)):
        jobs = [{"id": s, "page": f"hair.html?ui=0&spin=0&mode=textured&hand=none&motion=still&body={'man' if s in MEN else 'woman'}", "size": "1400x1000", "alone": True,
                 "eval": f"window.__opt={json.dumps({'styles': [s], 'shadows': '--shadows' in sys.argv, 'frames': 40})};{code}"} for s in styles]
        done = subprocess.run(["node", FARM, "1"], input=json.dumps(jobs), capture_output=True, text=True, cwd=root)
        for r in map(json.loads, done.stdout.splitlines()):
            for key, times in (r.get("value") or sys.exit(r["error"])).items(): got.setdefault(key, {}).setdefault(name, []).append(times)
for key, by in got.items():
    old, new = min(by["old"]), min(by["new"])
    print(f"{key:18} old {old[0]:5.1f} ms (slowest tenth {old[1]:.1f})   new {new[0]:5.1f} ms ({new[1]:.1f})   {new[0] - old[0]:+.1f}")
