#!/usr/bin/env python3
"""Makes public/model/woman.glb and man.glb, the upper bodies of hair.html. Standard library only.

    python3 -I scripts/make_bodies.py <folder for the sources> public/model

Sources: base mesh, default rig with weights and two adult body shapes of MakeHuman, all released as CC0 1.0 (stated at the top of
each file and in LICENSE.ASSETS.md of the repository). Missing files are downloaded from the commit below; a file that differs
from the one this was written for is refused.

What comes out, per body: centimetres, the ground at y = 0, face along +Z, 59 bones that have no rotation at rest. Every bone
keeps its direction and length in extras.tail. One skinned mesh with two materials:

    skin    head, neck and arms, and the 4 cm of them that lie under an edge of the clothing. Skin farther below does not exist.
    top     a T-shirt, made from MakeHuman's garment layer, closed at the hips, with edges that fold in to the skin

The first extras.bare triangles of each part are its outer surface; behind them come covered skin and the folds of the edges.
"""
import hashlib
import json
import math
import pathlib
import struct
import sys
import urllib.request
from collections import defaultdict

URL = "https://raw.githubusercontent.com/makehumancommunity/makehuman/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/"
SOURCES = {
    "3dobjs/base.obj": "8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c",
    "rigs/default.mhskel": "99f179bce0aa850b45d4191a1d0d234c5851f881c057439470ded3bddf729a24",
    "rigs/default_weights.mhw": "0f3641d651ae3d00ad6b4ccee43142edb109d3bd909d27d9e4139ef1beed8625",
    "targets/macrodetails/caucasian-female-young.target": "118379f6e8ba9266247fdb8788a20e1df40a239f97ced0b9905bcbcc74f6e820",
    "targets/macrodetails/caucasian-male-young.target": "70e228ba7164737dae664454394536fc5935fa48d333c1a97d77e2dc6eacc5f5",
}

# The T-shirt, in cm. The neckline is where a sphere cuts it: its centre seen from the joint `neck01`, and its radius. Sleeves end
# `sleeve` from the shoulder joint, the shirt ends `hip` above the ground.
BODIES = {
    "woman": {"shape": "caucasian-female-young", "neck": (0, 3.5, 4.6), "radius": 10.4, "sleeve": 13, "hip": 84},
    "man": {"shape": "caucasian-male-young", "neck": (0, 4.5, 4.2), "radius": 11, "sleeve": 16, "hip": 94},
}
BACK = 1.3  # squeezes the sphere behind the neck, or the neckline would run down to a V there
UNDER = 4  # of skin that is kept under every edge
EASE = 5  # from an edge over which the shirt comes down to the skin
OFF = {"neck": 0.3, "sleeve": 0.45}  # between skin and shirt at the edge
FINE = 1.2  # longest side of a triangle near an edge

# Bones that stay: hips, waist (spine03), chest (spine02), neck, head, arms and hands. All others hand their weights to the nearest
# of these above them, except the upper spine, which would only take one of the four places a vertex has for bones.
KEEP = ["root", "spine03", "spine02", "neck01", "neck02", "neck03", "head"]
for side in "LR":
    KEEP += [f"{bone}.{side}" for bone in ("clavicle", "shoulder01", "upperarm01", "upperarm02", "lowerarm01", "lowerarm02", "wrist")]
    KEEP += [f"metacarpal{i}.{side}" for i in range(1, 5)] + [f"finger{f}-{j}.{side}" for f in range(1, 6) for j in range(1, 4)]


# ---- small vector maths ----

