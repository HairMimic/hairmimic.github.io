"""Close-ups at pixel ratio 2 of the page as it was and as it is, one above the other (close.js, farm.mjs of plan 3).

    python3 .plan/hair-physics-4-look/tools/look.py <set> <folder> [options]        (from the repository root)

Sets: curves (outline at jaw and shoulder), light (whole head; page, back and low lamp), hairline (temples and forehead), nape (ear and nape), or
"views" with --views. One picture shows --per styles side by side; its rows are lamps x colours x old and new.

    --styles a,b | women | men | long | all      --lamps page,back,low      --colors own,blond,white      --roots old,new
    --views jaw,shoulder,...                     --cell 520x520             --per 3
    --opt '{"flat": {...}, "patches": {...}}'    merged into window.__opt of the new pages       --plain    no text in the pictures
    --both '{...}'                               the same for the old pages, too
    --try '{"wide": {...}, "narrow": {...}}'     several of these, one row for each, instead of "new"; "run": "@file.js" reads a file
    --size 1560                                  most pixels across: larger pictures are made smaller
    --body woman|man|bust                        instead of the figure the style is made for

"Old" is the copy from before this plan, in the folder $BEFORE. If it is gone: git archive 595465a | tar -x -C <folder>, link node_modules
into it. Its pictures are kept in the folder next to it and drawn only once.
"""
import hashlib, json, os, pathlib, re, shutil, subprocess, sys, tempfile, time

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parents[2]
BEFORE = pathlib.Path(os.environ.get("BEFORE", "/private/tmp/claude-501/s/009098997269/scratchpad/before"))
FARM = ".plan/hair-physics-3-styles/tools/farm.mjs"
WOMEN = "ponytail long-waves long-straight lob-bangs long-curls pixie low-bun braid wavy-bob".split()
MEN = "short-curly buzz crop side-part quiff slick-back curtains man-bun afro-fade".split()
GROUPS = {"women": WOMEN, "men": MEN, "all": WOMEN + MEN, "long": ["long-waves", "long-straight", "lob-bangs", "long-curls"]}
LONG = GROUPS["long"] + ["wavy-bob", "ponytail", "braid"]
COLORS = {
    "own": {},
    "blond": {"rootColor": "#a98654", "tipColor": "#e6cfa0"},
    "white": {"rootColor": "#cfc9c0", "tipColor": "#f3f0ea"},
    "brown": {"rootColor": "#241912", "tipColor": "#66503d"},
    "black": {"rootColor": "#0c0a0a", "tipColor": "#1d191b"},
}
SETS = {
    "curves": {"views": lambda s: ["jaw", "shoulder", "jaw-right"] if s in LONG[:4] else ["jaw", "top", "back"] if s in LONG else ["head", "top", "temple"], "per": 1},
    "light": {"views": lambda s: ["quarter"] if s in LONG else ["head"], "per": 4, "cell": "390x520"},
    "hairline": {"views": lambda s: ["temple", "forehead", "temple-right"], "per": 1},
    "nape": {"views": lambda s: ["ear", "nape"], "per": 2, "cell": "390x390"},
    "views": {"views": None, "per": 1},
}


def run(jobs, root, at_once):
    """Pictures of these jobs, made by the page in `root`."""
    done = subprocess.run(["node", FARM, str(at_once)], input=json.dumps(jobs), capture_output=True, text=True, cwd=root)
    results = [json.loads(line) for line in done.stdout.splitlines()]
    if len(results) < len(jobs):
        sys.exit(f"farm.mjs stopped early: {done.stderr[-2000:]}")
    return results


