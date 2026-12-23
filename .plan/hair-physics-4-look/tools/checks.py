"""Everything check() does for every style: on its figure with all gestures, and how it moves on the bust. The same checks as all.py of plan 3
with fewer page loads: all checks of a style share a page.

    python3 .plan/hair-physics-4-look/tools/checks.py [all | places | styles a,b | part cards]        (from the repository root)

all       everything (default). At the end stands the worst value of every rule, and where it was
styles    only these styles, on figure and bust
part      only this part of check(), on all three bodies
places    whether all guides of all styles on all bodies are where they were before this plan (hashes-before.txt beside $BEFORE)
"""
import json, os, pathlib, re, subprocess, sys, tempfile, time

HERE = pathlib.Path(__file__).resolve().parent
BEFORE = pathlib.Path(os.environ.get("BEFORE", "/private/tmp/claude-501/s/009098997269/scratchpad/before"))
FARM = ["node", ".plan/hair-physics-3-styles/tools/farm.mjs", "9"]
PAGE = "hair.html?ui=0&spin=0&mode=textured&hand=none&motion=still&"
WOMEN = "ponytail long-waves long-straight lob-bangs long-curls pixie low-bun braid wavy-bob".split()
MEN = "short-curly buzz crop side-part quiff slick-back curtains man-bun afro-fade".split()
UNMOVED = ["buzz", "man-bun"]  # too short, or tied: nothing of it is simulated
begin = time.time()


def farm(jobs):
    done = subprocess.run(FARM, input=json.dumps(jobs), capture_output=True, text=True)
    results = [json.loads(line) for line in done.stdout.splitlines()]
    if len(results) < len(jobs):
        sys.exit(f"farm.mjs stopped early: {done.stderr[-2000:]}")
    return results


def places():
    new = pathlib.Path(tempfile.mkdtemp()) / "hashes.txt"
    subprocess.run([sys.executable, ".plan/hair-physics-3-styles/tools/hashes.py", str(new)], check=True, capture_output=True)
    read = lambda file: {tuple(line.split()[:2]): line.split() for line in file.read_text().splitlines()}
    old, now = read(BEFORE.parent / "hashes-before.txt"), read(new)
    moved = [" ".join(key) for key, line in now.items() if key not in old or old[key][2:3] + old[key][4:] != line[2:3] + line[4:]]
    print(f"{len(now)} heads of hair, " + (f"other guides than before: {', '.join(moved)}" if moved else "all guides where they were"))
    most = {}
    for (body, style), line in now.items():
        most.setdefault(style, []).append(f"{body} {line[3]}")
    if "-v" in sys.argv:
        print("\n".join(f"{style}: {', '.join(sums)}" for style, sums in most.items()))
    return bool(moved)


run = lambda calls: """(async () => { const seen = [], failures = []; for (const [part, style, take] of %s) failures.push(...(await __hair.check(part, style ?? undefined, seen, take ?? {})));
    return { failures, seen } })()""" % json.dumps(calls)


def checks(styles, once):
    """`once`: also the parts that do not depend on a style, once per body."""
    jobs = []
    # The longest first, so that no page is left over at the end
    for style in sorted(styles, key=lambda s: ("long" not in s, "lob" not in s, s in ("low-bun", "braid", "buzz", "man-bun"))):
        body = "man" if style in MEN else "woman"
        gestures = lambda *names: ["character", style, {"gestures": list(names)}]
        moves = style not in UNMOVED
        halves = [["stroke", "comb"], ["rake", "tail", "tuck"]] if "long" in style else [["stroke", "comb", "rake", "tail", "tuck"]]
        for n, half in enumerate(halves):
            jobs.append({"id": f"{style} on {body}, {' '.join(half)}", "page": PAGE + f"body={body}&style={style}", "eval": run([gestures(*half)] + [["physics", style, None]] * (moves and n == len(halves) - 1))})
        if moves:
            for hands in [[1], [-1]] if "long" in style else [[1, -1]]:
                jobs.append({"id": f"{style} on the bust, hands {hands}", "page": PAGE + f"body=bust&style={style}", "eval": run([["physics", style, {"hands": hands}]])})
    if once:
        source = pathlib.Path("src/hair/check.js").read_text()
        parts = re.findall(r"^\t(?:async )?([a-z]+)\(.*\{$", source[source.index("\nconst parts") : source.index("\nexport async function check")], re.M)
        slow = ["guides", "parameters", "cards"]
        for body in ("woman", "man", "bust"):
            for some in [[p] for p in slow] + [[p for p in parts if p not in ("physics", "character", "speed", *slow)]]:
                jobs.append({"id": f"{body}: {' '.join(some)}", "page": PAGE + f"body={body}", "eval": run([[p, None, None] for p in some])})
    return report(jobs, len(styles))


def report(jobs, styles):
    bad, worst = 0, {}
    for r in farm(jobs):
        value = r.get("value") or {"failures": [r.get("error")], "seen": []}
        if value["failures"]:
            bad += 1
            print(f"{r['id']} FAILS: " + "\n   ".join(map(str, value["failures"])))
        for m in value["seen"]:
            rule = re.sub(r" after a \w+.*| on the side of .*", "", m["what"].partition(", ")[0])
            if (rule, m["most"]) not in worst or abs(m["value"]) > abs(worst[rule, m["most"]][0]):
                worst[rule, m["most"]] = (m["value"], m["style"], m["what"])
        if "-v" in sys.argv:
            print(f"   {r['ms'] / 1000:.0f} s {r['id']}")
    for (rule, most), (value, style, what) in sorted(worst.items()):
        print(f"  {rule}: {value:.3f} of {most} ({style}, {what})" if what != rule else f"  {rule}: {value:.3f} of {most} ({style})")
    print(f"{styles} styles, {len(jobs)} pages, {bad} failed, {time.time() - begin:.0f} s")
    return bad


mode = next((a for a in sys.argv[1:] if a[0] != "-"), "all")
if mode == "places":
    sys.exit(places())
if mode == "part":
    sys.exit(bool(report([{"id": f"{body}: {sys.argv[2]}", "page": PAGE + f"body={body}", "eval": run([[sys.argv[2], None, None]])} for body in ("woman", "man", "bust")], 18)))
sys.exit(bool(checks(sys.argv[2].split(",") if mode == "styles" else WOMEN + MEN, mode == "all")))