add = lambda a, b: [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
sub = lambda a, b: [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
mul = lambda a, s: [a[0] * s, a[1] * s, a[2] * s]
dot = lambda a, b: a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
cross = lambda a, b: [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
length = lambda a: math.sqrt(dot(a, a))
unit = lambda a: mul(a, 1 / (length(a) or 1))
mix = lambda a, b, t: [x + (y - x) * t for x, y in zip(a, b)]


def smoothstep(x, a, b):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def mix_weights(a, b, t):
    return {k: a.get(k, 0) * (1 - t) + b.get(k, 0) * t for k in a.keys() | b.keys()}


# ---- surfaces ----


class Mesh:
    """Triangles whose vertices have a place, a normal and weights per bone. Cutting and refining blend all three."""

    def __init__(self, faces, places, weights):
        self.place, self.normal, self.weight, self.triangles = [], [], [], []
        number = {}
        for face in faces:
            for v in face:
                if v not in number:
                    number[v] = len(number)
                    self.vertex(places[v], [0, 0, 0], weights[v])
            ids = [number[v] for v in face]
            self.triangles += [(ids[0], ids[i], ids[i + 1]) for i in range(1, len(ids) - 1)]
        for a, b, c in self.triangles:
            n = cross(sub(self.place[b], self.place[a]), sub(self.place[c], self.place[a]))
            for v in (a, b, c):
                self.normal[v] = add(self.normal[v], n)
        self.normal = [unit(n) for n in self.normal]

    def vertex(self, place, normal, weight):
        self.place.append(place)
        self.normal.append(normal)
        self.weight.append(weight)
        return len(self.place) - 1

    def between(self, a, b, t):
        return self.vertex(mix(self.place[a], self.place[b], t), unit(mix(self.normal[a], self.normal[b], t)), mix_weights(self.weight[a], self.weight[b], t))

    def refine(self, near):
        """Halves every side that is longer than FINE where near(place) says so, until none is left."""
        while True:
            middle = {}

            def half(a, b):
                key = (min(a, b), max(a, b))
                if key not in middle:
                    p, q = self.place[a], self.place[b]
                    long = length(sub(p, q)) > FINE and near(mix(p, q, 0.5))
                    middle[key] = self.between(a, b, 0.5) if long else None
                return middle[key]

            result = []
            for a, b, c in self.triangles:
                # The corners with the new points between them, as one ring
                ring = [v for pair in ((a, half(a, b)), (b, half(b, c)), (c, half(c, a))) for v in pair if v is not None]
                if len(ring) == 6:
                    result += [(ring[0], ring[1], ring[5]), (ring[1], ring[2], ring[3]), (ring[3], ring[4], ring[5]), (ring[1], ring[3], ring[5])]
                elif len(ring) == 3:
                    result.append((a, b, c))
                else:
                    start = next(i for i, v in enumerate(ring) if v not in (a, b, c))  # from a new point, so that nothing gets flat
                    ring = ring[start:] + ring[:start]
                    result += [(ring[0], ring[i], ring[i + 1]) for i in range(1, len(ring) - 1)]
            self.triangles = result
            if not any(v is not None for v in middle.values()):
                return

    def cut(self, side):
        """Keeps what has side(vertex number) <= 0 and splits the triangles in between. Returns the new edges, seen as the kept triangle does."""
        value = [side(i) for i in range(len(self.place))]
        new, kept, rim = {}, [], []

        def crossing(a, b):
            key = (min(a, b), max(a, b))
            if key not in new:
                new[key] = self.between(key[0], key[1], value[key[0]] / (value[key[0]] - value[key[1]]))
            return new[key]

        for t in self.triangles:
            inside = [value[v] <= 0 for v in t]
            if all(inside):
                kept.append(t)
            if all(inside) or not any(inside):
                continue
            ring, edge = [], []
            for i in range(3):
                a, b = t[i], t[(i + 1) % 3]
                if inside[i]:
                    ring.append(a)
                if inside[i] != inside[(i + 1) % 3]:
                    ring.append(crossing(a, b))
                    edge.append(ring[-1])
            i = ring.index(edge[0])
            rim.append((edge[0], edge[1]) if ring[(i + 1) % len(ring)] == edge[1] else (edge[1], edge[0]))
            kept += [(ring[0], ring[i], ring[i + 1]) for i in range(1, len(ring) - 1)]
        self.triangles = kept
        return rim


class Nearest:
    """Finds the point of a surface nearest to a place: (place, normal, weights)."""

    CELL = 2.0

    def __init__(self, mesh):
        self.mesh = mesh
        self.cells = defaultdict(list)
        for t in mesh.triangles:
            corners = [mesh.place[v] for v in t]
            span = [range(math.floor(min(p[c] for p in corners) / self.CELL), math.floor(max(p[c] for p in corners) / self.CELL) + 1) for c in range(3)]
            for i in span[0]:
                for j in span[1]:
                    for k in span[2]:
                        self.cells[i, j, k].append(t)

    def __call__(self, p):
        i, j, k = (math.floor(c / self.CELL) for c in p)
        best = (math.inf, None, None)
        for reach in range(1, 6):
            around = range(-reach, reach + 1)
            for t in {t for a in around for b in around for c in around for t in self.cells.get((i + a, j + b, k + c), ())}:
                share = closest_on_triangle(p, *(self.mesh.place[v] for v in t))
                q = [sum(s * self.mesh.place[v][c] for s, v in zip(share, t)) for c in range(3)]
                d = length(sub(p, q))
                if d < best[0]:
                    best = (d, t, share)
            if best[0] <= reach * self.CELL:
                break
        _, t, share = best
        weight = defaultdict(float)
        for s, v in zip(share, t):
            for bone, w in self.mesh.weight[v].items():
                weight[bone] += s * w
        blend = lambda values: [sum(s * values[v][c] for s, v in zip(share, t)) for c in range(3)]
        return blend(self.mesh.place), unit(blend(self.mesh.normal)), dict(weight)


def closest_on_triangle(p, a, b, c):
    """Shares of the three corners in the nearest point (Ericson, Real-Time Collision Detection, 5.1.5)."""
    ab, ac, ap, bp, cp = sub(b, a), sub(c, a), sub(p, a), sub(p, b), sub(p, c)
    d1, d2, d3, d4, d5, d6 = dot(ab, ap), dot(ac, ap), dot(ab, bp), dot(ac, bp), dot(ab, cp), dot(ac, cp)
    if d1 <= 0 and d2 <= 0:
        return 1, 0, 0
    if d3 >= 0 and d4 <= d3:
        return 0, 1, 0
    if d6 >= 0 and d5 <= d6:
        return 0, 0, 1
    va, vb, vc = d3 * d6 - d5 * d4, d5 * d2 - d1 * d6, d1 * d4 - d3 * d2
    if vc <= 0 <= d1 and d3 <= 0:
        t = d1 / (d1 - d3)
        return 1 - t, t, 0
    if vb <= 0 <= d2 and d6 <= 0:
        t = d2 / (d2 - d6)
        return 1 - t, 0, t
    if va <= 0 and d4 >= d3 and d5 >= d6:
        t = (d4 - d3) / (d4 - d3 + d5 - d6)
        return 0, 1 - t, t
    whole = va + vb + vc
    return va / whole, vb / whole, vc / whole


# ---- sources ----


def fetch(folder):
    folder.mkdir(parents=True, exist_ok=True)
    for path, wanted in SOURCES.items():
        file = folder / pathlib.Path(path).name
        if not file.exists():
            print("downloading", URL + path)
            with urllib.request.urlopen(URL + path, timeout=60) as answer:
                file.write_bytes(answer.read())
        if hashlib.sha256(file.read_bytes()).hexdigest() != wanted:
            sys.exit(f"{file} is not the file this script was written for. Delete it to download it again.")


def read_obj(file):
    places, groups, group = [], defaultdict(list), None
    for line in file.read_text().splitlines():
        kind, *words = line.split() or [""]
        if kind == "v":
            places.append([float(w) for w in words[:3]])
        elif kind == "g":
            group = groups[words[0]]
        elif kind == "f":
            group.append([int(w.split("/")[0]) - 1 for w in words])
    return places, groups


def read_weights(file, bones, count):
    """Per vertex a dict from the number of a bone in KEEP to its weight."""
    weights = [defaultdict(float) for _ in range(count)]
    for bone, entries in json.loads(file.read_text())["weights"].items():
        while bone not in KEEP:
            bone = bones[bone]["parent"]
        for vertex, weight in entries:
            weights[vertex][KEEP.index(bone)] += weight
    return [dict(w) or {KEEP.index("root"): 1.0} for w in weights]


def free_collar(places, weights, head):
    """MakeHuman's upper arm pulls on skin as far in as the neckline, and a lifted arm would crumple it. There the shoulder takes over."""
    for s in "LR":
        x, y, _ = head[f"upperarm01.{s}"]
        arm, shoulder = KEEP.index(f"upperarm01.{s}"), KEEP.index(f"shoulder01.{s}")
        for p, w in zip(places, weights):
            if arm in w and p[0] * x > 0:
                share = w[arm] * smoothstep(abs(x) - abs(p[0]), 0, 6) * smoothstep(p[1], y - 8, y)
                w[arm] -= share
                w[shoulder] = w.get(shoulder, 0) + share


def smooth_shoulders(places, weights, faces, head, rounds, free=lambda v: 1):
    """
    Averages the weights of neighbours around the shoulder joints, so that a lifted arm makes one soft fold instead of creases.
    `free` says how much of that a vertex takes part in, 0 to 1.
    """
    neighbours = defaultdict(set)
    for face in faces:
        for a, b in zip(face, [*face[1:], face[0]]):
            neighbours[a].add(b)
            neighbours[b].add(a)
    joint = head["upperarm01.L"]
    share = {}
    for v in neighbours:
        away = length(sub([abs(places[v][0]), *places[v][1:]], joint))
        if away < 14:
            share[v] = 0.5 * (1 - smoothstep(away, 7, 14)) * free(v)
    for _ in range(rounds):
        now = {}
        for v, s in share.items():
            around = defaultdict(float)
            for n in neighbours[v]:
                for b, w in weights[n].items():
                    around[b] += w / len(neighbours[v])
            now[v] = mix_weights(weights[v], around, s)
        for v, w in now.items():
            weights[v] = w


def four(weight):
    """The four strongest bones. Taking off what the fifth has lets a bone fade out instead of dropping out between two vertices."""
    ranked = sorted(((w, b) for b, w in weight.items()), reverse=True)
    least = ranked[4][0] if len(ranked) > 4 else 0
    rest = [(w - least, b) for w, b in ranked[:4] if w > least] or ranked[:1]
    whole = sum(w for w, _ in rest)
    return {b: w / whole for w, b in rest}


# ---- one body ----


def build(name, folder, out):
    look = BODIES[name]
    places, groups = read_obj(folder / "base.obj")
    rig = json.loads((folder / "default.mhskel").read_text())
    for line in (folder / f"{look['shape']}.target").read_text().splitlines():
        if line.strip() and line[0] != "#":
            v, *change = line.split()
            places[int(v)] = add(places[int(v)], [float(c) for c in change])
    ground = min(places[v][1] for face in groups["body"] for v in face)
    places = [[x * 10, (y - ground) * 10, z * 10] for x, y, z in places]  # decimetres to centimetres
    joint = {k: mul([sum(places[v][c] for v in ids) for c in range(3)], 1 / len(ids)) for k, ids in rig["joints"].items()}
    head = {b: joint[rig["bones"][b]["head"]] for b in KEEP}
    tail = {b: joint[rig["bones"][b]["tail"]] for b in KEEP}
    weights = read_weights(folder / "default_weights.mhw", rig["bones"], len(places))
    for face in groups["helper-l-eye"] + groups["helper-r-eye"]:
        for v in face:
            weights[v] = {KEEP.index("head"): 1.0}
    free_collar(places, weights, head)
    smooth_shoulders(places, weights, groups["body"], head, 14)
    smooth_shoulders(places, weights, groups["helper-tights"], head, 3)
    weights = [four(w) for w in weights]

    skin = Mesh(groups["body"] + groups["helper-l-eye"] + groups["helper-r-eye"], places, weights)
    top = Mesh(groups["helper-tights"], places, weights)

    # How far a place lies inside the shirt, seen from neckline and sleeves: negative = bare
    centre = add(head["neck01"], look["neck"])
    arms = {KEEP.index(f"{b}.{s}"): s for s in "LR" for b in ("upperarm01", "upperarm02", "lowerarm01", "lowerarm02", "wrist")}
    along = {s: (head[f"upperarm01.{s}"], unit(sub(head[f"lowerarm01.{s}"], head[f"upperarm01.{s}"]))) for s in "LR"}
    for b in KEEP:
        if b.startswith(("metacarpal", "finger")):
            arms[KEEP.index(b)] = b[-1]

    def neckline(p):
        x, y, z = sub(p, centre)
        if y > 0:
            return -math.inf  # head and upper neck
        return length([x, y, z * (BACK if z < 0 else 1)]) - look["radius"]

    def sleeve(p, weight):
        # Only what hangs on the arm: the plane through the sleeve also runs through the hips
        for s, (shoulder, direction) in along.items():
            if sum(w for b, w in weight.items() if arms.get(b) == s) > 0.5:
                return look["sleeve"] - dot(sub(p, shoulder), direction)
        return math.inf

    def covered(mesh, i):
        return min(neckline(mesh.place[i]), sleeve(mesh.place[i], mesh.weight[i]))

    def near_edge(p):
        reach = 2 * UNDER
        return abs(neckline(p)) < reach or any(abs(look["sleeve"] - dot(sub(p, a), d)) < reach and length(cross(sub(p, a), d)) < 9 for a, d in along.values())

    # Towards an edge the shirt comes down to the skin. Where there is skin below, both must follow the same bones: otherwise skin
    # comes through the shirt as soon as a shoulder is lifted.
    top.refine(near_edge)
    nearest = Nearest(skin)
    for i, p in enumerate(top.place):
        inside = covered(top, i)
        if inside > 2 * UNDER:
            continue
        place, normal, weight = nearest(p)
        off = OFF["neck"] if neckline(p) < sleeve(p, top.weight[i]) else OFF["sleeve"]
        share = 1 - smoothstep(inside, 0, EASE)
        top.weight[i] = mix_weights(top.weight[i], weight, 1 - smoothstep(inside, UNDER + 0.5, 2 * UNDER))
        top.place[i] = mix(p, add(place, mul(normal, off)), share)
        top.normal[i] = unit(mix(top.normal[i], normal, share))

    smooth_shoulders(top.place, top.weight, top.triangles, head, 16, lambda i: smoothstep(covered(top, i), 0.8, 3))  # where both kinds of weights meet

    hem = top.cut(lambda i: -covered(top, i))
    worst = max(abs(covered(top, v)) for edge in hem for v in edge)
    bottom = top.cut(lambda i: look["hip"] - top.place[i][1])
    skin.cut(lambda i: covered(skin, i) - UNDER)
    # Bare skin comes first in the file: colliders are made from the outer surface alone.
    skin.triangles.sort(key=lambda t: all(covered(skin, v) > 0 for v in t))
    skin.bare = sum(any(covered(skin, v) <= 0 for v in t) for t in skin.triangles)
    for i in {v for t in skin.triangles for v in t}:  # skin under cloth steps back, so that it never shows through
        skin.place[i] = add(skin.place[i], mul(skin.normal[i], -0.7 * smoothstep(covered(skin, i), 0.4, 2.5)))

    # The hips are closed with a lid. Every other edge folds in and ends just below the skin; a collider has no use for that part.
    rim = {v for edge in bottom for v in edge}
    middle = top.vertex(mul([sum(top.place[v][c] for v in rim) for c in range(3)], 1 / len(rim)), [0, -1, 0], {KEEP.index("root"): 1.0})
    down = {v: top.vertex(top.place[v], [0, -1, 0], top.weight[v]) for v in rim}
    top.triangles += [(middle, down[b], down[a]) for a, b in bottom]
    top.bare = len(top.triangles)
    for a, b in hem:
        off = OFF["neck"] if abs(neckline(top.place[a])) < 0.1 else OFF["sleeve"]
        inner = [add(top.place[v], mul(top.normal[v], -off - 0.15)) for v in (a, b)]
        out_of_cloth = unit(cross(sub(top.place[b], top.place[a]), sub(inner[0], top.place[a])))
        ring = [top.vertex(p, mul(out_of_cloth, -1), top.weight[v]) for p, v in ((top.place[a], a), (top.place[b], b), (inner[1], b), (inner[0], a))]
        top.triangles += [(ring[0], ring[2], ring[1]), (ring[0], ring[3], ring[2])]

    file = out / f"{name}.glb"
    file.write_bytes(glb(name, rig["bones"], head, tail, {"skin": skin, "top": top}))
    used = [m.place[v] for m in (skin, top) for t in m.triangles for v in t]
    size, lowest = file.stat().st_size / 1e6, min(p[1] for p in used)
    print(f"{name}: {size:.2f} MB, {len(set(map(tuple, used)))} places, {len(skin.triangles)} + {len(top.triangles)} triangles, {len(KEEP)} bones")
    print(f"  top of the head at {max(p[1] for p in used):.1f}, lowest at {lowest:.1f}, neck01 {[round(c, 1) for c in head['neck01']]}, head {[round(c, 1) for c in head['head']]}")
    print(f"  {len(hem)} pieces of edge, off the wanted curve by at most {worst:.3f} cm")
    if size > 1.5 or lowest < look["hip"] - 0.01 or worst > 0.1:
        sys.exit(f"{name} breaks a limit: 1.5 MB, nothing below the hips, edges within 0.1 cm of their curve")


# ---- file format ----


def glb(name, bones, head, tail, meshes):
    """A binary glTF with one skinned mesh and one material per part."""
    blob, views, accessors = bytearray(), [], []

    def put(rows, letter, component, kind, target=None, **more):
        flat = [x for row in rows for x in (row if isinstance(row, (list, tuple)) else (row,))]
        blob.extend(b"\0" * (-len(blob) % 4))
        data = struct.pack(f"<{len(flat)}{letter}", *flat)
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(data), **({"target": target} if target else {})})
        blob.extend(data)
        accessors.append({"bufferView": len(views) - 1, "componentType": component, "count": len(rows), "type": kind, **more})
        return len(accessors) - 1

    colours = {"skin": ([0.4, 0.38, 0.36, 1], 0.75), "top": ([0.05, 0.055, 0.065, 1], 0.9)}
    primitives, materials = [], []
    for part, mesh in meshes.items():
        number = {}
        for t in mesh.triangles:
            for v in t:
                number.setdefault(v, len(number))
        place = [mesh.place[v] for v in number]
        pulls = [four(mesh.weight[v]) for v in number]
        shares = []
        for pull in pulls:
            row = [round(w * 65535) for w in pull.values()]
            row[0] += 65535 - sum(row)
            shares.append(row + [0] * (4 - len(row)))
        primitives.append({
            "attributes": {
                "POSITION": put(place, "f", 5126, "VEC3", 34962, min=[min(p[c] for p in place) for c in range(3)], max=[max(p[c] for p in place) for c in range(3)]),
                "NORMAL": put([mesh.normal[v] for v in number], "f", 5126, "VEC3", 34962),
                "JOINTS_0": put([[*pull] + [0] * (4 - len(pull)) for pull in pulls], "B", 5121, "VEC4", 34962),
                "WEIGHTS_0": put(shares, "H", 5123, "VEC4", 34962, normalized=True),
            },
            "indices": put([number[v] for t in mesh.triangles for v in t], "H", 5123, "SCALAR", 34963),
            "material": len(materials),
            "extras": {"bare": mesh.bare},
        })
        colour, roughness = colours[part]
        materials.append({"name": part, "pbrMetallicRoughness": {"baseColorFactor": colour, "metallicFactor": 0, "roughnessFactor": roughness}})
    inverse = put([[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, *mul(head[b], -1), 1] for b in KEEP], "f", 5126, "MAT4")

    parent = {}
    for b in KEEP:
        up = bones[b]["parent"]
        while up and up not in KEEP:
            up = bones[up]["parent"]
        parent[b] = up
    nodes = []
    for b in KEEP:
        node = {
            "name": b.replace(".", "_"),
            "translation": sub(head[b], head[parent[b]]) if parent[b] else head[b],
            "extras": {"tail": [round(c, 4) for c in sub(tail[b], head[b])]},
        }
        children = [i for i, c in enumerate(KEEP) if parent[c] == b]
        if children:
            node["children"] = children
        nodes.append(node)
    nodes.append({"name": name, "mesh": 0, "skin": 0})
    description = {
        "asset": {"version": "2.0", "generator": "scripts/make_bodies.py", "copyright": "MakeHuman base mesh, rig and targets, CC0 1.0"},
        "scene": 0,
        "scenes": [{"nodes": [KEEP.index("root"), len(KEEP)]}],
        "nodes": nodes,
        "materials": materials,
        "meshes": [{"name": name, "primitives": primitives}],
        "skins": [{"joints": list(range(len(KEEP))), "inverseBindMatrices": inverse}],
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": len(blob)}],
    }
    text = json.dumps(description, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    blob.extend(b"\0" * (-len(blob) % 4))
    size = 12 + 8 + len(text) + 8 + len(blob)
    return struct.pack("<4sII", b"glTF", 2, size) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(blob), b"BIN\0") + bytes(blob)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    sources, target = map(pathlib.Path, sys.argv[1:])
    fetch(sources)
    target.mkdir(parents=True, exist_ok=True)
    for body in BODIES:
        build(body, sources, target)
