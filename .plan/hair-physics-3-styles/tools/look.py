"""Everything there is to see and to measure about a style, in one go.

    python3 .plan/hair-physics-3-styles/tools/look.py <new folder> <style>[,<style>] [--other] [--only sheet,strip,check,time]

Per style: <style>-sheet.png (ten views at rest), <style>-strip.png (a head turn, then its own gesture), then what the checks find,
triangles, strands and the time of a rebuild. On the style's default body, or with --other on the other one. From the repository root.
"""
import json, pathlib, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor

HERE = pathlib.Path(__file__).parent
args = [a for a in sys.argv[1:] if not a.startswith("--")]
other = "--other" in sys.argv
only = args.pop().split(",") if "--only" in sys.argv else ["sheet", "strip", "check", "time"]
out, styles = pathlib.Path(args[0]), args[1].split(",")
out.mkdir(parents=True, exist_ok=True)
code = lambda path: "\n".join(line for line in path.read_text().splitlines() if not line.startswith("//"))
SHEET, STRIP, MEASURE = code(HERE / "sheet.js"), code(HERE / "strip.js"), code(HERE / "measure.js")


def shot(page, evaluate, picture=None, size=None, timeout=600000):
    command = ["node", ".plan/hair-cards/tools/shot.mjs", f"hair.html?ui=0&spin=0&mode=textured&hand=none&motion=still&{page}"]
    if picture:
        command += [str(picture), "--size", size]
    done = subprocess.run([*command, "--timeout", str(timeout), "--eval", evaluate], capture_output=True, text=True, stdin=subprocess.DEVNULL)
    text = "\n".join(line for line in done.stdout.splitlines() if not line.startswith("saved "))
    return text if not done.returncode else f"FAILED {page}: {done.stdout[-1500:]}{done.stderr[-1500:]}"


ABOUT = """import("/src/hair/styles.js").then(({ STYLES, presetConfig, resolveStyle }) => JSON.stringify(Object.fromEntries(Object.keys(STYLES).map((name) =>
    [name, { wearer: presetConfig(name).wearer ?? "woman", gesture: presetConfig(name).gesture, length: Math.max(...resolveStyle({ style: name }).layers.map((l) => (l.path === "fall" || l.path === "tail" ? l.length : 0))) }]))))"""
GESTURES = ["stroke", "comb", "rake", "tail", "tuck"]
about = json.loads(shot("", ABOUT).strip().splitlines()[-1])
for style in styles:
    if style not in about:
        sys.exit(f'no style "{style}"; there are {", ".join(about)}')


def body_of(style):
    wearer = about[style]["wearer"]
    return {"woman": "man", "man": "woman"}[wearer] if other else wearer


def check(page, *parts, take=None):
    """`parts` as in __hair.check(), each with the style it is limited to, or None; `take` picks gestures and hands."""
    calls = ", ".join(f"[{json.dumps(part)}, {json.dumps(style)}]" for part, style in parts)
    return shot(page, f"(async () => {{ const all = []; for (const [part, style] of [{calls}]) all.push(...(await __hair.check(part, style ?? undefined, undefined, {json.dumps(take or {})}))); return all.length ? 'FAIL:\\n  ' + all.join('\\n  ') : 'pass' }})()")


def job(work):
    """One page of its own per job, so that they can run at the same time."""
    style, part = work
    if part == "grow":  # these go through every style anyway: once per body
        return work, check(f"body={style}", ("guides", None), ("parameters", None), ("cards", None))
    body = body_of(style)
    page = f"body={body}&style={style}"
    name = lambda what: out / f"{style}-{what}{'-' + body if other else ''}.png"
    if part == "sheet":
        return work, shot(page, f"window.__opt={json.dumps({'style': style})};{SHEET}", name("sheet"), "1600x800")
    if part == "strip":
        return work, shot(page, f"window.__opt={json.dumps({'style': style})};{STRIP}", name("strip"), "2100x1540")
    if part.split()[0] in GESTURES:
        gesture, hand = part.split()
        return work, check(page, ("character", style), take={"gestures": [gesture], "hands": [1 if hand == "left" else -1]})
    return work, check(page, (part, style))


work = []
if "check" in only:  # the slowest first, so that the last one does not run alone
    work += [(s, "physics") for s in styles if about[s]["length"] > 2.5] + [(s, f"{gesture} {hand}") for s in styles for gesture in GESTURES for hand in ("left", "right")]
work += [(s, part) for part in ("strip", "sheet") if part in only for s in styles]
if "check" in only:
    work += [(body, "grow") for body in sorted({body_of(s) for s in styles})]
passed = {}
took = {}


def timed(work):
    start = time.time()
    result = job(work)
    took[work] = time.time() - start
    return result


with ThreadPoolExecutor(9) as pool:
    for (style, part), text in pool.map(timed, work):
        if text.strip() == "pass":
            passed.setdefault(style, []).append(part)
        elif part != "strip" or "FAILED" in text:
            print(f"{style} {part}: {text}", flush=True)
for style, parts in passed.items():
    print(f"{style} passes: {', '.join(parts)}")
if took:
    longest = max(took, key=took.get)
    print(f"{len(took)} pages, {sum(took.values()):.0f} s of work, the longest {' '.join(longest)} with {took[longest]:.0f} s")
if "time" in only:  # alone, or it measures the other pages
    for body in ("woman", "man"):
        there = [s for s in styles if body_of(s) == body]
        if there:
            print(body, shot(f"body={body}", f"window.__opt={json.dumps({'styles': there})};{MEASURE}").strip())
print("pictures in", out)
