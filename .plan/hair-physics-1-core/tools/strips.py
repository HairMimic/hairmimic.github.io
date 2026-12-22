"""Films every moving preset with every driver and stacks the strips to one sheet per style, four pages at a time.

    python3 .plan/hair-physics-1-core/tools/strips.py <new folder> [styles, comma separated]     (from the repository root)

Open every sheet. Two folders of strips can be compared with compare.mjs, so that only what changed needs a look. Needs ffmpeg.
"""
import json, pathlib, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

HERE = pathlib.Path(__file__).parent
out = pathlib.Path(sys.argv[1])
styles = (sys.argv[2] if len(sys.argv) > 2 else "long-waves,wavy-bob,ponytail,short-curly").split(",")
MOTION = [0.3, 0.6, 0.9, 1.3, 2, 4]
ROWS = {
    "turn": {"motion": "turn", "view": [45, 0], "shots": MOTION},
    "nod": {"motion": "nod", "view": [90, 0], "shots": MOTION},
    "wind": {"wind": 6, "windFrom": 60, "view": [45, 0], "shots": [0.2, 0.5, 1, 1.8, 2.8, 4]},
    "stroke": {"hand": "stroke", "view": [60, 10], "shots": [0.45, 0.8, 1.1, 1.4, 1.8, 2.6]},
    "comb": {"hand": "comb", "view": [60, 10], "shots": [0.45, 0.7, 0.9, 1.1, 1.3, 2.2]},
}
code = "\n".join(line for line in (HERE / "film.js").read_text().splitlines() if not line.startswith("//"))


def film(job):
    style, name = job
    options = {"style": style, "w": 350, "h": 400, **ROWS[name]}
    if style != "long-waves":
        options["view"] = [*options["view"], 1.35, 4]  # closer, and a little higher
    p = subprocess.run(
        ["node", ".plan/hair-cards/tools/shot.mjs", "hair.html?ui=0&spin=0&mode=textured", str(out / f"{style}-{name}.png"), "--size", "2100x400", "--timeout", "90000", "--eval", f"window.__opt={json.dumps(options)};{code}"],
        capture_output=True, text=True, stdin=subprocess.DEVNULL,
    )
    if p.returncode:
        print("FAILED", style, name, p.stderr[-600:])


out.mkdir(parents=True)
with ThreadPoolExecutor(4) as pool:
    list(pool.map(film, [(s, r) for s in styles for r in ROWS]))
(out / "sheets").mkdir()
for s in styles:
    rows = sum([["-i", str(out / f"{s}-{r}.png")] for r in ROWS], [])
    subprocess.run(["ffmpeg", "-v", "error", *rows, "-filter_complex", f"vstack={len(ROWS)}", str(out / "sheets" / f"{s}.png")], check=True)
print("sheets in", out / "sheets")
