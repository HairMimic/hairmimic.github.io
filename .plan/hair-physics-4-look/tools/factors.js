// For look.py, "run": "@..." while factors of the light are being tuned: "f" = [diffuse, reflected, through, returned], "wide" = width of the TT lobe, "turn" = how
// quickly TRT fades around the hair, "tinted" = how much of the hair's colour R takes on
const { uniforms } = hair.system.hairMaterial
if (O.f) uniforms.factors.value = O.f
for (const key of ["wide", "turn", "tinted", "broad", "sharp", "deep"]) if (key in O) uniforms[key].value = O[key]
if (O.rim) hair.scene.traverse((o) => { if (o.isDirectionalLight && o.position.z < -30) (o.position.set(...O.rim), (o.intensity = O.strength ?? o.intensity)) })
return ""