def main():
    args = sys.argv[1:]
    options = {}
    while any(a.startswith("--") for a in args):
        i = next(i for i, a in enumerate(args) if a.startswith("--"))
        name = args.pop(i)[2:]
        options[name] = True if name == "plain" else args.pop(i)
    kind, out = args[0], pathlib.Path(args[1])
    out.mkdir(parents=True, exist_ok=True)
    chosen = SETS[kind]
    styles = [s for part in options.get("styles", "all").split(",") for s in GROUPS.get(part, [part])]
    lamps = options.get("lamps", "page").split(",")
    colors = options.get("colors", "own").split(",")
    roots = options.get("roots", "old,new").split(",")
    per = int(options.get("per", chosen["per"]))
    w, h = map(int, options.get("cell", chosen.get("cell", "520x520")).split("x"))
    extra = {"new": json.loads(options.get("opt", "{}"))}
    if "try" in options:
        extra = json.loads(options["try"])
        roots = [r for r in roots if r != "new"] + list(extra)
    for o in extra.values():
        if o.get("run", "")[:1] == "@":
            o["run"] = pathlib.Path(o["run"][1:]).read_text()
    code = "\n".join(line for line in (HERE / "close.js").read_text().splitlines() if not line.startswith("//"))
    kept = BEFORE.parent / "before-pictures"
    kept.mkdir(exist_ok=True)
    folder = pathlib.Path(tempfile.mkdtemp(prefix="look-"))
    cells, jobs = {}, {"old": [], "new": []}
    for style in styles:
        body = options.get("body") or ("man" if style in MEN else "woman")
        views = re.findall(r"\[[^\]]*\]|[^,]+", options["views"]) if "views" in options else chosen["views"](style)
        for lamp in lamps:
            for color in colors:
                for root in roots:
                    o = {"style": style, "lamp": lamp, "views": [json.loads(v) if v[0] == "[" else v for v in views], "w": w, "h": h, "flat": dict(COLORS[color])}
                    o.update(json.loads(options.get("both", "{}")))
                    if o.get("run", "")[:1] == "@":
                        o["run"] = pathlib.Path(o["run"][1:]).read_text()
                    if root != "old":
                        o = {**o, **extra[root], "flat": {**o["flat"], **extra[root].get("flat", {})}}
                    if "plain" not in options:
                        o["label"] = " ".join([style, root] + [lamp] * (len(lamps) > 1 or lamp != "page") + [color] * (len(colors) > 1 or color != "own"))
                    page = f"hair.html?ui=0&spin=0&mode=textured&hand=none&motion=still&body={body}&style={style}"
                    name = hashlib.sha1(json.dumps([o, body, code], sort_keys=True).encode()).hexdigest()[:16] + ".png"
                    file = (kept if root == "old" else folder) / name
                    cells[style, lamp, color, root] = (file, len(views))
                    if root == "old" and file.exists():
                        continue
                    jobs["old" if root == "old" else "new"].append({"id": f"{style} {root} {lamp} {color}", "page": page, "eval": f"window.__opt={json.dumps(o)};{code}", "out": str(file), "size": f"{w * len(views)}x{h}"})
    begin = time.time()
    for root, list_ in jobs.items():
        if list_:
            for r in run(list_, BEFORE if root == "old" else REPO, 9):
                if "error" in r:
                    print(f"{r['id']}: ERROR {r['error']}")
                elif root == "new" and any("run" in o for o in extra.values()):
                    print(f"{r['id']}: {r['value']}")
    for i in range(0, len(styles), per):
        some = styles[i : i + per]
        rows = [(lamp, color, root) for color in colors for lamp in lamps for root in roots]
        files = [cells[(s, *row)] for row in rows for s in some]
        files = [(f, n) for f, n in files if f.exists()]
        if not files:
            continue
        inputs = sum([["-i", str(f)] for f, _ in files], [])
        if len(files) == 1:
            shutil.copy(files[0][0], out / f"{kind}-{'-'.join(some)}.png")
            continue
        place = "|".join(f"{'+'.join(f'w{k}' for k in range(n % len(some))) or 0}_{h * (n // len(some))}" for n in range(len(files)))
        graph = f"xstack=inputs={len(files)}:layout={place}:fill=black" + (f",scale='min(iw,{options['size']})':-2:flags=lanczos" if "size" in options else "")
        subprocess.run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", graph, "-frames:v", "1", str(out / f"{kind}-{'-'.join(some)}.png")], check=True)
    shutil.rmtree(folder)
    print(f"{len(list(out.glob(kind + '*.png')))} pictures in {out}, {time.time() - begin:.0f} s")


if __name__ == "__main__":
    main()
