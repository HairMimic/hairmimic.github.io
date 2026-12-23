"""Puts pictures side by side: python3 tile.py <out.png> <columns> <file>... [--crop w:h:x:y] [--scale w:h]. All pictures must have the same size."""
import subprocess, sys
args = sys.argv[1:]
def option(name):
    if name not in args: return None
    i = args.index(name); value = args[i + 1]; del args[i : i + 2]; return value
crop, scale = option("--crop"), option("--scale")
out, columns, files = args[0], int(args[1]), args[2:]
each = ",".join(filter(None, [f"crop={crop}" if crop else "", f"scale={scale}" if scale else ""])) or "null"
parts = "".join(f"[{i}]{each}[p{i}];" for i in range(len(files)))
at = lambda n, letter: "+".join(f"{letter}{k}" for k in range(n)) or "0"
layout = "|".join(f"{at(i % columns, 'w')}_{at(i // columns, 'h')}" for i in range(len(files)))
graph = parts + "".join(f"[p{i}]" for i in range(len(files))) + (f"xstack=inputs={len(files)}:layout={layout}:fill=black" if len(files) > 1 else "null")
sys.exit(subprocess.run(["ffmpeg", "-v", "error", "-y", *sum([["-i", f] for f in files], []), "-filter_complex", graph, "-frames:v", "1", out]).returncode)
