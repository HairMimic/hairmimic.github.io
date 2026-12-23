"""Exact replacements in one file, all or nothing: python3 edit.py <file> < pairs, where pairs are blocks "<<<<\\nold\\n====\\nnew\\n>>>>"."""
import pathlib, re, sys
path = pathlib.Path(sys.argv[1]); text = path.read_text()
pairs = re.findall(r"^<<<<\n(.*?)\n?^====\n(.*?)\n?^>>>>$", sys.stdin.read(), re.S | re.M)
for old, new in pairs:
    if text.count(old) != 1: sys.exit(f"{path}: found {text.count(old)} times, nothing written: {old[:120]!r}")
    text = text.replace(old, new)
path.write_text(text); print(f"{path}: {len(pairs)} replaced")
