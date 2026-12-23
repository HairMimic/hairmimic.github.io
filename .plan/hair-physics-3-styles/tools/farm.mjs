// Many pages at once with one Vite server and one Chrome, instead of one of each per page as shot.mjs does.
//
//   node .plan/hair-physics-3-styles/tools/farm.mjs [pages at once, default 8] < jobs.json      (run from the repository root)
//
// jobs.json: a list of { id, page: "hair.html?...", eval: "js", out: "picture.png", size: "1600x800", alone: true }. Jobs that are `alone`
// (measuring time) run one by one after all others; `slower: 4` slows the page's CPU down. Prints one line of JSON per job as it is done:
// { id, value, ms } or { id, error }.
// Uncaught errors and console.error fail a job, as in shot.mjs.
import { spawn } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { createServer } from "vite"

const most = Number(process.argv[2] ?? 8)
let input = ""
for await (const chunk of process.stdin.setEncoding("utf8")) input += chunk
const jobs = JSON.parse(input)
const server = await createServer({ logLevel: "error", server: { open: false, port: 5300 + (process.pid % 600), hmr: false, watch: null } })
await server.listen()
const base = server.resolvedUrls.local[0]
const profile = mkdtempSync(join(tmpdir(), "farm-"))
const chrome = spawn(process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", [
	"--headless=new",
	"--remote-debugging-port=0",
	`--user-data-dir=${profile}`,
	"--hide-scrollbars",
	"--no-first-run",
	"--disable-background-timer-throttling",
	"--disable-renderer-backgrounding",
	"--disable-backgrounding-occluded-windows",
	"--disable-features=ProcessPerSiteUpToMainFrameThreshold,CalculateNativeWinOcclusion",
	"about:blank",
])
const wsUrl = await new Promise((resolve, reject) => {
	let log = ""
	setTimeout(() => reject(new Error("chrome does not start")), 20000).unref() // it happens when several start at once
	chrome.stderr.on("data", (d) => {
		log += d
		const m = log.match(/DevTools listening on (ws:\S+)/)
		if (m) resolve(m[1])
	})
	chrome.on("exit", () => reject(new Error("chrome exited early\n" + log)))
})
const ws = new WebSocket(wsUrl)
await new Promise((resolve, reject) => ((ws.onopen = resolve), (ws.onerror = reject)))
const pending = new Map()
const errorsOf = new Map() // session -> messages
let id = 0
ws.onmessage = ({ data }) => {
	const m = JSON.parse(data)
	if (m.id) {
		const p = pending.get(m.id)
		pending.delete(m.id)
		m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result)
	} else if (m.method === "Runtime.exceptionThrown") errorsOf.get(m.sessionId)?.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
	else if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errorsOf.get(m.sessionId)?.push(m.params.args.map((a) => a.value ?? a.description ?? "").join(" "))
}
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => (pending.set(++id, { resolve, reject }), ws.send(JSON.stringify({ id, method, params, sessionId }))))

async function run(job) {
	const start = Date.now()
	const { browserContextId } = await send("Target.createBrowserContext")
	try {
		const { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId, newWindow: true })
		const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true })
		const errors = []
		errorsOf.set(sessionId, errors)
		const evaluate = async (expression) => {
			const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, sessionId)
			if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
			return r.result.value
		}
		const [width, height] = (job.size ?? "640x480").split("x").map(Number)
		await send("Runtime.enable", {}, sessionId)
		await send("Page.enable", {}, sessionId)
		await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }, sessionId)
		await send("Page.navigate", { url: new URL(job.page, base).href }, sessionId)
		const end = Date.now() + 60000
		while (!(await evaluate("window.__ready === true").catch(() => false))) {
			if (errors.length || Date.now() > end) throw new Error(errors.join("\n") || "the page does not get ready")
			await new Promise((r) => setTimeout(r, 50))
		}
		if (job.slower) await send("Emulation.setCPUThrottlingRate", { rate: job.slower }, sessionId)
		const value = await evaluate(job.eval)
		if (job.out) {
			mkdirSync(dirname(job.out), { recursive: true })
			writeFileSync(job.out, Buffer.from((await send("Page.captureScreenshot", { format: "png" }, sessionId)).data, "base64"))
		}
		if (errors.length) throw new Error(errors.join("\n"))
		console.log(JSON.stringify({ id: job.id, value, ms: Date.now() - start }))
	} catch (error) {
		console.log(JSON.stringify({ id: job.id, error: String(error.message).slice(0, 1500), ms: Date.now() - start }))
	}
	await send("Target.disposeBrowserContext", { browserContextId })
}

const together = jobs.filter((job) => !job.alone)
await Promise.all(
	Array.from({ length: Math.min(most, together.length) }, async () => {
		while (together.length) await run(together.shift())
	})
)
for (const job of jobs) if (job.alone) await run(job)
chrome.removeAllListeners("exit")
const gone = new Promise((r) => chrome.on("exit", r))
chrome.kill()
await gone
rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
await server.close()
process.exit(0)
