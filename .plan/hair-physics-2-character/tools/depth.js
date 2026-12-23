// How deep the fingertips of a gesture lie in the hair at rest, cm to the touch surface, per finger and over time (seconds of the page, which
// begin 0.85 s before the take). Evaluated in hair.html?body=..., options: cases [[style, gesture]], sides, full.
(async () => {
  const T = await import("/src/three.module.js")
  const { fingerBones } = await import("/src/hair/arm.js")
  const { feelHair } = await import("/src/hair/touch.js")
  const { body, system, renderer, generateHair, field } = __hair
  const O = Object.assign({ cases: [["long-waves", "stroke"]], full: true }, window.__opt)
  renderer.setAnimationLoop(null)
  const out = []
  for (const [style, name] of O.cases) {
    generateHair({ style }); body.prepare(system.blocks)
    const touch = feelHair(system.blocks, field.body)
    for (const side of O.sides ?? [1, -1]) {
      const { take, arm } = body.play(name, side)
      const { knuckles, lengths, depth } = arm.shape
      const bones = [0, 1, 2].map(() => new T.Vector3()), pads = [0, 1, 2].map(() => new T.Vector3()), thumb = new T.Vector3(), a = new T.Vector3(), p = new T.Vector3()
      const line = [], worst = [0, 0, 0, 0]
      let n = 0, deep = 0
      take.poses.forEach((pose, i) => {
        thumb.crossVectors(pose.palm, pose.along).multiplyScalar(side)
        const row = []
        for (let f = 1; f < 5; f++) {
          const [x, y, z] = knuckles[f]
          a.copy(pose.wrist).addScaledVector(thumb, x).addScaledVector(pose.along, y).addScaledVector(pose.palm, z)
          fingerBones(pose, thumb, f, bones, pads)
          bones.forEach((b, k) => a.addScaledVector(b, lengths[f][k]))
          p.copy(a).addScaledVector(pads[2], depth[f][3])
          const gap = touch(p.x, p.y, p.z)
          row.push(gap)
          const t = i / 60
          if (t > 0.35 && t < take.duration - 0.4) { n++; if (gap < -0.8) deep++; worst[f - 1] = Math.min(worst[f - 1], gap) }
        }
        if (O.full && i % 3 === 0) line.push(`${(i / 60 + 0.85).toFixed(2)}: ${row.map((g) => g.toFixed(1)).join(" ")}`)
      })
      out.push(`${style} ${name} ${side > 0 ? "L" : "R"}: deepest tip of index middle ring little ${worst.map((g) => g.toFixed(1)).join(" ")} cm; ${(100 * deep / n).toFixed(0)}% deeper than 0.8`, ...(O.full ? ["   " + line.join(" | ")] : []))
    }
  }
  return out.join("\n")
})()
