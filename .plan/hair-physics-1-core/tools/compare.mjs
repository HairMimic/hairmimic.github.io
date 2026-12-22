// Share of changed pixels between two folders of PNG files with the same names (or two single files).
//
//   node .plan/hair-physics-1-core/tools/compare.mjs <before> <after> [limit in percent, default 0.01]
//
// A pixel counts as changed when a channel differs by more than 8 of 255: the page's backdrop has random noise. The lowest
// 32 rows are left out, because the page prints there how long it took. Exits 1 when a picture is over the limit, missing
// or of another size. Needs ffmpeg.
import { execFile } from "node:child_process"
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { promisify } from "node:util"

const [before, after, limit = 0.01] = process.argv.slice(2)
const run = promisify(execFile)
const pixels = async (file) => (await run("ffmpeg", ["-v", "error", "-i", file, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { encoding: "buffer", maxBuffer: 1 << 28 })).stdout
const pairs = statSync(before).isDirectory()
	? readdirSync(after)
			.filter((f) => f.endsWith(".png"))
			.map((f) => [f, join(before, f), join(after, f)])
	: [[after, before, after]]

const results = []
await Promise.all(
	Array.from({ length: 4 }, async () => {
		for (let pair; (pair = pairs.pop()); ) {
			const [name, a, b] = pair
			if (!existsSync(a)) {
				results.push([name, NaN, "no picture from before"])
				continue
			}
			const [p, q] = await Promise.all([pixels(a), pixels(b)])
			const count = p.length / 4 - 32 * readFileSync(a).readUInt32BE(16) // width, from the PNG header
			let changed = 0
			for (let i = 0; i < count * 4; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 8) changed++
			results.push([name, p.length === q.length ? (changed / count) * 100 : NaN, p.length === q.length ? "" : "another size"])
		}
	})
)
results.sort((a, b) => a[0].localeCompare(b[0]))
const bad = results.filter(([, share]) => !(share <= limit))
for (const [name, share, note] of bad) console.log(`${share.toFixed(3)}%  ${name} ${note}`)
console.log(`${results.length - bad.length} of ${results.length} pictures within ${limit}% (worst ${Math.max(...results.map((r) => r[1])).toFixed(3)}%)`)
process.exit(bad.length || !results.length ? 1 : 0)
