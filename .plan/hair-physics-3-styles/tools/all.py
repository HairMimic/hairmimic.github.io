"""Everything check() does, for every style on its default body, and how it moves on the bust.

    python3 .plan/hair-physics-3-styles/tools/all.py [speed]        (from the repository root; about 2 minutes)

The parts that do not depend on a style run once per body. At the end stands the worst value of every rule, and where it was. With `speed` only that part runs, page after page: nothing else may keep the
machine busy then.
"""
import json, subprocess, sys, time, pathlib, re

FARM = ["node", str(pathlib.Path(__file__).parent / "farm.mjs"), "8"]
PAGE = "hair.html?ui=0&spin=0&mode=textured&hand=none&motion=still&"
begin = time.time()


def farm(jobs):
    done = subprocess.run(FARM, input=json.dumps(jobs), capture_output=True, text=True)
    results = [json.loads(line) for line in done.stdout.splitlines()]
    if len(results) < len(jobs):
        sys.exit(f"farm.mjs stopped early: {done.stderr[-2000:]}")
    return results


WEARERS = 'import("/src/hair/styles.js").then(({ STYLES, presetConfig, resolveStyle }) => Object.keys(STYLES).map((s) => [s, presetConfig(s).wearer, resolveStyle({ style: s }).layers.some((l) => ["fall", "tail"].includes(l.path) && l.length > 2.5)]))'
styles = farm([{"id": "styles", "page": PAGE, "eval": WEARERS}])[0]["value"]
check = lambda part, style=None, take=None: f"(async () => {{ const seen = []; const failures = await __hair.check({json.dumps(part)}, {json.dumps(style) if style else 'undefined'}, seen, {json.dumps(take or {})}); return {{ failures, seen }} }})()"
jobs = []
if "speed" in sys.argv:
    for style, body, moves in styles:
        said = "(async () => { const said = [], log = console.log; console.log = (...a) => said.push(a.join(' ')); const failures = await %s; console.log = log; return failures.length ? failures : said })()" % f"__hair.check('speed', {json.dumps(style)})"
        jobs.append({"id": f"{body} speed {style}", "page": PAGE + f"body={body}&style={style}", "eval": said, "alone": True})
else:
    source = pathlib.Path("src/hair/check.js").read_text()
    parts = re.findall(r"^\t(?:async )?([a-z]+)\(.*\{$", source[source.index("\nconst parts") : source.index("\nexport async function check")], re.M)
    once = [p for p in parts if p not in ("physics", "character", "speed")]
    for body in ("woman", "man", "bust"):
        jobs += [{"id": f"{body} {part}", "page": PAGE + f"body={body}", "eval": check(part)} for part in once]
    for style, body, moves in styles:
        page = PAGE + f"body={body}&style={style}"
        if moves:
            jobs += [{"id": f"{b} physics {style}", "page": PAGE + f"body={b}&style={style}", "eval": check("physics", style)} for b in (body, "bust")]
        jobs += [{"id": f"{body} {gesture} {style}", "page": page, "eval": check("character", style, {"gestures": [gesture]})} for gesture in ("stroke", "comb", "rake", "tail", "tuck")]
bad = 0
worst = {}
for r in farm(jobs):
    value = r.get("value")
    if "speed" in sys.argv and value and not any("at most" in line for line in value):
        print(r["id"].split()[0], "; ".join(value))
        continue
    if "error" in r or (value["failures"] if isinstance(value, dict) else value):
        bad += 1
        print(f"{r['id']} FAILS: {r.get('error') or value}")
    for m in value["seen"] if isinstance(value, dict) else []:
        rule, _, where = m["what"].partition(", ")
        if (rule, m["most"]) not in worst or abs(m["value"]) > abs(worst[rule, m["most"]][0]):
            worst[rule, m["most"]] = (m["value"], m["style"], where)
for (rule, most), (value, style, where) in sorted(worst.items()):
    print(f"  {rule}: {value:.3f} of {most} ({style}{', ' + where if where else ''})")
print(f"{len(styles)} styles, {len(jobs)} checks, {bad} failed, {time.time() - begin:.0f} s")
