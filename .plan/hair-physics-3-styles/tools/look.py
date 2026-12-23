"""Everything there is to see and to measure about a style, in one go.

    python3 .plan/hair-physics-3-styles/tools/look.py <new folder> <style>[,<style>] [--other] [--only sheet,strip,check,time]

Per style: <style>-sheet.png (ten views at rest), <style>-strip.png (a head turn, then its own gesture), then what the checks find,
triangles, strands and the time of a rebuild. On the style's default body, or with --other on the other one. From the repository root.
Every page does one independent part of it, up to eight at the same time (farm.mjs); time is measured alone, at the end.
"""
import json, pathlib, subprocess, sys, time

HERE = pathlib.Path(__file__).parent
args = [a for a in sys.argv[1:] if not a.startswith("--")]
other = "--other" in sys.argv
only = args.pop().split(",") if "--only" in sys.argv else ["sheet", "strip", "check", "time"]
out, styles = pathlib.Path(args[0]), args[1].split(",")
code = lambda name: "\n".join(line for line in (HERE / name).read_text().splitlines() if not line.startswith("//"))
GESTURES = ["stroke", "comb", "rake", "tail", "tuck"]
PAGE = "hair.html?ui=0&spin=0&mode=textured&hand=none&motion=still&"


def farm(jobs, at_once=8):
    done = subprocess.run(["node", str(HERE / "farm.mjs"), str(at_once)], input=json.dumps(jobs), capture_output=True, text=True)
    results = {}
    for line in done.stdout.splitlines():
        r = json.loads(line)
        results[r["id"]] = r
    if len(results) < len(jobs):
        sys.exit(f"farm.mjs stopped early: {done.stderr[-2000:]}")
    return results


ABOUT = """import("/src/hair/styles.js").then(({ STYLES, presetConfig, resolveStyle }) => Object.fromEntries(Object.keys(STYLES).map((name) =>
    [name, { wearer: presetConfig(name).wearer, gesture: presetConfig(name).gesture, length: Math.max(...resolveStyle({ style: name }).layers.map((l) => (l.path === "fall" || l.path === "tail" ? l.length : 0))) }])))"""
begin = time.time()
first = farm([{"id": "about", "page": PAGE, "eval": ABOUT}])["about"]
about = first.get("value") or sys.exit(first["error"])
for style in styles:
    if style not in about:
        sys.exit(f'no style "{style}"; there are {", ".join(about)}')


def body_of(style):
    wearer = about[style]["wearer"]
    return {"woman": "man", "man": "woman"}[wearer] if other else wearer


def check(*parts, take=None):
    """`parts` as in __hair.check(), each with the style it is limited to, or None; `take` picks gestures and hands."""
    calls = ", ".join(f"[{json.dumps(part)}, {json.dumps(style)}]" for part, style in parts)
    return f"(async () => {{ const all = []; for (const [part, style] of [{calls}]) all.push(...(await __hair.check(part, style ?? undefined, undefined, {json.dumps(take or {})}))); return all }})()"


jobs = []
for style in styles:
    page = PAGE + f"body={body_of(style)}&style={style}"
    picture = lambda what: str(out / f"{style}-{what}{'-' + body_of(style) if other else ''}.png")
    options = f"window.__opt={json.dumps({'style': style})};"
    if "check" in only:
        jobs += [{"id": f"{style} {gesture}", "page": page, "eval": check(("character", style), take={"gestures": [gesture]})} for gesture in GESTURES]
        if about[style]["length"] > 2.5:
            jobs.append({"id": f"{style} physics", "page": page, "eval": check(("physics", style))})
    if "strip" in only:
        jobs.append({"id": f"{style} strip", "page": page, "eval": options + code("strip.js"), "out": picture("strip"), "size": "2100x1540"})
    if "sheet" in only:
        jobs.append({"id": f"{style} sheet", "page": page, "eval": options + code("sheet.js"), "out": picture("sheet"), "size": "1600x800"})
for body in ("woman", "man"):
    there = [s for s in styles if body_of(s) == body]
    if there and "check" in only:
        jobs.append({"id": f"{body} growth", "page": PAGE + f"body={body}", "eval": check(("guides", None), ("parameters", None), ("cards", None))})
    if there and "time" in only:
        jobs.append({"id": f"{body} time", "page": PAGE + f"body={body}", "eval": f"window.__opt={json.dumps({'styles': there})};" + code("measure.js"), "alone": True})
passed = {}
for name, r in farm(jobs).items():
    who, what = name.split()
    if "error" in r:
        print(f"{name}: ERROR {r['error']}")
    elif r["value"] == []:
        passed.setdefault(who, []).append(what)
    elif isinstance(r["value"], list):
        print(f"{name} FAILS:\n  " + "\n  ".join(r["value"]))
    else:
        print(f"{name}: {r['value'].strip()}")
for who, parts in passed.items():
    print(f"{who} passes: {', '.join(parts)}")
print(f"pictures in {out}, {time.time() - begin:.0f} s")
