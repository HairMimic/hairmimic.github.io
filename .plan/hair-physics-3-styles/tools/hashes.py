"""Hashes of all styles on all three bodies, compared with a file from before (hash.js):

    python3 .plan/hair-physics-3-styles/tools/hashes.py <new file> [file from before]
"""
import json, pathlib, subprocess, sys
HERE = pathlib.Path(__file__).parent
code = "\n".join(line for line in (HERE / "hash.js").read_text().splitlines() if not line.startswith("//"))
jobs = [{"id": body, "page": f"hair.html?body={body}&ui=0", "eval": code} for body in ("bust", "woman", "man")]
done = subprocess.run(["node", str(HERE / "farm.mjs"), "3"], input=json.dumps(jobs), capture_output=True, text=True, timeout=60)
lines = sorted(line for r in map(json.loads, done.stdout.splitlines()) for line in r.get("value", "ERROR " + r.get("error", "")).splitlines())
pathlib.Path(sys.argv[1]).write_text("\n".join(lines) + "\n")
if len(sys.argv) > 2:
    before = set(pathlib.Path(sys.argv[2]).read_text().splitlines())
    changed = {}
    for line in lines:
        if line not in before:
            body, style, *_ = line.split()
            changed.setdefault(style, []).append(body)
    print("\n".join(f"changed or new: {style} ({', '.join(bodies)})" for style, bodies in changed.items()) or "nothing changed")
