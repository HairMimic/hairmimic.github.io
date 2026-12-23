// For look.py, "run": "@..." with "rows": { error, tolerance, spacing }: the cards of the finest level with other limits.
const { buildCards } = await import("/src/hair/cards.js")
const { geometry } = hair.system.textured.levels[0].object
buildCards(hair.system.blocks, { spacing: 2.2, ...O.rows }, geometry)
return geometry.userData.triangles
