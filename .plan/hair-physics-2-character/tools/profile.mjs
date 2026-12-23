// CPU profile of an expression in a page: which functions take the time (self time)
import { spawn } from "node:child_process"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createServer } from "vite"
const [url, expression, throttle = 1] = process.argv.slice(2)
const server = await createServer({ logLevel: "error", server: { open: false, port: 5300 + (process.pid % 600) } })
await server.listen()
const profile = mkdtempSync(join(tmpdir(), "prof-"))
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "about:blank"])
const ws = new WebSocket(await new Promise((r) => { let l = ""; chrome.stderr.on("data", (d) => { l += d; const m = l.match(/DevTools listening on (ws:\S+)/); if (m) r(m[1]) }) }))
await new Promise((r) => (ws.onopen = r))
let id = 0, sessionId; const pending = new Map()
ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { pending.get(m.id)?.(m.result ?? m.error); pending.delete(m.id) } }
const send = (method, params = {}) => new Promise((r) => (pending.set(++id, r), ws.send(JSON.stringify({ id, method, params, sessionId }))))
const { targetId } = await send("Target.createTarget", { url: "about:blank" })
sessionId = (await send("Target.attachToTarget", { targetId, flatten: true })).sessionId
await send("Runtime.enable"); await send("Page.enable")
await send("Page.navigate", { url: new URL(url, server.resolvedUrls.local[0]).href })
const evaluate = async (e) => (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result?.value
for (let i = 0; i < 400 && !(await evaluate("window.__ready === true")); i++) await new Promise((r) => setTimeout(r, 100))
if (throttle > 1) await send("Emulation.setCPUThrottlingRate", { rate: +throttle })
await evaluate(expression)
await send("Profiler.enable"); await send("Profiler.setSamplingInterval", { interval: 200 }); await send("Profiler.start")
console.log(await evaluate(expression))
const { profile: p } = await send("Profiler.stop")
const self = new Map(), byId = new Map(p.nodes.map((n) => [n.id, n]))
p.samples.forEach((s, i) => { const n = byId.get(s); const k = `${n.callFrame.functionName || "(anon)"} ${n.callFrame.url.split("/").pop().split("?")[0]}`; self.set(k, (self.get(k) ?? 0) + (p.timeDeltas[i] ?? 0)) })
const total = [...self.values()].reduce((a, b) => a + b, 0)
for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 16)) console.log(`${((v / total) * 100).toFixed(1).padStart(5)}%  ${(v / 1000).toFixed(0).padStart(6)} ms  ${k}`)
chrome.kill(); await server.close(); rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); process.exit(0)
