"""Time of a frame with thin strands as src/hair draws them, beside cards alone, in turns on the same page at 1400 x 1000: at rest, while the shadow map is drawn
as well (hair moves), and while a hand is in the hair on top of that. Nothing else should run on the machine.

    python3 .plan/hair-physics-4-look/tools/strands-time.py [long-waves,long-curls] [20000]        (from the repository root)
"""
import json, subprocess, sys
MEN = "short-curly buzz crop side-part quiff slick-back curtains man-bun afro-fade".split()
styles = (sys.argv[1] if len(sys.argv) > 1 else "long-waves").split(",")
CODE = """(async () => { const { renderer, scene, camera, system, body, generateHair, state, animate, restart } = window.__hair; renderer.setAnimationLoop(null); state.hand = "none"; system.physics.tier = "high";
 generateHair({ style: STYLE }); system.setDetail(0); system.setStrands(COUNT); system.hairs.grow(-Infinity); const { mesh } = system.hairs; const gl = renderer.getContext(); const said = { strands: mesh.geometry.userData.hairs, triangles: mesh.geometry.index.count / 3 };
 const eye = camera.clone(); eye.position.set(40, 6, 80); eye.lookAt(0, 2, -2); Object.assign(eye, { zoom: 1.35, aspect: 1.4 }); eye.updateProjectionMatrix();
 const gesture = body.play("stroke"); const pose = (t) => { body.pose({ angles: [0, 0, 0], gesture, t }); system.physics.step(1 / 60, body.drivers) };
 const median = (all) => +all.sort((a, b) => a - b)[all.length >> 1].toFixed(1);
 for (const [name, shadow, hand] of [["at rest", false, false], ["moving", true, false], ["hand in it", true, true]]) { if (hand) for (let f = 0; f < 96; f++) pose(f / 60); for (const ratio of [2, 1]) { renderer.setPixelRatio(ratio); renderer.setSize(1400, 1000, false); const times = [[], []];
  for (let round = 0; round < 4; round++) for (const on of [0, 1]) { system.hairs.show(!!on); for (let i = 0; i < 18; i++) { renderer.shadowMap.needsUpdate = shadow; const start = performance.now(); renderer.render(scene, eye); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); if (i > 2) times[on].push(performance.now() - start) } }
  said[name + " x" + ratio] = times.map(median) } } return said })()"""
jobs = [{"id": s, "page": f"hair.html?ui=0&spin=0&mode=textured&hand=none&motion=still&body={'man' if s in MEN else 'woman'}&style={s}", "alone": True, "eval": CODE.replace("STYLE", json.dumps(s)).replace("COUNT", sys.argv[2] if len(sys.argv) > 2 else "30000")} for s in styles]
done = subprocess.run(["node", ".plan/hair-physics-3-styles/tools/farm.mjs", "1"], input=json.dumps(jobs), capture_output=True, text=True)
worst = 0
for r in map(json.loads, done.stdout.splitlines()):
    v = r.get("value") or sys.exit(r["error"])
    print(f"{r['id']}: {v.pop('strands')} strands, {v.pop('triangles'):.0f} triangles; ms with cards alone / with strands")
    for key, (cards, strands) in v.items():
        print(f"   {key:14} {cards:5} / {strands}")
        worst = max(worst, strands if key.endswith("x2") else 0)
print(f"most at pixel ratio 2: {worst} ms, limit 16")
sys.exit(worst > 16)
