# A rigged, clothed woman and man from MakeHuman's CC0 data. Standard library only.
#
# Put these five files into a folder of their own, then: python3 -I make_human.py <folder> <output folder>
#   https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/...
#     3dobjs/base.obj   rigs/default.mhskel   rigs/default_weights.mhw
#     targets/macrodetails/caucasian-female-young.target   targets/macrodetails/caucasian-male-young.target
#
# Decimetres become centimetres, feet at y = 0, face along +Z. Joints are averages of helper vertices, so they are taken
# after the body shape was applied. Known flaws: ragged neckline, small holes at the shoulders (DESIGN 8).
import json, struct, sys, math
src, out = sys.argv[1], sys.argv[2]
V, VT, F, T, group = [], [], [], [], None
for line in open(src + '/base.obj'):
    p = line.split()
    if not p: continue
    if p[0] == 'v': V.append([float(a) for a in p[1:4]])
    elif p[0] == 'vt': VT.append([float(p[1]), 1 - float(p[2])])
    elif p[0] == 'g': group = p[1]
    elif p[0] == 'f' and group in ('body', 'helper-tights'): (F if group == 'body' else T).append([tuple(int(i) - 1 for i in c.split('/')[:2]) for c in p[1:]])
rig = json.load(open(src + '/default.mhskel')); W = json.load(open(src + '/default_weights.mhw'))['weights']
def build(name, targets):
    P = [v[:] for v in V]
    for t in targets:
        for l in open(f'{src}/{t}.target'):
            if l.strip() and l[0] != '#':
                i, x, y, z = l.split(); i = int(i)
                P[i][0] += float(x); P[i][1] += float(y); P[i][2] += float(z)
    P = [[c * 10 for c in v] for v in P]                       # decimetres -> centimetres
    ground = min(P[i][1] for f in F for i, _ in f)
    for v in P: v[1] -= ground
    J = {k: [sum(P[i][a] for i in ids) / len(ids) for a in range(3)] for k, ids in rig['joints'].items()}  # joints follow the shape
    order, bones = [], rig['bones']
    def visit(b):
        if b in order: return
        if bones[b]['parent']: visit(bones[b]['parent'])
        order.append(b)
    for b in bones: visit(b)
    index = {b: i for i, b in enumerate(order)}
    head = [J[bones[b]['head']] for b in order]; tail = [J[bones[b]['tail']] for b in order]
    per = [[] for _ in P]
    for b, ws in W.items():
        for i, w in ws: per[i].append((w, index[b]))
    # clothing: the garment layer over trunk and upper arms, a little off the skin; the skin under it goes away
    main = lambda i: order[max(per[i])[1]] if per[i] else ''
    worn = lambda i: main(i).startswith(('spine', 'breast', 'clavicle', 'shoulder', 'pelvis', 'root', 'upperarm01'))
    top = [f for f in T if all(worn(i) for i, _ in f)]
    hidden = lambda f: all(main(i).startswith(('spine', 'breast', 'pelvis', 'root')) for i, _ in f)
    skin = [f for f in F if not hidden(f) and not all(main(i).startswith(('upperleg', 'lowerleg', 'foot', 'toe')) for i, _ in f)]
    key, pos, uv, jo, we, idx = {}, [], [], [], [], []
    first = 0
    for f in skin + top:
        if f is top[0]: first = len(idx)
        c = []
        for vi, ti in f:
            k = (vi, ti)
            if k not in key:
                key[k] = len(pos); pos.append(P[vi]); uv.append(VT[ti])
                best = sorted(per[vi], reverse=True)[:4] or [(1, 0)]; s = sum(w for w, _ in best) or 1
                jo.append([j for _, j in best] + [0] * (4 - len(best))); we.append([w / s for w, _ in best] + [0] * (4 - len(best)))
            c.append(key[k])
        idx += [c[0], c[1], c[2]] + ([c[0], c[2], c[3]] if len(c) > 3 else [])
    N = [[0, 0, 0] for _ in P]
    for f in skin + top:
        a, b, c = (P[f[i][0]] for i in (0, 1, 2)); u = [b[i] - a[i] for i in range(3)]; v = [c[i] - a[i] for i in range(3)]
        n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]]
        for vi, _ in f:
            for i in range(3): N[vi][i] += n[i]
    nor = [None] * len(pos)
    for (vi, _), k in key.items(): l = math.hypot(*N[vi]) or 1; nor[k] = [x / l for x in N[vi]]
    cloth = {i for f in top for i, _ in f}
    for (vi, _), k in key.items():
        if vi in cloth: pos[k] = [a + b * 0.35 for a, b in zip(pos[k], nor[k])]
    blob, views, acc = b'', [], []
    def put(data, fmt, ctype, atype, target=None, mm=False):
        nonlocal blob
        flat = [x for r in data for x in (r if isinstance(r, (list, tuple)) else (r,))]
        raw = struct.pack('<%d%s' % (len(flat), fmt), *flat); blob += b'\0' * (-len(blob) % 4)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(raw), **({'target': target} if target else {})}); blob += raw
        a = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': len(data), 'type': atype}
        if mm: a['min'] = [min(r[i] for r in data) for i in range(3)]; a['max'] = [max(r[i] for r in data) for i in range(3)]
        acc.append(a); return len(acc) - 1
    attrs = {'POSITION': put(pos, 'f', 5126, 'VEC3', 34962, True), 'NORMAL': put(nor, 'f', 5126, 'VEC3', 34962), 'TEXCOORD_0': put(uv, 'f', 5126, 'VEC2', 34962), 'JOINTS_0': put(jo, 'B', 5121, 'VEC4', 34962), 'WEIGHTS_0': put(we, 'f', 5126, 'VEC4', 34962)}
    ix = put(idx[:first], 'I', 5125, 'SCALAR', 34963); ix2 = put(idx[first:], 'I', 5125, 'SCALAR', 34963)
    ibm = put([[1,0,0,0, 0,1,0,0, 0,0,1,0, -h[0],-h[1],-h[2],1] for h in head], 'f', 5126, 'MAT4')
    nodes = []
    for i, b in enumerate(order):
        p = bones[b]['parent']; o = head[index[p]] if p else [0, 0, 0]
        n = {'name': b.replace('.', '_'), 'translation': [head[i][k] - o[k] for k in range(3)], 'extras': {'tail': [round(tail[i][k] - head[i][k], 4) for k in range(3)]}}
        kids = [index[c] for c in order if bones[c]['parent'] == b]
        if kids: n['children'] = kids
        nodes.append(n)
    nodes.append({'name': name, 'mesh': 0, 'skin': 0})
    roots = [index[b] for b in order if not bones[b]['parent']]
    g = {'asset': {'version': '2.0', 'generator': 'make_human', 'copyright': 'MakeHuman base mesh, CC0'}, 'scene': 0, 'scenes': [{'nodes': roots + [len(order)]}], 'nodes': nodes, 'materials': [{'name': 'skin', 'pbrMetallicRoughness': {'baseColorFactor': [.4, .38, .36, 1], 'metallicFactor': 0, 'roughnessFactor': .75}}, {'name': 'top', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorFactor': [.05, .055, .065, 1], 'metallicFactor': 0, 'roughnessFactor': .9}}], 'meshes': [{'primitives': [{'attributes': attrs, 'indices': ix, 'material': 0}, {'attributes': attrs, 'indices': ix2, 'material': 1}]}], 'skins': [{'joints': list(range(len(order))), 'inverseBindMatrices': ibm}], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); blob += b'\0' * (-len(blob) % 4)
    open(f'{out}/{name}.glb', 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
    r = lambda v: [round(x, 1) for x in v]
    H = index['head']; hv = [P[i] for i in {i for f in F for i, _ in f} if any(j == H and w > .5 for w, j in per[i])]
    print(name, 'verts', len(pos), 'tris', len(idx) // 3, 'height', round(max(p[1] for p in pos), 1), 'bones', len(order), 'max influences', max(len(x) for x in per))
    print('  skull box', r([min(v[a] for v in hv) for a in range(3)]), r([max(v[a] for v in hv) for a in range(3)]), 'head joint', r(head[H]), 'neck01', r(head[index['neck01']]))
    for b in ('upperarm01.L', 'lowerarm01.L', 'wrist.L', 'finger3-1.L', 'finger3-3.L'): print('  ', b, r(head[index[b]]), 'tail', r(tail[index[b]]))
build('woman', ['caucasian-female-young']); build('man', ['caucasian-male-young'])
