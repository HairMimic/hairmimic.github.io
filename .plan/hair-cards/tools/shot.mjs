// Render check used by the plan's `verify` steps. No dependencies beyond the repo's Vite and a local Chrome.
//
//   node .plan/hair-cards/tools/shot.mjs '<page?query>' [out.png] [options]      (run from the repository root)
//
//   --assert <js>    must be truthy in the page, otherwise exit 1
//   --eval <js>      print the value (after --assert)
//   --views a,b      call __hair.setView(name) per view and save out-<name>.png
//   --wait <js>      readiness condition            (default: window.__ready === true)
//   --size WxH       viewport                       (default: 1280x720)
//   --timeout <ms>   give up waiting                (default: 30000)
//   --throttle <n>   slow the page's CPU down n times once it is ready, as on weak hardware
//   --heap <js>      run this after --eval and print which functions create garbage (warm the code up in --eval first)
//
// Boots Vite in-process on a free port, so nothing has to be running and nothing is left behind.
// Any uncaught page error or console.error fails the check.
import { spawn } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { createServer } from "vite"

const args = process.argv.slice(2)
const opt = (name, fallback) => {
	const i = args.indexOf(`--${name}`)
	return i < 0 ? fallback : args.splice(i, 2)[1]
}
const wait = opt("wait", "window.__ready === true")
const assertion = opt("assert", "")
const expr = opt("eval", "")
const views = opt("views", "")
const [width, height] = opt("size", "1280x720").split("x").map(Number)
const timeout = Number(opt("timeout", 30000))
const throttle = Number(opt("throttle", 1))
const heap = opt("heap", "")
const [target, out] = args
if (!target) {
	console.error("usage: shot.mjs '<page?query>' [out.png] [--assert js] [--eval js] [--views a,b] [--wait js] [--size WxH] [--timeout ms] [--throttle n] [--heap js]")
	process.exit(2)
}

const errors = []
const cleanup = []
let ok = false
try {
	let url = target
	if (!/^https?:/.test(target)) {
		const server = await createServer({ logLevel: "error", server: { open: false, port: 5300 + (process.pid % 600) } })
		await server.listen()
		cleanup.push(() => server.close())
		url = new URL(target, server.resolvedUrls.local[0]).href
	}

	const profile = mkdtempSync(join(tmpdir(), "shot-"))
	const chrome = spawn(process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", [
		"--headless=new",
		"--remote-debugging-port=0",
		`--user-data-dir=${profile}`,
		"--hide-scrollbars",
		"--no-first-run",
		"--enable-precise-memory-info",
		"about:blank",
	])
	cleanup.push(async () => {
		const gone = new Promise((r) => (chrome.exitCode === null && chrome.signalCode === null ? chrome.on("exit", r) : r()))
		chrome.kill()
		await gone
		rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
	})
	const wsUrl = await new Promise((resolve, reject) => {
		let log = ""
		chrome.stderr.on("data", (d) => {
			log += d
			const m = log.match(/DevTools listening on (ws:\S+)/)
			if (m) resolve(m[1])
		})
		chrome.on("error", reject)
		chrome.on("exit", () => reject(new Error("chrome exited early\n" + log)))
	})

	const ws = new WebSocket(wsUrl)
	await new Promise((resolve, reject) => ((ws.onopen = resolve), (ws.onerror = reject)))
	const pending = new Map()
	let id = 0
	let sessionId
	ws.onmessage = ({ data }) => {
		const m = JSON.parse(data)
		if (m.id) {
			const p = pending.get(m.id)
			pending.delete(m.id)
			m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result)
		} else if (m.method === "Runtime.exceptionThrown") {
			const e = m.params.exceptionDetails
			errors.push(e.exception?.description ?? e.text)
		} else if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
			errors.push(m.params.args.map((a) => a.value ?? a.description ?? "").join(" "))
		}
	}
	const send = (method, params = {}) => new Promise((resolve, reject) => (pending.set(++id, { resolve, reject }), ws.send(JSON.stringify({ id, method, params, sessionId }))))
	const evaluate = async (expression) => {
		const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })
		if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
		return r.result.value
	}
	// Also counts what the collector has already taken away. A finer interval than 2048 bytes can hang the browser.
	const findGarbage = async (expression) => {
		await send("HeapProfiler.enable")
		await send("HeapProfiler.startSampling", { samplingInterval: 2048, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true })
		await evaluate(expression)
		const { head } = (await send("HeapProfiler.stopSampling")).profile
		const sums = new Map()
		const walk = ({ callFrame, selfSize, children }) => {
			const name = `${callFrame.functionName || "(anonymous)"} ${callFrame.url.split("/").pop().split("?")[0]}:${callFrame.lineNumber + 1}`
			if (selfSize) sums.set(name, (sums.get(name) ?? 0) + selfSize)
			children.forEach(walk)
		}
		walk(head)
		for (const [name, size] of [...sums].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`${(size / 1024).toFixed(1).padStart(9)} kB  ${name}`)
	}
	const capture = async (file) => {
		mkdirSync(dirname(file), { recursive: true })
		writeFileSync(file, Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"))
		console.log("saved", file)
	}

	const { targetId } = await send("Target.createTarget", { url: "about:blank" })
	sessionId = (await send("Target.attachToTarget", { targetId, flatten: true })).sessionId
	await send("Runtime.enable")
	await send("Page.enable")
	await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false })
	await send("Page.navigate", { url })

	const end = Date.now() + timeout
	let ready = false
	while (!(ready = await evaluate(`Boolean(${wait})`).catch(() => false)) && Date.now() < end && !errors.length) await new Promise((r) => setTimeout(r, 50))
	if (!ready && !errors.length) errors.push(`timeout waiting for: ${wait}`)

	if (ready) {
		ok = true
		if (throttle > 1) await send("Emulation.setCPUThrottlingRate", { rate: throttle })
		if (assertion && !(await evaluate(assertion))) {
			ok = false
			console.error("ASSERT FAILED:", assertion)
		}
		if (expr) console.log(await evaluate(expr))
		if (heap) await findGarbage(heap)
	}
	if (out && views && ready)
		for (const view of views.split(",")) {
			await evaluate(`__hair.setView(${JSON.stringify(view)})`)
			await capture(out.replace(/\.png$/, `-${view}.png`))
		}
	else if (out) await capture(out)
} catch (e) {
	errors.push(e.stack ?? String(e))
} finally {
	for (const e of errors) console.error("PAGE ERROR:", e)
	for (const f of cleanup.reverse()) await f()
}
process.exit(ok && !errors.length ? 0 : 1)
